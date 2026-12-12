import { punyaSlotEkstra } from '@/lib/data/ekstra'
import { punyaKelompokAsrama } from '@/lib/data/asrama'
import { getTeacherHalaqohPeran } from '@/lib/data/teacher'
import {
  LayoutDashboard, Users, CalendarCheck,
  BarChart3, ScrollText, GraduationCap, IdCard, Palette, ClipboardCheck, ListChecks,
  Table2, UserCheck,
  FileText, CalendarHeart, Play, PieChart, BookHeart,
  LibraryBig, Sparkles, Award,
} from 'lucide-react'
import { cookies } from 'next/headers'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { bolehMengampuGukar } from '@/lib/data/gukar'
import { getUnitUjianGuru } from '@/lib/data/ujian'
import { TeacherNav, type TeacherNavGroup } from './TeacherNav'
import { COOKIE_SIDEBAR_CIUT } from './sidebar-ciut-cookie'
import { PengumumanBell } from '@/components/guru/PengumumanBell'
import { getKonteksPengumuman, getPengumumanGuru } from '@/lib/data/pengumuman-guru'
import { hitungRaporBaruGuru } from '@/lib/data/kpi-pengesahan'
import { getNotifUjianGuru } from '@/lib/data/ujian-notifikasi'
import { kelompokPengampu } from '@/lib/data/riyadhoh'
import { punyaKelompokTR } from '@/lib/data/tahsin-rekomendasi'
import { getTerbaruChangelog } from '@/lib/data/changelog'
import { TitikPembaruan } from '@/components/changelog/PembaruanBaru'
import { hitungTugasMenunggu, identitasDari } from '@/lib/data/pkg-saya'

/**
 * Kerangka Portal Guru: navigasi tetap + wadah isi yang bisa digulung.
 *
 * Sesi dibaca di sini, bukan dioper dari tiap halaman. getTeacherSession()
 * dibungkus cache() (lihat lib/auth/teacher-session.ts), jadi halaman yang juga
 * memanggilnya tidak menambah satu pun perjalanan ke database.
 *
 * Dua menu hanya muncul untuk sebagian guru. Ini semata kerapian tampilan —
 * penjagaan sesungguhnya tetap ada di masing-masing halaman dan server action,
 * sebab menu yang tidak ditampilkan sama sekali tidak menghalangi siapa pun
 * mengetik alamatnya.
 */
export async function TeacherShell({ children }: { children: React.ReactNode }) {
  const session = await getTeacherSession()

  // /guru/login memakai layout yang sama tapi belum punya sesi. Penjagaan
  // aksesnya ada di proxy.ts, jadi di sini cukup dilewatkan tanpa kerangka —
  // halaman masuk tidak perlu menu yang belum boleh ia pakai.
  if (!session) return <>{children}</>

  const [bolehGukar, unitUjian, konteks, raporBaru, notifUjian, kue, riyadhoh, pengampuEkstra, pengampuAsrama, peranHalaqoh, pengampuTR, terbaruPembaruan, tugasPkg] = await Promise.all([
    bolehMengampuGukar(session.teacherId),
    getUnitUjianGuru(session.teacherId),
    getKonteksPengumuman(session.teacherId),
    // Lencana rapor KPI dihitung per baris, bukan lewat satu penanda waktu
    // seperti pengumuman. Guru perlu tahu rapor BULAN MANA yang baru, dan
    // penanda tunggal padam begitu ia membuka daftarnya — termasuk ketika yang
    // ia buka bukan rapor yang dimaksud.
    hitungRaporBaruGuru(session.teacherId),
    // Kabar pengajuan ujian (dijadwalkan/selesai) — ikut lonceng dan lencana
    // menu Pengajuan Ujian.
    getNotifUjianGuru(session.teacherId),
    cookies(),
    // Pengampu Riyadhoh Sabtu (0087) — hanya guru yang ditetapkan koordinator SMP.
    kelompokPengampu(session.teacherId),
    // Pengampu slot ekstra (0091) — menu Ekstra hanya untuk mereka.
    punyaSlotEkstra(session.teacherId).catch(() => false),
    // Pengampu kelompok asrama boarding (0110) — menu Tahsin/Tahfidz Asrama.
    punyaKelompokAsrama(session.teacherId).catch(() => false),
    getTeacherHalaqohPeran(session.teacherId),
    // Akun Tahsin Rekomendasi Jum'at sore (0115) — TR1, TR2, … milik koordinator SD.
    punyaKelompokTR(session.teacherId),
    // Titik merah menu Pembaruan Sistem — dibandingkan dengan penanda dibaca di peramban.
    getTerbaruChangelog('guru'),
    // PKG tahunan: menu hanya ada bila periodenya terbuka dan guru ini punya penilaian yang ditugaskan.
    identitasDari('teacher', session.teacherId, session.fullName).then(hitungTugasMenunggu).catch(() => null),
  ])
  const halaqohSekolah = [...peranHalaqoh.keys()]
  // Guru SMA berperan khusus (halaqoh_teachers.role): menu sesi jenis lain
  // akan kosong, jadi tidak ditampilkan. Guru tanpa halaqoh tetap melihat
  // keduanya, seperti sebelumnya.
  const peran = [...peranHalaqoh.values()]
  const adaTahsin = halaqohSekolah.length === 0 || peran.some(j => j !== 'tahfidz')
  const adaTahfidz = halaqohSekolah.length === 0 || peran.some(j => j !== 'tahsin')
  // Musyrif boarding yang tidak mengampu halaqoh sekolah tidak perlu menu
  // Sesi Tahsin/Tahfidz sekolah — layarnya akan kosong. Guru yang memegang
  // keduanya melihat empat-empatnya.
  const tampilSesiSekolah = halaqohSekolah.length > 0 || !pengampuAsrama
  // Musyrif/ah murni (hanya kelompok asrama): laporan orang tua, rapor Qur'an,
  // dan rapor KPI adalah urusan pengampu sekolah — menunya tidak ditampilkan.
  const musyrifSaja = !tampilSesiSekolah
  // Guru yang seluruh halaqohnya khusus tahsin (SMA): rapor & laporan ortu
  // dikirim guru tahfidz, dan capaian tahsinnya ikut tampil di sana.
  const hanyaTahsin = halaqohSekolah.length > 0 && peran.every(j => j === 'tahsin')
  const bolehLapor = !musyrifSaja && !hanyaTahsin

  // Diambil di kerangka, bukan di tiap halaman: loncengnya ada di bilah atas
  // yang melekat di semua halaman portal, jadi datanya harus ikut ke mana pun.
  const pengumuman = await getPengumumanGuru(konteks.unit, konteks.seenAt)

  // Akun TR murni (TR1, TR2, …): dipegang wali kelas SD, bukan guru Qur'an —
  // tidak punya halaqoh, rapor, maupun KPI. Menunya cukup kelompok Jum'atnya.
  const trSaja = pengampuTR && halaqohSekolah.length === 0 && !pengampuAsrama && riyadhoh.length === 0 && !pengampuEkstra
  const menuTR = { label: 'Tahsin Rekomendasi', href: '/guru/tahsin-rekomendasi', icon: <BookHeart /> }

  const titikPembaruan = <TitikPembaruan pembaca="guru" terbaru={terbaruPembaruan} className="ml-0" />

  const menuPkg = tugasPkg ? [{ label: tugasPkg.nama, href: '/guru/pkg', icon: <Award />, badge: tugasPkg.menunggu }] : []

  const groups: TeacherNavGroup[] = trSaja ? [
    { title: null, items: [menuTR, ...menuPkg] },
    {
      title: 'Lainnya',
      items: [
        { label: 'Panduan Guru', href: '/guru/panduan', icon: <LibraryBig /> },
        { label: 'Pembaruan Sistem', href: '/guru/pembaruan', icon: <Sparkles />, tanda: titikPembaruan },
        { label: 'Profil Saya', href: '/guru/profil', icon: <IdCard /> },
        { label: 'Tampilan', href: '/guru/profil/tampilan', icon: <Palette /> },
      ],
    },
  ] : [
    {
      title: null,
      items: [
        { label: 'Dashboard', href: '/guru', icon: <LayoutDashboard />, exact: true },
        { label: 'Siswa Saya', href: '/guru/siswa', icon: <Users />, juga: ['/guru/setoran/tahsin/baru', '/guru/setoran/tahfidz/baru'] },
      ],
    },
    {
      title: 'Setoran & Capaian',
      items: [
        // Daftar hadir mendahului setoran: yang pertama dilakukan saat pertemuan
        // dimulai adalah melihat siapa yang datang (0081).
        // Satu layar yang merangkai hadir → setor → catatan untuk sesi yang sedang berjalan.
        // Rekap sebulan kini tab di dalam Daftar Hadir (/guru/absensi/rekap).
        // Keduanya bekerja per halaqoh sekolah — musyrif/ah murni tidak memakainya.
        ...(musyrifSaja
          ? []
          : [
              { label: 'Mulai Sesi', href: '/guru/sesi', icon: <Play /> },
              { label: 'Daftar Hadir', href: '/guru/absensi', icon: <UserCheck /> },
            ]),
        // Setor tahsin/tahfidz satu anak dibuka dari profil anak (Siswa Saya →
        // nama anak → tombol Setor), bukan dari menu — sidebar guru terlalu panjang.
        // Satu sesi sekaligus — cara yang lebih cepat saat seluruh halaqoh setor.
        // Dipisah per jenis, bukan satu tautan: tahsin dan tahfidz punya halaman
        // sendiri dengan isian yang berbeda, jadi satu menu pasti menyembunyikan
        // salah satunya — dan yang tersembunyi selama ini tahfidz, yang halamannya
        // sudah ada tapi tak punya jalan masuk dari navigasi.
        ...(tampilSesiSekolah
          ? [
              ...(adaTahsin ? [{ label: 'Sesi Tahsin', href: '/guru/setoran/tahsin/sesi', icon: <ListChecks /> }] : []),
              ...(adaTahfidz ? [{ label: 'Sesi Tahfidz', href: '/guru/setoran/tahfidz/sesi', icon: <ListChecks /> }] : []),
            ]
          : []),
        // Halaqoh asrama (0110): formulir sesi yang sama, jalur asrama. Tahsin
        // sementara hanya lihat (TAHSIN_ASRAMA_DIBUKA).
        ...(pengampuAsrama
          ? [
              { label: 'Tahsin Asrama', href: '/guru/setoran/tahsin/asrama', icon: <ListChecks /> },
              { label: 'Tahfidz Asrama', href: '/guru/setoran/tahfidz/asrama', icon: <ListChecks /> },
            ]
          : []),
        // Catatan Adab kini tab di dalam Progres per Sesi (/guru/adab).
        { label: 'Progres per Sesi', href: '/guru/progres', icon: <Table2 />, juga: ['/guru/adab'] },
        { label: 'Capaian Bulanan', href: '/guru/capaian', icon: <CalendarCheck /> },
        // Sebaran capaian seluruh halaqoh di unit guru — jumlah saja, tanpa nama siswa.
        { label: 'Capaian Unit', href: '/guru/capaian-unit', icon: <PieChart /> },
        // Laporan per SESI untuk grup wali; rapor per anak ada di halaman siswa.
        // Guru ekstra ikut: tiap kelompok ekstranya punya tab laporan sendiri.
        ...(bolehLapor || pengampuEkstra ? [{ label: 'Laporan Orang Tua', href: '/guru/laporan-ortu', icon: <FileText /> }] : []),
        // Rapor semester memakai format yang ditetapkan koordinator (0082).
        ...(bolehLapor ? [{ label: 'Rapor Qur’an', href: '/guru/rapor-quran', icon: <ScrollText /> }] : []),
        ...(riyadhoh.length > 0 ? [{ label: 'Riyadhoh Sabtu', href: '/guru/riyadhoh', icon: <CalendarHeart /> }] : []),
        ...(pengampuTR ? [menuTR] : []),
        // Ringkasan satu halaqoh untuk ponsel (laju, perlu dibantu) — halaqoh sekolah saja.
        ...(musyrifSaja ? [] : [{ label: 'Halaqoh Saya', href: '/guru/halaqoh-saya', icon: <Users /> }]),
        { label: 'Statistik', href: '/guru/statistik', icon: <BarChart3 /> },
      ],
    },
    // Rapor KPI menilai kinerja guru sekolah — tidak untuk musyrif/ah murni.
    ...(musyrifSaja && menuPkg.length === 0 ? [] : [{
      title: 'Kinerja Saya',
      items: [
        ...(musyrifSaja ? [] : [{ label: 'Rapor KPI', href: '/guru/rapor-kpi', icon: <ClipboardCheck />, badge: raporBaru }]),
        ...menuPkg,
      ],
    }]),
    {
      title: 'Lainnya',
      items: [
        // Musyrif/ah ikut mengajukan ujian tahfidz anak kelompok asramanya
        // (unitnya SMP lewat getUnitsUjianGuru); Div Qur'an BPA/BPI tetap bisa
        // mengajukan dari dashboard pengurus.
        ...(unitUjian
          ? [{ label: 'Pengajuan Ujian', href: '/guru/ujian', icon: <ScrollText />, badge: notifUjian.baruCount }]
          : []),
        ...(pengampuEkstra ? [{ label: 'Ekstra', href: '/guru/ekstra', icon: <CalendarHeart /> }] : []),
        ...(bolehGukar ? [{ label: 'Pembinaan Gukar', href: '/guru/gukar', icon: <GraduationCap /> }] : []),
        // SOP & dokumen PDF dari pengurus (0104).
        { label: 'Panduan Guru', href: '/guru/panduan', icon: <LibraryBig /> },
        { label: 'Pembaruan Sistem', href: '/guru/pembaruan', icon: <Sparkles />, tanda: titikPembaruan },
        { label: 'Profil Saya', href: '/guru/profil', icon: <IdCard /> },
        { label: 'Tampilan', href: '/guru/profil/tampilan', icon: <Palette /> },
      ],
    },
  ]

  return (
    <TeacherNav
      fullName={session.fullName}
      groups={groups}
      ciutAwal={kue.get(COOKIE_SIDEBAR_CIUT)?.value === '1'}
      // Menu Pembaruan ada di dalam laci di HP; titiknya diulang di tombol menu.
      tandaMenu={<TitikPembaruan pembaca="guru" terbaru={terbaruPembaruan} className="absolute right-1 top-1 ml-0 ring-background" />}
      bell={
        <PengumumanBell
          items={pengumuman.items}
          barusanCount={pengumuman.barusanCount}
          ujian={notifUjian.items}
          ujianBaru={notifUjian.baruCount}
        />
      }
    >
      {children}
    </TeacherNav>
  )
}

import { redirect } from 'next/navigation'
import Link from 'next/link'
import { CalendarClock, ExternalLink, Landmark, ListChecks, UserX } from 'lucide-react'
import { getSession } from '@/lib/auth/session'
import {
  AGENDA_TAG_LABELS, canAssignAnyTask, canDecideRapatApproval, canIsiBiayaRapat, canKelolaPapanRapat, canViewPapanRapat,
  getViewableMeetingTypes, MEETING_TYPE_LABELS,
} from '@/lib/auth/permissions'
import { getButirRapat, type PoinPapan } from '@/lib/data/papan-rapat'
import { getNamaPengguna } from '@/lib/data/rapat-extra'
import {
  hariIniWib, kelompokkanPoin, LABEL_CENTANG, LABEL_STATUS_TUGAS, lewatTenggat, menungguBiaya, perluTindakan, sudahTuntas,
  TAG_BERTUGAS, WARNA_STATUS_TUGAS,
} from '@/lib/rapat/papan'
import { agendaTagStyle } from '@/lib/rapat/agenda-tags'
import { formatRupiah } from '@/lib/finance/period'
import { stripMarkdown } from '@/lib/markdown'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { DashTop, hrefDengan, KpiCard, Slicer } from '@/components/dashboard/kit'
import { AksiApproval, FormBiaya } from '@/components/rapat/PapanAksi'
import { CentangButir, UbahTindakLanjut } from '@/components/rapat/TindakLanjutAksi'
import { Badge } from '@/components/ui/badge'
import { Markdown } from '@/components/ui/markdown'
import { SearchInput } from '@/components/ui/search-input'
import { cn } from '@/lib/utils'
import type { AgendaTag, MeetingType, UserRole } from '@/types'

interface PageProps {
  searchParams: Promise<{ jenis?: string; status?: string; sifat?: string; susun?: string; q?: string }>
}

const PATH = '/rapat/papan/tabel'
const ID_SARAN = 'saran-pic'
const STATUS = ['belum', 'lewat', 'tanpa-pic', 'tuntas', 'semua'] as const
type Status = typeof STATUS[number]

function tgl(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`)
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** PIC dari notulen, atau dari tugas turunannya. */
const adaPic = (p: PoinPapan) => Boolean(p.pic || p.tugas.some(t => t.pic))

/**
 * Tabel Tindak Lanjut — bentuk kedua Papan Rapat: semua butir dari seluruh
 * notulen dalam satu tabel bercentang, dikelompokkan per rapat atau per poin.
 * Bawaannya hanya yang belum tuntas.
 */
export default async function TabelTindakLanjutPage({ searchParams }: PageProps) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!canViewPapanRapat(session.role)) redirect('/rapat')

  const sp = await searchParams
  const bolehJenis = getViewableMeetingTypes(session.role)
  const jenis = bolehJenis.includes(sp.jenis as MeetingType) ? (sp.jenis as MeetingType) : null
  const status: Status = STATUS.includes(sp.status as Status) ? (sp.status as Status) : 'belum'
  const sifat = sp.sifat && sp.sifat in AGENDA_TAG_LABELS ? (sp.sifat as AgendaTag) : null
  const perPoin = sp.susun === 'poin'
  const cari = (sp.q ?? '').trim().toLowerCase()

  const [semua, namaPengguna] = await Promise.all([getButirRapat(session.role, jenis), getNamaPengguna()])
  const hariIni = hariIniWib()
  const belum = semua.filter(p => perluTindakan(p) && !sudahTuntas(p, p.tugas))
  const menurutStatus: Record<Status, PoinPapan[]> = {
    belum,
    lewat: belum.filter(p => lewatTenggat(p, p.tugas, hariIni)),
    // Approval menunggu Kepala RQ, bahan BPH dibawa manajemen: keduanya sudah jelas urusan siapa.
    'tanpa-pic': belum.filter(p => p.tag !== 'approval' && p.tag !== 'bahas_bph' && !adaPic(p)),
    tuntas: semua.filter(p => sudahTuntas(p, p.tugas)),
    semua,
  }
  const cocokCari = (p: PoinPapan) =>
    !cari || [p.poin, p.discussion, p.follow_up, p.pic, p.catatan_tl, p.rapat.subject].some(t => t?.toLowerCase().includes(cari))
  const dasar = menurutStatus[status].filter(cocokCari)
  const tampil = sifat ? dasar.filter(p => p.tag === sifat) : dasar

  const params = { jenis: jenis ?? undefined, status: status === 'belum' ? undefined : status, sifat: sifat ?? undefined, susun: perPoin ? 'poin' : undefined, q: sp.q }
  const href = (ganti: Record<string, string | undefined>) => hrefDengan(PATH, params, ganti)
  const kelompok = perPoin ? susunPerPoin(tampil) : susunPerRapat(tampil)

  return (
    <div>
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title="Tabel Tindak Lanjut"
        breadcrumbs={[{ label: 'Rapat & Notulen', href: '/rapat' }, { label: 'Papan Rapat', href: '/rapat/papan' }, { label: 'Tabel' }]}
        ownH1
      />
      <datalist id={ID_SARAN}>{namaPengguna.map(n => <option key={n} value={n} />)}</datalist>
      <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-8">
        <DashTop
          eyebrow="Rapat & Notulen"
          title="Tabel Tindak Lanjut"
          context={jenis ? MEETING_TYPE_LABELS[jenis] : 'Semua rapat yang bisa Anda baca'}
          filters={
            <Slicer label="Bentuk papan" options={[
              { label: 'Kartu', href: hrefDengan('/rapat/papan', {}, { jenis: jenis ?? undefined }), active: false },
              { label: 'Tabel', href: href({}), active: true },
            ]} />
          }
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:hidden">
          <KpiCard icon={<ListChecks className="h-3.5 w-3.5" />} label="Belum tuntas" value={belum.length}
            sub="Semua butir yang menunggu tindakan" href={href({ status: undefined, sifat: undefined })} />
          <KpiCard icon={<CalendarClock className="h-3.5 w-3.5" />} label="Lewat tenggat" value={menurutStatus.lewat.length}
            tone={menurutStatus.lewat.length > 0 ? 'destructive' : undefined}
            sub="Tenggatnya sudah lewat" href={href({ status: 'lewat', sifat: undefined })} />
          <KpiCard icon={<UserX className="h-3.5 w-3.5" />} label="Belum ada PIC" value={menurutStatus['tanpa-pic'].length}
            sub="Belum jelas siapa yang mengurus" href={href({ status: 'tanpa-pic', sifat: undefined })} />
          <KpiCard icon={<Landmark className="h-3.5 w-3.5" />} label="Bahan rapat BPH" value={belum.filter(p => p.tag === 'bahas_bph').length}
            sub="Belum disampaikan ke BPH" href={href({ status: undefined, sifat: 'bahas_bph' })} />
        </div>

        <div className="flex flex-wrap items-end gap-x-5 gap-y-3 print:hidden">
          <Slicer label="Status" options={[
            { label: 'Belum tuntas', href: href({ status: undefined }), active: status === 'belum' },
            { label: 'Lewat tenggat', href: href({ status: 'lewat' }), active: status === 'lewat' },
            { label: 'Belum ada PIC', href: href({ status: 'tanpa-pic' }), active: status === 'tanpa-pic' },
            { label: 'Tuntas', href: href({ status: 'tuntas' }), active: status === 'tuntas' },
            { label: 'Semua', href: href({ status: 'semua' }), active: status === 'semua' },
          ]} />
          <Slicer label="Susun menurut" options={[
            { label: 'Rapat', href: href({ susun: undefined }), active: !perPoin },
            { label: 'Poin', href: href({ susun: 'poin' }), active: perPoin },
          ]} />
          <div className="w-full sm:w-64"><SearchInput placeholder="Cari poin, isi, atau PIC" /></div>
          <Slicer label="Sifat butir" options={[
            { label: 'Semua', href: href({ sifat: undefined }), active: !sifat, count: dasar.length },
            ...(Object.keys(AGENDA_TAG_LABELS) as AgendaTag[])
              .map(t => ({ t, n: dasar.filter(p => p.tag === t).length }))
              .filter(x => x.n > 0 || x.t === sifat)
              .map(({ t, n }) => ({ label: AGENDA_TAG_LABELS[t], href: href({ sifat: t }), active: sifat === t, count: n })),
          ]} />
          {bolehJenis.length > 1 && (
            <Slicer label="Jenis rapat" options={[
              { label: 'Semua', href: href({ jenis: undefined }), active: !jenis },
              ...bolehJenis.map(j => ({ label: MEETING_TYPE_LABELS[j].replace(/^Rapat /, ''), href: href({ jenis: j }), active: jenis === j })),
            ]} />
          )}
        </div>

        {tampil.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-card py-14 text-center text-sm text-muted-foreground">
            {semua.length === 0 ? 'Belum ada notulen.' : status === 'belum' && !cari && !sifat ? 'Alhamdulillah, semua butir sudah tuntas.' : 'Tidak ada butir yang cocok dengan saringan ini.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border bg-card">
            {/* Di HP tiap baris menjadi susunan ke bawah; tabel sungguhan mulai layar lebar. */}
            <table className="block w-full text-sm lg:table lg:table-fixed">
              <thead className="hidden lg:table-header-group">
                <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="w-[36%] px-4 py-2.5 font-semibold">Butir pembahasan</th>
                  <th className="w-[13%] px-3 py-2.5 font-semibold">Sifat</th>
                  <th className="w-[16%] px-3 py-2.5 font-semibold">PIC &amp; tenggat</th>
                  <th className="w-[17%] px-3 py-2.5 font-semibold">Status</th>
                  <th className="w-[18%] px-3 py-2.5 font-semibold">Catatan hasil</th>
                </tr>
              </thead>
              {kelompok.map(k => (
                <tbody key={k.kunci} className="block border-b last:border-b-0 lg:table-row-group">
                  <tr className="block bg-muted/30 lg:table-row">
                    <th colSpan={5} scope="colgroup" className="block px-4 py-2 text-left lg:table-cell">
                      <span className="font-heading text-base font-medium">{k.judul}</span>
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {k.rapat
                          ? <><Link href={`/rapat/${k.rapat.id}`} className="hover:underline">{k.rapat.subject}</Link> · {tgl(k.rapat.date)}{!jenis && ` · ${MEETING_TYPE_LABELS[k.rapat.type]}`}</>
                          : `${k.butir.length} butir`}
                      </span>
                    </th>
                  </tr>
                  {k.butir.map(p => (
                    <Baris key={p.id} p={p} role={session.role} hariIni={hariIni} denganRapat={!k.rapat} />
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Susunan ─────────────────────────────────────────────────────────────────

interface Kelompok { kunci: string; judul: string; rapat: PoinPapan['rapat'] | null; butir: PoinPapan[] }

/** Tiap poin rapat satu kelompok, mengikuti urutan rapat terbaru. */
function susunPerRapat(butir: PoinPapan[]): Kelompok[] {
  const perRapat = new Map<string, PoinPapan[]>()
  for (const b of butir) perRapat.set(b.rapat.id, [...(perRapat.get(b.rapat.id) ?? []), b])
  return [...perRapat.values()].flatMap(isi => {
    const hasil: Kelompok[] = []
    for (const k of kelompokkanPoin(isi)) {
      const akhir = hasil[hasil.length - 1]
      // Notulen lama tanpa judul: kumpulkan di bawah rapatnya, bukan satu kepala per baris.
      if (!k.judul && akhir && akhir.judul === TANPA_JUDUL) akhir.butir.push(...k.butir)
      else hasil.push({ kunci: k.butir[0].id, judul: k.judul ?? TANPA_JUDUL, rapat: isi[0].rapat, butir: [...k.butir] })
    }
    return hasil
  })
}

/** Poin berjudul sama dari rapat mana pun disatukan — riwayat satu urusan. */
function susunPerPoin(butir: PoinPapan[]): Kelompok[] {
  const per = new Map<string, Kelompok>()
  for (const b of butir) {
    const judul = b.poin?.trim() || TANPA_JUDUL
    const kunci = judul.toLowerCase()
    const k = per.get(kunci) ?? { kunci, judul, rapat: null, butir: [] }
    k.butir.push(b)
    per.set(kunci, k)
  }
  return [...per.values()].sort((a, b) => Number(a.judul === TANPA_JUDUL) - Number(b.judul === TANPA_JUDUL))
}
const TANPA_JUDUL = 'Tanpa judul poin'

// ─── Baris ───────────────────────────────────────────────────────────────────

function Baris({ p, role, hariIni, denganRapat }: { p: PoinPapan; role: UserRole; hariIni: string; denganRapat: boolean }) {
  const tuntas = sudahTuntas(p, p.tugas)
  const kelola = canKelolaPapanRapat(role, p.rapat.type)
  const lewat = lewatTenggat(p, p.tugas, hariIni)
  const sel = 'block px-4 pb-2.5 lg:table-cell lg:px-3 lg:py-3'
  const panjang = stripMarkdown(p.discussion).length > 260
  return (
    <tr className={cn('block border-t pt-3 align-top lg:table-row lg:pt-0', tuntas && 'bg-success-wash/30')}>
      <td className={cn(sel, 'lg:px-4')}>
        {p.follow_up && <p className="font-medium">{p.follow_up}</p>}
        <Markdown content={p.discussion} className={cn('text-sm', panjang && 'line-clamp-4', p.follow_up && 'text-muted-foreground', tuntas && 'text-muted-foreground')} />
        {(panjang || denganRapat) && (
          <Link href={`/rapat/${p.rapat.id}`} className="mt-1 inline-block text-xs text-muted-foreground hover:text-foreground hover:underline">
            {denganRapat ? `${p.rapat.subject} · ${tgl(p.rapat.date)}` : 'Baca di notulen'}
          </Link>
        )}
      </td>
      <td className={sel}>
        <Badge variant="outline" className={cn('h-auto whitespace-normal rounded-md text-left text-[11px]', agendaTagStyle(p.tag).badge)}>{AGENDA_TAG_LABELS[p.tag] ?? p.tag}</Badge>
      </td>
      <td className={sel}>
        {p.pic && <p className="font-medium">{p.pic}</p>}
        {p.tugas.map(t => (
          <Link key={t.id} href={`/tasks/${t.id}`} className="flex flex-wrap items-center gap-x-1.5 text-[13px] hover:underline">
            <span className="font-medium">{t.pic ?? 'Tanpa PIC'}</span>
            <span className="text-xs" style={{ color: WARNA_STATUS_TUGAS[t.status] }}>{LABEL_STATUS_TUGAS[t.status]}</span>
          </Link>
        ))}
        {p.tenggat && (
          <p className={cn('text-xs tabular-nums', lewat ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
            {lewat ? 'Lewat tenggat ' : ''}{tgl(p.tenggat)}
          </p>
        )}
        {!tuntas && TAG_BERTUGAS.includes(p.tag) && p.tugas.length === 0 && canAssignAnyTask(role) && (
          <Link href={`/tasks/baru?meeting_id=${p.rapat.id}&agenda_id=${p.id}`}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline print:hidden">
            <ExternalLink className="h-3 w-3" />Jadikan tugas
          </Link>
        )}
      </td>
      <td className={sel}>
        {p.tag === 'approval' ? <StatusApproval p={p} role={role} /> : (
          <>
            <CentangButir
              id={p.id}
              label={LABEL_CENTANG[p.tag]}
              selesai={tuntas}
              alasan={!kelola ? 'Hanya penyunting notulen rapat ini yang bisa mencentang'
                : p.diarsipkan_at ? 'Sudah diarsipkan dari papan'
                : p.tugas.length > 0 && !p.selesai_at ? 'Mengikuti status di Papan Tugas' : undefined}
            />
            {p.selesai_at && <p className="mt-0.5 pl-6 text-xs text-muted-foreground">{tgl(new Date(new Date(p.selesai_at).getTime() + 7 * 3600_000).toISOString())}</p>}
          </>
        )}
      </td>
      <td className={sel}>
        {p.catatan_tl && <p className="whitespace-pre-line text-[13px]">{p.catatan_tl}</p>}
        {kelola && <UbahTindakLanjut id={p.id} pic={p.pic} tenggat={p.tenggat} catatan={p.catatan_tl} saranId={ID_SARAN} />}
      </td>
    </tr>
  )
}

function StatusApproval({ p, role }: { p: PoinPapan; role: UserRole }) {
  const status = p.approval_status ?? 'menunggu'
  const biayaKosong = menungguBiaya(p)
  return (
    <div className="space-y-1.5 text-[13px]">
      <p className={cn('font-semibold', status === 'disetujui' ? 'text-success' : status === 'ditolak' ? 'text-destructive' : 'text-warning')}>
        {status === 'disetujui' ? 'Disetujui' : status === 'ditolak' ? 'Ditolak' : 'Menunggu keputusan'}
      </p>
      {p.biaya != null && <p className="tabular-nums text-muted-foreground">{formatRupiah(p.biaya)}</p>}
      {biayaKosong && (canIsiBiayaRapat(role)
        ? <FormBiaya id={p.id} biaya={null} catatan={null} />
        : <p className="text-xs text-warning">Menunggu bendahara mengisi biaya</p>)}
      {canDecideRapatApproval(role) && !p.diarsipkan_at && status === 'menunggu' && <AksiApproval id={p.id} status={status} />}
    </div>
  )
}

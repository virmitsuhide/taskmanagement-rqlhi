import { createServerClient } from '@/lib/supabase/server'
import { ROLE_LABELS } from '@/lib/auth/permissions'
import type { UserRole } from '@/types'
import { genderDariSapaan } from '@/lib/pkg/types'
import { usulanDS01, usulanTH01, type Usulan } from '@/lib/pkg/usulan'
import type {
  JenisPegawai, PkgInputKepala, PkgItem, PkgKelompok, PkgPenugasan, PkgPenyesuaian,
  PkgPeran, PkgPeriode, PkgPeserta,
} from '@/lib/pkg/types'

/**
 * Bacaan data PKG (drizzle/0129). Semua fungsi mengembalikan `null` bila
 * tabelnya belum ada — pemanggil membedakannya dari "belum ada isi" dan
 * menampilkan petunjuk menjalankan migrasi.
 */

const TABEL_HILANG = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205')

export async function getDaftarPeriode(): Promise<PkgPeriode[] | null> {
  const { data, error } = await createServerClient().from('pkg_periode').select('*').order('tahun', { ascending: false })
  if (error) {
    if (TABEL_HILANG(error)) return null
    throw new Error(`PKG: gagal membaca periode — ${error.message}`)
  }
  return (data ?? []) as PkgPeriode[]
}

/** Periode yang sedang dikerjakan: yang diminta, selain itu yang terbaru belum final, selain itu yang terbaru. */
export function pilihPeriode(daftar: PkgPeriode[], tahun?: number | null): PkgPeriode | null {
  if (tahun) {
    const p = daftar.find(x => x.tahun === tahun)
    if (p) return p
  }
  return daftar.find(x => x.status !== 'final') ?? daftar[0] ?? null
}

/** Periode yang terbuka bagi pegawai biasa (menu PKG tampil hanya bila ada). */
export async function getPeriodeTerbuka(): Promise<PkgPeriode | null> {
  const { data, error } = await createServerClient().from('pkg_periode').select('*')
    .in('status', ['isi', 'kalibrasi']).order('tahun', { ascending: false }).limit(1)
  if (error) {
    if (TABEL_HILANG(error)) return null
    throw new Error(`PKG: gagal membaca periode terbuka — ${error.message}`)
  }
  return ((data ?? [])[0] as PkgPeriode | undefined) ?? null
}

export interface BankPkg {
  kelompok: PkgKelompok[]
  peran: PkgPeran[]
  items: PkgItem[]
}

const UKURAN_HALAMAN = 1000

/**
 * Membaca SEMUA baris sebuah kueri. API Supabase memotong hasil di 1.000 baris
 * tanpa memberi tahu — penugasan dan jawaban PKG mudah melewatinya (±30
 * pegawai × belasan formulir × puluhan butir), dan yang hilang adalah
 * jawaban, bukan galat. Kueri harus punya urutan yang stabil (order('id')).
 */
export async function semuaBaris<T>(
  apa: string,
  ambil: (dari: number, sampai: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += UKURAN_HALAMAN) {
    const { data, error } = await ambil(dari, dari + UKURAN_HALAMAN - 1)
    if (error) throw new Error(`PKG: gagal membaca ${apa} — ${error.message}`)
    hasil.push(...((data ?? []) as T[]))
    if (!data || data.length < UKURAN_HALAMAN) return hasil
  }
}

async function baca<T>(tabel: string, periodeId: string, urut?: string): Promise<T[]> {
  return semuaBaris<T>(tabel, (dari, sampai) => {
    let q = createServerClient().from(tabel).select('*').eq('periode_id', periodeId)
    if (urut) q = q.order(urut, { ascending: true })
    // Kelompok & peran berkunci (periode, kode) — tak punya kolom id.
    return q.order(tabel === 'pkg_kelompok' || tabel === 'pkg_peran' ? 'kode' : 'id', { ascending: true }).range(dari, sampai)
  })
}

export async function getBank(periodeId: string): Promise<BankPkg> {
  const [kelompok, peran, items] = await Promise.all([
    baca<PkgKelompok>('pkg_kelompok', periodeId, 'urutan'),
    baca<PkgPeran>('pkg_peran', periodeId, 'urutan'),
    baca<PkgItem>('pkg_item', periodeId, 'urutan'),
  ])
  return { kelompok, peran, items }
}

export const getPeserta = (periodeId: string) => baca<PkgPeserta>('pkg_peserta', periodeId, 'nama')
export const getPenugasan = (periodeId: string) => baca<PkgPenugasan>('pkg_penugasan', periodeId)
export const getInputKepala = (periodeId: string) => baca<PkgInputKepala>('pkg_input_kepala', periodeId)
export const getPenyesuaian = (periodeId: string) => baca<PkgPenyesuaian>('pkg_penyesuaian', periodeId)

// ── Pegawai: guru, karyawan, dan pengurus ────────────────────────

/** Satu orang yang bisa dinilai atau menilai, apa pun tabel asalnya. */
export interface Pegawai {
  jenis: JenisPegawai
  id: string
  nama: string
  sapaan: string | null
  /** Akun users yang tertaut (jabatan = users.role). */
  userId: string | null
  /** Role akun tertaut/akun itu sendiri — dasar usulan jabatan. */
  role: string | null
  employment: string | null
  unit: string | null
}

/** Kunci tunggal untuk satu pegawai di antara tiga tabel. */
export const kunciPegawai = (jenis: JenisPegawai, id: string) => `${jenis}:${id}`

/**
 * Semua orang yang pantas muncul di PKG: guru & karyawan aktif selain guru
 * kontrak RQ (OS — PKG-nya terpisah, akhir tahun ajaran), ditambah akun
 * pengurus yang tak punya baris guru/karyawan. Kepala RQ tidak ikut dinilai.
 *
 * Akun pengurus yang tertaut ke seorang guru TIDAK muncul sendiri — ia sudah
 * diwakili baris gurunya, lengkap dengan role-nya.
 */
export async function getSemuaPegawai(): Promise<Pegawai[]> {
  const db = createServerClient()
  const [guru, karyawan, akun] = await Promise.all([
    db.from('teachers').select('id, full_name, sapaan, linked_user_id, employment_type, unit, is_active')
      .is('deleted_at', null).eq('is_active', true),
    db.from('employees').select('id, full_name, sapaan, linked_user_id, employment_type, is_active')
      .is('deleted_at', null).eq('is_active', true),
    db.from('users').select('id, display_name, full_name, sapaan, role'),
  ])
  for (const r of [guru, karyawan, akun]) if (r.error) throw new Error(`PKG: gagal membaca pegawai — ${r.error.message}`)

  const roleDari = new Map((akun.data ?? []).map(u => [u.id as string, u.role as string]))
  const tertaut = new Set<string>()
  const hasil: Pegawai[] = []

  for (const g of guru.data ?? []) {
    if (g.employment_type === 'kontrak_rq') continue
    if (g.linked_user_id) tertaut.add(g.linked_user_id)
    hasil.push({
      jenis: 'teacher', id: g.id, nama: g.full_name, sapaan: g.sapaan, userId: g.linked_user_id ?? null,
      role: g.linked_user_id ? roleDari.get(g.linked_user_id) ?? null : null,
      employment: g.employment_type, unit: g.unit,
    })
  }
  for (const k of karyawan.data ?? []) {
    if (k.employment_type === 'kontrak_rq') continue
    if (k.linked_user_id) tertaut.add(k.linked_user_id)
    hasil.push({
      jenis: 'employee', id: k.id, nama: k.full_name, sapaan: k.sapaan, userId: k.linked_user_id ?? null,
      role: k.linked_user_id ? roleDari.get(k.linked_user_id) ?? null : null,
      employment: k.employment_type, unit: null,
    })
  }
  const namaJabatan = (role: UserRole, orang: string) => {
    const label = ROLE_LABELS[role] ?? role
    return orang && orang !== label && !role.startsWith('bph_') && !role.startsWith('kepsek_') ? `${label} — ${orang}` : label
  }
  for (const u of akun.data ?? []) {
    if (u.role === 'kepala_rq' || u.role === 'admin') continue
    // Penilai melekat pada JABATAN, bukan pada orangnya: akun pengurus selalu
    // muncul sendiri sebagai "Kumik — Luluk Aulia", walau orangnya juga guru.
    // Pemilih penilai menyembunyikan baris guru yang punya akun (lihat
    // getPenilaiPool) supaya satu orang tidak tampil dobel.
    const orang = u.full_name || u.display_name
    hasil.push({
      jenis: 'user', id: u.id, nama: namaJabatan(u.role as UserRole, orang),
      sapaan: u.sapaan, userId: u.id, role: u.role, employment: null, unit: null,
    })
  }
  return hasil.sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
}

/**
 * Pilihan penilai (KO & peer) di halaman penugasan: akun pengurus per jabatan,
 * ditambah guru/karyawan yang TIDAK punya akun pengurus. Guru yang punya akun
 * diwakili akunnya, karena penilai melekat pada jabatan, bukan pada orang.
 */
export async function getPenilaiPool(): Promise<Pegawai[]> {
  return (await getSemuaPegawai()).filter(p => p.jenis === 'user' || !p.userId)
}

/** Unit yang dinilai lewat PKG tahunan yayasan. */
const UNIT_PESERTA = ['sd', 'smp']
const STATUS_PESERTA = ['tetap_yayasan', 'kontrak_yayasan']

/**
 * Siapa yang BOLEH DINILAI di PKG tahunan: guru & manajemen berstatus tetap/kontrak
 * yayasan di SD dan SMP, ditambah karyawan RQ (mis. Bendahara). Kepala RQ tidak
 * dinilai; guru kontrak RQ punya PKG terpisah; unit lain tidak ikut.
 *
 * Lebih sempit dari getSemuaPegawai(), yang tetap dipakai sebagai kumpulan
 * PENILAI (KO & peer) — penilai boleh siapa saja yang aktif.
 */
export async function getCalonPeserta(): Promise<Pegawai[]> {
  const semua = await getSemuaPegawai()
  return semua.filter(p => {
    if (p.role === 'kepala_rq') return false
    if (p.jenis === 'employee') return true
    if (p.jenis === 'teacher') {
      return STATUS_PESERTA.includes(p.employment ?? '') && UNIT_PESERTA.includes(p.unit ?? '')
    }
    return false
  })
}

/** Akun Kepala RQ — penilai tipe K. */
export async function getKepalaRq(): Promise<{ id: string; nama: string } | null> {
  const { data, error } = await createServerClient().from('users').select('id, display_name, full_name')
    .eq('role', 'kepala_rq').order('created_at', { ascending: true }).limit(1)
  if (error) throw new Error(`PKG: gagal membaca Kepala RQ — ${error.message}`)
  const u = data?.[0]
  return u ? { id: u.id, nama: u.full_name || u.display_name } : null
}

// ── Usulan untuk input Kepala RQ ─────────────────────────────────

/**
 * Usulan skor per kode item (DS01, TH01) untuk satu guru. Karyawan dan
 * pengurus tanpa baris guru tidak punya data KPI/setoran, jadi tak ada usulan.
 */
export async function getUsulan(teacherId: string, tahun: number): Promise<Record<string, Usulan>> {
  const db = createServerClient()
  const [kpi, profil] = await Promise.all([
    // Rubrik DS01 final: keterlambatan Januari–November.
    db.from('kpi_monthly').select('month, late_minutes').eq('teacher_id', teacherId).eq('year', tahun).lte('month', 11),
    db.from('teachers').select('quran_competencies, ijazah_sanad').eq('id', teacherId).maybeSingle(),
  ])
  const hasil: Record<string, Usulan> = {}
  // Tiap sumber dibaca terpisah: tabel yang gagal dibaca tidak boleh menjatuhkan usulan lainnya.
  if (!kpi.error) {
    const baris = kpi.data ?? []
    hasil.DS01 = usulanDS01(baris.reduce((a, r) => a + Number(r.late_minutes ?? 0), 0), baris.length)
  }
  if (!profil.error && profil.data) {
    hasil.TH01 = usulanTH01(profil.data.quran_competencies, profil.data.ijazah_sanad)
  }
  return hasil
}

/** Sapaan → label ringkas untuk daftar. */
export function labelGender(sapaan: string | null): string {
  const g = genderDariSapaan(sapaan)
  return g === 'L' ? 'Ust.' : g === 'P' ? 'Usth.' : '—'
}

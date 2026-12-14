import { createServerClient } from '@/lib/supabase/server'
import { semuaBaris } from '@/lib/data/pkg'
import { paramFor } from '@/lib/kpi/parameter'
import { posisiHafalan, type SetoranGuru } from '@/lib/rq/setoran-guru'
import {
  panduanGE02, panduanGQ02, panduanGQ03, panduanKR01, panduanKR01G, panduanTF01, panduanTH02, panduanTJ02, type Panduan,
} from '@/lib/pkg/panduan'
import type { PkgPeserta } from '@/lib/pkg/types'
import type { Jenjang } from '@/types'

/**
 * Panduan data sistem untuk satu peserta PKG (lihat lib/pkg/panduan.ts).
 * Mengembalikan panduan per kode butir; butir tanpa data sistem tidak ada di hasil.
 *
 * Tiap sumber dibaca terpisah dan gagal sendiri-sendiri: tabel yang tak bisa
 * dibaca tidak boleh menghilangkan panduan dari sumber lain atau formulirnya.
 */

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const tglLabel = (iso: string) => { const [, m, d] = iso.split('-'); return `${Number(d)} ${BULAN[Number(m) - 1]}` }
/** Tanggal WIB dari timestamptz. */
const tanggalWib = (ts: string) => new Date(new Date(ts).getTime() + 7 * 3600_000).toISOString().slice(0, 10)
const selisihHari = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000)

interface Pegawai { teacherId: string | null; userId: string | null; unit: Jenjang | null; nama: string | null }

async function kenali(p: Pick<PkgPeserta, 'pegawai_jenis' | 'pegawai_id' | 'user_id'>): Promise<Pegawai> {
  const db = createServerClient()
  let teacherId: string | null = p.pegawai_jenis === 'teacher' ? p.pegawai_id : null
  let userId = p.user_id ?? (p.pegawai_jenis === 'user' ? p.pegawai_id : null)
  if (!userId && p.pegawai_jenis === 'employee') {
    const { data } = await db.from('employees').select('linked_user_id').eq('id', p.pegawai_id).maybeSingle()
    userId = data?.linked_user_id ?? null
  }
  if (!teacherId && userId) {
    const { data } = await db.from('teachers').select('id').eq('linked_user_id', userId).is('deleted_at', null).limit(1)
    teacherId = data?.[0]?.id ?? null
  }
  if (!teacherId) return { teacherId: null, userId, unit: null, nama: null }
  const { data: t } = await db.from('teachers').select('unit, full_name, linked_user_id').eq('id', teacherId).maybeSingle()
  return { teacherId, userId: userId ?? t?.linked_user_id ?? null, unit: (t?.unit as Jenjang | null) ?? null, nama: t?.full_name ?? null }
}

export async function getPanduanPeserta(
  peserta: Pick<PkgPeserta, 'pegawai_jenis' | 'pegawai_id' | 'user_id'>, tahun: number,
): Promise<Record<string, Panduan>> {
  const db = createServerClient()
  const g = await kenali(peserta)
  const hasil: Record<string, Panduan> = {}
  const dari = `${tahun}-01-01`, sampai = `${tahun}-12-31`
  const aman = async (f: () => Promise<void>) => { try { await f() } catch { /* sumber ini dilewati */ } }

  if (g.teacherId) {
    const T = g.teacherId
    await Promise.all([
      // GQ03 & GE02 — jeda input setoran.
      aman(async () => {
        type Log = { setoran_date: string; created_at: string; ekstra_slot_id: string | null }
        const ambil = (tabel: string) => semuaBaris<Log>(tabel, (a, b) => db.from(tabel).select('setoran_date, created_at, ekstra_slot_id')
          .eq('teacher_id', T).gte('setoran_date', dari).lte('setoran_date', sampai).order('id').range(a, b))
        const logs = [...await ambil('tahfidz_logs'), ...await ambil('tahsin_logs')]
        if (logs.length === 0) return
        const tgl = logs.map(l => l.setoran_date).sort()
        const periode = `${tglLabel(tgl[0])}–${tglLabel(tgl[tgl.length - 1])} ${tahun}`
        const jedaPer = (xs: Log[]) => {
          const m = new Map<string, number>()
          for (const l of xs) m.set(l.setoran_date, Math.max(m.get(l.setoran_date) ?? 0, selisihHari(tanggalWib(l.created_at), l.setoran_date)))
          return [...m.values()]
        }
        const reguler = jedaPer(logs.filter(l => !l.ekstra_slot_id))
        hasil.GQ03 = panduanGQ03(reguler.filter(j => j > 0).length, reguler.length, periode)
        const ekstra = jedaPer(logs.filter(l => l.ekstra_slot_id))
        if (ekstra.length) hasil.GE02 = panduanGE02(ekstra, periode)
      }),
      // GQ02 — kelulusan ujian tahsin siswa yang didaftarkan guru ini.
      aman(async () => {
        const { data, error } = await db.from('ujian_tahsin').select('siswa, selesai_at').eq('created_by_teacher', T).eq('status', 'selesai')
          .gte('created_at', dari)
        if (error) return
        let lulus = 0, total = 0
        for (const u of data ?? []) for (const s of (u.siswa ?? []) as { predikat?: string | null }[]) {
          if (!s.predikat) continue
          total++
          if (s.predikat === 'lulus') lulus++
        }
        hasil.GQ02 = panduanGQ02(lulus, total, `ujian tercatat sejak Agustus ${tahun}`)
      }),
      // KR01G — penguji ujian (nama penguji dicocokkan lewat ujian_pengujis).
      aman(async () => {
        const { data: nm } = await db.from('ujian_pengujis').select('nama').eq('teacher_id', T)
        const nama = [...new Set([...(nm ?? []).map(n => n.nama as string), ...(g.nama ? [g.nama] : [])])]
        if (nama.length === 0) return
        const [tsn, tfz] = await Promise.all([
          db.from('ujian_tahsin').select('id', { count: 'exact', head: true }).in('penguji', nama).eq('status', 'selesai').gte('created_at', dari),
          db.from('ujian_tahfidz').select('tipe').in('penguji', nama).eq('status', 'selesai').gte('created_at', dari),
        ])
        const juziyah = (tfz.data ?? []).filter(x => x.tipe === '1_juz').length
        const tasmi = (tfz.data ?? []).length - juziyah
        hasil.KR01G = panduanKR01G([
          { nama: 'penguji tahsin/jilid', jumlah: tsn.count ?? 0 },
          { nama: 'penguji juz\'iyah', jumlah: juziyah },
          { nama: 'penguji tasmi\'', jumlah: tasmi },
        ], `ujian sejak Agustus ${tahun}`)
      }),
      // TF01 & TH02 — setoran guru terakhir.
      aman(async () => {
        const { data, error } = await db.from('setoran_guru').select('*').eq('teacher_id', T).lte('tanggal', sampai)
          .order('tanggal', { ascending: false }).order('created_at', { ascending: false })
        if (error) return
        const rows = (data ?? []) as SetoranGuru[]
        const tfz = rows.find(s => s.jenis === 'tahfidz')
        const tuh = rows.find(s => s.jenis === 'tuhfatul')
        const P = paramFor(g.unit)
        if (tfz) {
          const pos = posisiHafalan(tfz)
          hasil.TF01 = panduanTF01(Math.round((pos.juz + pos.halaman / 20) * 10) / 10, g.unit === 'sd' || g.unit === 'smp' ? P.targetJuz : null, `setoran ${tglLabel(tfz.tanggal)}`)
        }
        if (tuh?.bait_ke) hasil.TH02 = panduanTH02(Math.min(tuh.bait_ke, P.totalBait), `setoran ${tglLabel(tuh.tanggal)}`)
      }),
    ])
  }

  if (g.userId) {
    const U = g.userId
    await aman(async () => {
      const { data, error } = await db.from('tasks').select('status, weight, due_date, verified_at, updated_at, return_notes')
        .eq('assigned_to', U).is('deleted_at', null).gte('created_at', dari)
      if (error) return
      const hariIni = tanggalWib(new Date().toISOString())
      const t = { tepat: 0, telat: 0, lewatBelum: 0, dikembalikan: 0 }
      const selesai = { ringan: 0, sedang: 0, berat: 0 }
      for (const x of data ?? []) {
        if (x.status === 'returned' || x.return_notes) t.dikembalikan++
        if (x.status === 'done') {
          if (x.weight === 'hard') selesai.berat++; else if (x.weight === 'easy') selesai.ringan++; else selesai.sedang++
        }
        if (!x.due_date) continue
        if (x.status === 'done') {
          const tuntas = tanggalWib((x.verified_at ?? x.updated_at) as string)
          if (tuntas <= x.due_date) t.tepat++; else t.telat++
        } else if (x.due_date < hariIni) t.lewatBelum++
      }
      hasil.TJ02 = panduanTJ02(t)
      hasil.KR01 = panduanKR01(selesai)
    })
  }
  return hasil
}

import { sisaHari } from './fokus'
import type { SaringJenis } from './jenis'
import type { JenisTugas, TaskStatus } from '@/types'

/**
 * Hitungan Analitik Tim — murni, tanpa basis data.
 *
 * Tujuannya melihat pekerjaan yang macet dan beban yang timpang, bukan memberi
 * nilai orang. Karena itu ketepatan waktu hanya dihitung bersama-sama, tidak
 * dirinci per orang.
 *
 * Semua tanggal YYYY-MM-DD menurut kalender WIB.
 */

export interface TugasAnalitik {
  id: string
  title: string
  status: TaskStatus
  jenis: JenisTugas | null
  /** Pemegang tugas. */
  userId: string
  dibuat: string
  mulai: string | null
  tenggat: string | null
  /** Penyerahan terakhir sebelum disahkan; bila tak tercatat, tanggal disahkan. Hanya untuk yang selesai. */
  diserahkan: string | null
  disahkan: string | null
}

export type Rentang = 'bulan' | '3bulan' | 'semua'
export const LABEL_RENTANG: Record<Rentang, string> = { bulan: 'Bulan ini', '3bulan': '3 bulan', semua: 'Semua' }

export function bacaRentang(nilai: unknown): Rentang {
  return nilai === 'bulan' || nilai === 'semua' ? nilai : '3bulan'
}

/** 'YYYY-MM' digeser n bulan. */
export function geserBulan(bulan: string, n: number): string {
  const [y, m] = bulan.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}

export function awalRentang(r: Rentang, hariIni: string): string | null {
  if (r === 'semua') return null
  return `${geserBulan(hariIni.slice(0, 7), r === 'bulan' ? 0 : -2)}-01`
}

/**
 * Keadaan tugas yang belum selesai. Yang sudah diserahkan tidak disebut
 * terlambat: bolanya ada di pemeriksa — sama dengan pengingat di lonceng.
 */
export type Keadaan = 'lewat' | 'jalan' | 'belum' | 'periksa'

export function keadaan(t: Pick<TugasAnalitik, 'status' | 'tenggat'>, hariIni: string): Keadaan | null {
  if (t.status === 'done') return null
  if (t.status === 'submitted') return 'periksa'
  const sisa = sisaHari({ due_date: t.tenggat }, hariIni)
  if (sisa !== null && sisa < 0) return 'lewat'
  return t.status === 'todo' ? 'belum' : 'jalan'
}

const selisih = (dari: string, ke: string) => Math.max(0, sisaHari({ due_date: ke }, dari) ?? 0)

/** Median, bukan rata-rata: satu tugas yang tertinggal berbulan-bulan tidak menyeret angkanya. */
export function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const u = [...xs].sort((a, b) => a - b)
  const t = Math.floor(u.length / 2)
  return u.length % 2 ? u[t] : (u[t - 1] + u[t]) / 2
}

export interface BebanOrang { userId: string; terbuka: Record<Keadaan, number>; total: number; selesai: number }

export interface AnalitikTim {
  selesai: number
  /** Selesai yang punya tenggat — pembagi ketepatan waktu. */
  bertenggat: number
  tepat: number
  lamaKerja: number | null
  lamaPeriksa: number | null
  terbuka: Record<Keadaan, number>
  totalTerbuka: number
  tanpaTenggat: number
  beban: BebanOrang[]
  jenis: Record<SaringJenis, number>
  terlambat: { tugas: TugasAnalitik; hari: number }[]
  /** Enam bulan terakhir: tugas masuk dan tugas yang diserahkan. */
  tren: { bulan: string; masuk: number; selesai: number }[]
}

const kosong = (): Record<Keadaan, number> => ({ lewat: 0, jalan: 0, belum: 0, periksa: 0 })

export function hitungAnalitik(tugas: TugasAnalitik[], hariIni: string, rentang: Rentang): AnalitikTim {
  const awal = awalRentang(rentang, hariIni)
  const selesai = tugas.filter(t => t.status === 'done' && t.diserahkan && (!awal || t.diserahkan >= awal))
  const bertenggat = selesai.filter(t => t.tenggat)

  const terbuka = kosong()
  const jenis: Record<SaringJenis, number> = { task: 0, assignment: 0, project: 0, belum: 0 }
  const beban = new Map<string, BebanOrang>()
  const orang = (id: string) => {
    let b = beban.get(id)
    if (!b) beban.set(id, b = { userId: id, terbuka: kosong(), total: 0, selesai: 0 })
    return b
  }
  const terlambat: AnalitikTim['terlambat'] = []
  let tanpaTenggat = 0

  for (const t of tugas) {
    const k = keadaan(t, hariIni)
    if (!k) continue
    terbuka[k]++
    jenis[t.jenis ?? 'belum']++
    const b = orang(t.userId)
    b.terbuka[k]++
    b.total++
    if (!t.tenggat) tanpaTenggat++
    if (k === 'lewat') terlambat.push({ tugas: t, hari: selisih(t.tenggat!, hariIni) })
  }
  for (const t of selesai) {
    orang(t.userId).selesai++
    jenis[t.jenis ?? 'belum']++
  }

  const bulanIni = hariIni.slice(0, 7)
  const tren = Array.from({ length: 6 }, (_, i) => geserBulan(bulanIni, i - 5)).map(bulan => ({
    bulan,
    masuk: tugas.filter(t => t.dibuat.startsWith(bulan)).length,
    selesai: tugas.filter(t => t.status === 'done' && t.diserahkan?.startsWith(bulan)).length,
  }))

  return {
    selesai: selesai.length,
    bertenggat: bertenggat.length,
    tepat: bertenggat.filter(t => t.diserahkan! <= t.tenggat!).length,
    // Tanggal mulai yang direncanakan dipakai bila lebih lambat dari tanggal
    // dibuat: tugas yang disiapkan jauh hari tidak dihitung lama.
    lamaKerja: median(selesai.map(t => selisih(t.mulai && t.mulai > t.dibuat ? t.mulai : t.dibuat, t.diserahkan!))),
    lamaPeriksa: median(selesai.filter(t => t.disahkan).map(t => selisih(t.diserahkan!, t.disahkan!))),
    terbuka,
    totalTerbuka: Object.values(terbuka).reduce((a, b) => a + b, 0),
    tanpaTenggat,
    beban: [...beban.values()].sort((a, b) => b.total - a.total || b.terbuka.lewat - a.terbuka.lewat || b.selesai - a.selesai),
    jenis,
    terlambat: terlambat.sort((a, b) => b.hari - a.hari),
    tren,
  }
}

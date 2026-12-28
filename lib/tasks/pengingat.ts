import { addDays } from './gantt'
import { sisaHari } from './fokus'
import type { Task, TaskStatus } from '@/types'

/**
 * Pengingat tenggat di lonceng — murni, tanpa basis data.
 *
 * Diturunkan langsung dari tenggat tugas, bukan baris notifikasi yang dibuat
 * terjadwal: tenggat yang digeser atau tugas yang diserahkan langsung mengubah
 * isinya, dan tidak ada penjadwal yang bisa lupa berjalan.
 *
 * `hariIni` selalu tanggal kalender WIB (YYYY-MM-DD) dari pemanggil.
 */

/** Diingatkan mulai H-2. */
export const HARI_SEBELUM = 2

/** Yang sudah diserahkan tidak ditagih lagi: bolanya ada di pemeriksa. */
export const STATUS_DITAGIH: TaskStatus[] = ['todo', 'in_progress', 'problem', 'returned']

export interface PengingatTenggat {
  taskId: string
  title: string
  /** Selisih hari ke tenggat; negatif = sudah lewat. */
  sisa: number
}

/**
 * Hari terakhir pengingat ini "berbunyi": H-2, hari-H, sehari sesudah lewat,
 * lalu tiap 7 hari. Tidak tiap hari — angka merah yang selalu menyala akan
 * berhenti diperhatikan.
 */
export function hariBunyi(tenggat: string, sisa: number): string {
  if (sisa > 0) return addDays(tenggat, -HARI_SEBELUM)
  if (sisa === 0) return tenggat.slice(0, 10)
  return addDays(tenggat, 1 + 7 * Math.floor((-sisa - 1) / 7))
}

export function susunPengingat(
  tugas: Pick<Task, 'id' | 'title' | 'status' | 'due_date'>[],
  hariIni: string,
  terakhirDilihat: string | null,
): { daftar: PengingatTenggat[]; baru: number } {
  const daftar: PengingatTenggat[] = []
  let baru = 0
  for (const t of tugas) {
    const sisa = sisaHari(t, hariIni)
    if (sisa === null || sisa > HARI_SEBELUM || !STATUS_DITAGIH.includes(t.status)) continue
    daftar.push({ taskId: t.id, title: t.title, sisa })
    const bunyi = Date.parse(`${hariBunyi(t.due_date!, sisa)}T00:00:00+07:00`)
    if (!terakhirDilihat || Date.parse(terakhirDilihat) < bunyi) baru++
  }
  // Hari ini, lalu yang segera, lalu yang lewat mulai dari yang terbaru —
  // supaya tugas yang sudah lama lewat tidak menutupi yang masih bisa dikejar.
  const golongan = (s: number) => (s === 0 ? 0 : s > 0 ? 1 : 2)
  daftar.sort((a, b) => golongan(a.sisa) - golongan(b.sisa) || Math.abs(a.sisa) - Math.abs(b.sisa) || a.title.localeCompare(b.title))
  return { daftar, baru }
}

export function teksSisa(sisa: number): string {
  if (sisa < 0) return `Lewat ${-sisa} hari`
  if (sisa === 0) return 'Tenggat hari ini'
  if (sisa === 1) return 'Tenggat besok'
  return `Tenggat ${sisa} hari lagi`
}

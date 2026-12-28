import type { Task } from '@/types'

/** Hasil kerja yang dilampirkan pelaksana saat menyerahkan tugas (0141). */
export interface IsianHasil {
  hasil: string
  /** Mentah dari form: satu tautan per baris. */
  tautan: string
}

export const MAKS_HASIL = 5000
export const MAKS_TAUTAN = 10

/**
 * Satu baris menjadi alamat yang aman dijadikan href, atau null.
 * Hanya http/https: `javascript:` dan sejenisnya akan berjalan di browser
 * pemeriksa ketika tautannya diklik. "drive.google.com/x" diberi https://.
 */
export function rapikanTautan(baris: string): string | null {
  const s = baris.trim()
  if (!s || /\s/.test(s)) return null
  const berskema = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/:]+\.[^/:]+:\d+/.test(s)
  try {
    const u = new URL(berskema ? s : `https://${s}`)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    return u.hostname.includes('.') ? u.href : null
  } catch {
    return null
  }
}

export function bacaHasil(isian: IsianHasil): { hasil: string | null; hasil_tautan: string[] | null } | { error: string } {
  const hasil = String(isian?.hasil ?? '').trim()
  if (hasil.length > MAKS_HASIL) return { error: `Hasil terlalu panjang (paling banyak ${MAKS_HASIL} huruf).` }
  const tautan: string[] = []
  for (const baris of String(isian?.tautan ?? '').split(/\r?\n/)) {
    if (!baris.trim()) continue
    const t = rapikanTautan(baris)
    if (!t) return { error: `Tautan ini tidak dikenali: "${baris.trim().slice(0, 80)}". Tulis satu tautan per baris.` }
    if (!tautan.includes(t)) tautan.push(t)
  }
  if (tautan.length > MAKS_TAUTAN) return { error: `Paling banyak ${MAKS_TAUTAN} tautan.` }
  return { hasil: hasil || null, hasil_tautan: tautan.length ? tautan : null }
}

type BerHasil = Pick<Task, 'hasil' | 'hasil_tautan'>

export const adaHasil = (t: BerHasil) => Boolean(t.hasil || t.hasil_tautan?.length)

/** Assignment berarti hasilnya diperiksa, jadi harus ada yang bisa diperiksa. */
export const wajibHasil = (t: Pick<Task, 'jenis'>) => t.jenis === 'assignment'

/** Salinan untuk riwayat, supaya versi sebelum dikembalikan tetap terbaca. */
export const catatanHasil = (t: BerHasil) =>
  adaHasil(t) ? `Hasil: ${[t.hasil, ...(t.hasil_tautan ?? [])].filter(Boolean).join('\n')}` : null

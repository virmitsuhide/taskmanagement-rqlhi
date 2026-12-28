import type { JenisTugas } from '@/types'

/**
 * Jenis pekerjaan (0140), di luar tugas rutin. Dipilih pembuat tugas, tidak
 * pernah ditebak: tugas lama bernilai null dan tampil "Belum dipilih".
 */
export const JENIS_TUGAS: JenisTugas[] = ['task', 'assignment', 'project']

/**
 * Warna sudah diuji untuk buta warna di latar terang dan gelap (terburuk
 * ΔE 8,7 deutan). Dipakai pada batang & titik saja, bukan teks; dan sengaja
 * menjauh dari merah/hijau yang di modul ini berarti status.
 */
export const INFO_JENIS: Record<JenisTugas, { label: string; ket: string; warna: string }> = {
  task:       { label: 'Task',       ket: 'Pekerjaan kecil, sekali jadi. Contoh: pesan spanduk.', warna: '#2f7fd1' },
  assignment: { label: 'Assignment', ket: 'Penugasan yang hasilnya diserahkan lalu diperiksa. Contoh: susun proposal wisuda.', warna: '#c98500' },
  project:    { label: 'Project',    ket: 'Pekerjaan besar dengan banyak langkah, ada awal dan akhirnya. Contoh: Wisuda Akbar.', warna: '#a13d9b' },
}

export const LABEL_BELUM = 'Belum dipilih'
export const WARNA_BELUM = 'var(--muted-foreground)'

/** Nilai dari form atau alamat halaman; selain tiga jenis itu dianggap kosong. */
export function bacaJenis(nilai: unknown): JenisTugas | null {
  return JENIS_TUGAS.find(j => j === nilai) ?? null
}

export const labelJenis = (j: JenisTugas | null | undefined) => (j ? INFO_JENIS[j].label : LABEL_BELUM)
export const warnaJenis = (j: JenisTugas | null | undefined) => (j ? INFO_JENIS[j].warna : WARNA_BELUM)

export type SaringJenis = JenisTugas | 'belum'

export function bacaSaringJenis(nilai: unknown): SaringJenis | null {
  return nilai === 'belum' ? 'belum' : bacaJenis(nilai)
}

export const cocokJenis = (t: { jenis?: JenisTugas | null }, s: SaringJenis | null) =>
  !s || (t.jenis ?? 'belum') === s

export function hitungJenis(tugas: { jenis?: JenisTugas | null }[]): Record<SaringJenis, number> {
  const n = { task: 0, assignment: 0, project: 0, belum: 0 }
  for (const t of tugas) n[t.jenis ?? 'belum']++
  return n
}

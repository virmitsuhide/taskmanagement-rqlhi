import type { AgendaTag, ApprovalStatus, JenisTugas, TaskStatus } from '@/types'

/**
 * Aturan status butir rapat — fungsi murni, dipakai Papan Rapat (kartu &
 * tabel), detail rapat, dan server action supaya semuanya sependapat soal
 * kapan sebuah butir masih perlu diurus dan kapan sudah tuntas.
 *
 * Per tag notulen:
 *   approval       → menunggu → disetujui / ditolak; yang disetujui & butuh
 *                    biaya menunggu nominal dari bendahara
 *   tindak_lanjut  → tuntas bila dicentang, atau semua tugas turunannya selesai
 *   tugas          → sama; bedanya sejak awal ditujukan ke orang tertentu (0139)
 *   perlu_diskusi  → terbuka sampai dicentang sudah dibahas
 *   bahas_bph      → terbuka sampai dicentang sudah disampaikan ke BPH (0111)
 *   informasi, informasi_bph, keputusan
 *                  → catatan saja, KECUALI diberi PIC atau tenggat: artinya
 *                    ada yang harus menyampaikan / menjalankannya
 */

/** Tag yang selalu menuntut tindakan — sekaligus kolom-kolom di papan kartu. */
export const TAG_PAPAN: AgendaTag[] = ['approval', 'tindak_lanjut', 'tugas', 'perlu_diskusi', 'bahas_bph']

/** Tag yang bisa dijadikan tugas di Papan Tugas. */
export const TAG_BERTUGAS: AgendaTag[] = ['tindak_lanjut', 'tugas']

/** Bunyi centang per tag. Approval tidak dicentang, melainkan diputuskan. */
export const LABEL_CENTANG: Record<Exclude<AgendaTag, 'approval'>, string> = {
  informasi: 'Sudah disampaikan',
  informasi_bph: 'Sudah diteruskan',
  bahas_bph: 'Sudah disampaikan ke BPH',
  perlu_diskusi: 'Sudah dibahas',
  tindak_lanjut: 'Sudah ditindaklanjuti',
  tugas: 'Sudah dikerjakan',
  keputusan: 'Sudah dijalankan',
}

export interface TugasTautan {
  id: string
  title: string
  status: TaskStatus
  pic: string | null
  due_date: string | null
  jenis?: JenisTugas | null
}

/** Opsional semua selain tag: baris lama dan basis data pra-migrasi tetap terbaca. */
export interface PoinStatus {
  tag: AgendaTag
  approval_status?: ApprovalStatus | null
  butuh_biaya?: boolean
  biaya?: number | null
  selesai_at?: string | null
  pic?: string | null
  tenggat?: string | null
}

/** Approval disetujui yang butuh biaya, tetapi nominalnya belum diisi bendahara. */
export function menungguBiaya(p: PoinStatus): boolean {
  return p.tag === 'approval' && p.approval_status === 'disetujui' && Boolean(p.butuh_biaya) && p.biaya == null
}

/** Butir ini menuntut tindakan seseorang, bukan sekadar catatan. */
export function perluTindakan(p: PoinStatus): boolean {
  return TAG_PAPAN.includes(p.tag) || Boolean(p.pic || p.tenggat)
}

/**
 * Butir sudah tuntas — boleh dikeluarkan dari papan aktif.
 * Tindak lanjut tanpa tugas dan tanpa centang BELUM tuntas.
 */
export function sudahTuntas(p: PoinStatus, tugas: Pick<TugasTautan, 'status'>[] = []): boolean {
  if (p.tag === 'approval') {
    return p.approval_status === 'ditolak' || (p.approval_status === 'disetujui' && !menungguBiaya(p))
  }
  return Boolean(p.selesai_at) || (tugas.length > 0 && tugas.every(t => t.status === 'done'))
}

/** Tenggat 'YYYY-MM-DD' sudah lewat dan butirnya belum tuntas. */
export function lewatTenggat(p: PoinStatus, tugas: Pick<TugasTautan, 'status'>[], hariIni: string): boolean {
  return Boolean(p.tenggat && p.tenggat < hariIni) && !sudahTuntas(p, tugas)
}

/** Tanggal hari ini di WIB, 'YYYY-MM-DD'. */
export function hariIniWib(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)
}

/**
 * Susun butir (sudah urut order_num) menjadi poin rapat: butir berurutan
 * dengan judul yang sama satu kelompok. Butir tanpa judul — notulen sebelum
 * 0139 — berdiri sendiri-sendiri seperti dulu.
 */
export function kelompokkanPoin<T extends { poin?: string | null }>(butir: T[]): { judul: string | null; butir: T[] }[] {
  const hasil: { judul: string | null; butir: T[] }[] = []
  for (const b of butir) {
    const judul = b.poin?.trim() || null
    const akhir = hasil[hasil.length - 1]
    if (judul && akhir?.judul === judul) akhir.butir.push(b)
    else hasil.push({ judul, butir: [b] })
  }
  return hasil
}

export const LABEL_STATUS_TUGAS: Record<TaskStatus, string> = {
  todo: 'Belum mulai',
  in_progress: 'Dikerjakan',
  problem: 'Bermasalah',
  submitted: 'Menunggu review',
  done: 'Selesai',
  returned: 'Dikembalikan',
}

/** Token warna per status tugas — sama dengan warna batang di TaskCard. */
export const WARNA_STATUS_TUGAS: Record<TaskStatus, string> = {
  todo: 'var(--muted-foreground)',
  in_progress: 'var(--info)',
  problem: 'var(--destructive)',
  submitted: 'var(--warning)',
  done: 'var(--success)',
  returned: 'var(--destructive)',
}

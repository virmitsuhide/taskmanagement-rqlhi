import type { AgendaTag } from '@/types'

/**
 * Warna per sifat butir, dipakai bersama oleh form notulen, halaman rapat, dan
 * tabel tindak lanjut. Empat keluarga saja, menurut apa yang diminta dari
 * pembaca: sudah diputuskan, harus dikerjakan, menunggu orang lain, sekadar
 * tahu. Namanya selalu tertulis, jadi warna tidak pernah berdiri sendiri.
 */
const PUTUS = { badge: 'bg-success-wash text-success border-transparent', bar: 'bg-success' }
const KERJA = { badge: 'bg-info-wash text-info border-transparent', bar: 'bg-info' }
const TUNGGU = { badge: 'bg-warning-wash text-warning border-transparent', bar: 'bg-warning' }
const CATATAN = { badge: 'bg-muted text-foreground border-transparent', bar: 'bg-muted-foreground' }

export const AGENDA_TAG_STYLES: Record<AgendaTag, { badge: string; bar: string }> = {
  keputusan: PUTUS,
  tindak_lanjut: KERJA,
  tugas: KERJA,
  approval: TUNGGU,
  perlu_diskusi: TUNGGU,
  bahas_bph: TUNGGU,
  informasi: CATATAN,
  informasi_bph: CATATAN,
}

/** Dipakai bila ada baris lama dengan tag di luar daftar (mis. data pra-migrasi). */
export function agendaTagStyle(tag: AgendaTag | string) {
  return AGENDA_TAG_STYLES[tag as AgendaTag] ?? CATATAN
}

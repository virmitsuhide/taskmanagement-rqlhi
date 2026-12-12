import type { PkgPeriode } from './types'

/** Berapa lama menu PKG tetap terlihat setelah periodenya difinalkan (agar rapor mudah dicari). */
const HARI_SETELAH_FINAL = 90

/**
 * Teks menu PKG di navigasi Kepala RQ, atau null bila menunya harus hilang.
 *
 * PKG hanya setahun sekali, jadi menunya tampil selama periodenya berjalan
 * (draft/isi/kalibrasi) dan 90 hari setelah final — lalu hilang sampai
 * periode tahun berikutnya dibuat. Namanya mengikuti periode ("PKG 2026",
 * tahun depan "PKG 2027") tanpa disentuh kode.
 */
export function labelMenuPkg(daftar: PkgPeriode[] | null, sekarang: Date): string | null {
  if (!daftar) return null
  const berjalan = daftar.find(p => p.status !== 'final')
  if (berjalan) return berjalan.nama
  const final = daftar.find(p => p.final_at && sekarang.getTime() - new Date(p.final_at).getTime() < HARI_SETELAH_FINAL * 86_400_000)
  return final?.nama ?? null
}

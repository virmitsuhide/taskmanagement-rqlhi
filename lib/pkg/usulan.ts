/**
 * Usulan skor untuk item input_kepala dari data yang sudah ada di sistem.
 *
 * Fungsi-fungsi di sini murni (angka masuk → skor 0–4 + keterangan). Pengambilan
 * angkanya dari database ada di lib/data/pkg.ts. Usulan TIDAK pernah menjadi
 * nilai sendiri: Kepala RQ melihatnya, lalu memilih skor dan menyimpan
 * (docs/pkg-2026/README.md: "tampil sebagai usulan yang dikonfirmasi").
 *
 * Ambang di bawah disalin dari rubrik item di bank-item-pkg-2026.json. Bila
 * rubrik tahun depan berubah, sesuaikan di sini — ujinya ada di uji-pkg.ts.
 */

export interface Usulan {
  /** Skor 0–4 yang diusulkan; null = datanya belum cukup untuk mengusulkan. */
  skor: number | null
  /** Angka mentah yang dipakai, untuk kolom nilai_mentah. */
  mentah: string
  /** Kalimat untuk Kepala RQ: dari mana angka ini dan apa yang belum tercakup. */
  keterangan: string
}

/** DS01 — total menit terlambat Jan–Nov (rubrik final: ≤200 / ≤300 / ≤400 / ≤500 / >500). Alpha belum ada di sistem. */
export function usulanDS01(totalMenit: number, bulanTercatat: number): Usulan {
  const skor = totalMenit <= 200 ? 4 : totalMenit <= 300 ? 3 : totalMenit <= 400 ? 2 : totalMenit <= 500 ? 1 : 0
  return {
    skor,
    mentah: `${totalMenit} menit`,
    keterangan: bulanTercatat === 0
      ? 'Belum ada catatan keterlambatan di KPI bulanan Jan–Nov tahun ini.'
      : `${totalMenit} menit terlambat dari ${bulanTercatat} bulan KPI (Jan–Nov). Alpha belum tercakup — turunkan satu tingkat bila ada alpha.`,
  }
}

/**
 * TH01 — mikro-kredensial Al-Qur'an SELAIN sertifikat UMMI (rubrik final:
 * ≥5 atau sanad / 3–4 / 2 / 1 / 0). Dari kompetensi Qur'an & ijazah/sanad di
 * profil; Kepala RQ yang memverifikasi arsip di bendahara.
 */
export function usulanTH01(kompetensi: { name: string }[] | null, sanad: string[] | null): Usulan {
  const semua = [...(kompetensi ?? []).map(k => k.name), ...(sanad ?? [])].map(s => s.trim()).filter(Boolean)
  const lainnya = semua.filter(s => !/ummi/i.test(s)).length
  const adaSanad = (sanad ?? []).some(s => s.trim())
  const skor = lainnya >= 5 || adaSanad ? 4 : lainnya >= 3 ? 3 : lainnya === 2 ? 2 : lainnya === 1 ? 1 : 0
  return {
    skor,
    mentah: `${lainnya} sertifikat`,
    keterangan: semua.length === 0
      ? 'Profil belum memuat kompetensi Qur\'an maupun ijazah/sanad.'
      : `${lainnya} selain UMMI${adaSanad ? ', ada ijazah sanad' : ''}. Berasal dari isian profil — cocokkan dengan arsip di bendahara.`,
  }
}

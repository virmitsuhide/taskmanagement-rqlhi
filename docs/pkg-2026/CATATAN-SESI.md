# PKG 2026 — catatan sesi 18 November 2026

Ringkasan pekerjaan, keadaan sekarang, dan keputusan yang menunggu. Untuk dilanjutkan.

## Sudah selesai

| Tahap | Isi |
|---|---|
| 1 Fondasi | Migrasi `0129` (10 tabel `pkg_*`), seed bank dari JSON, mesin hitung (cocok dengan sheet Simulasi: 89,17 → 89 → B) |
| 2 Kepala RQ | Halaman `/pkg`: Ringkasan, Peserta, Penugasan, Input Kepala RQ (dengan usulan otomatis DS01, TF02, TH02) |
| 3 Formulir penilai | Formulir bergaya Google Form untuk self, peer, KO, Kepala RQ. Dibuka dari `/guru/pkg`, `/karyawan/pkg`, `/pkg/isi` |
| 4 Kalibrasi & rapor | Tab Kalibrasi & Hasil, penanda selisih antar-penilai, rapor cetak, foto rapor terkunci saat final, bagikan, tanda tangan, keberatan + tanggapan (migrasi `0130`) |

## Keadaan database (produksi)

- Migrasi 0129 dan 0130 sudah tertempel; snapshot dan `uji:skema` sudah diperbarui dan lolos.
- Periode **PKG 2026 berstatus `draft`** dengan bank lengkap (10 peran, 15 kelompok, 107 item).
- Peserta, penugasan, dan jawaban masih **kosong**. Pegawai belum melihat menu PKG.

## Keadaan kode

- **Belum di-commit.** File baru: `app/pkg`, `app/guru/pkg`, `app/karyawan/(portal)/pkg`, `app/actions/pkg*.ts`, `components/pkg`, `lib/pkg`, `lib/data/pkg*.ts`, `scripts/seed-pkg.ts`, `scripts/uji-pkg.ts`, `drizzle/0129*`, `drizzle/0130*`. File yang diubah: snapshot skema, `uji-skema.ts`, `package.json`, `permissions.ts`, sidebar/menu guru, dan halaman profil karyawan.
- Teruji: `npm run uji:pkg` dan satu putaran lewat database sungguhan pada periode sementara (sudah dihapus). `tsc` dan `eslint` bersih.
- **Belum teruji di browser:** tampilan dan aksi yang memakai sesi login (formulir, tanda tangan, keberatan, tombol di halaman Kepala RQ).

## Keputusan yang perlu Anda ambil

Rekomendasi saya ada di kolom kanan.

| # | Keputusan | Rekomendasi |
|---|---|---|
| 1 | Pegawai yang tidak mengajar (mis. Bendahara murni struktural): komponen "Kualitas Mengajar" (8 poin) sekarang tidak terhitung | Alihkan 8 poin itu ke komponen jabatan, agar nilainya tidak otomatis rugi |
| 2 | Apakah koordinator unit ikut dinilai? README menulis "selain kepala unit", tapi bank soal punya peran KU | Putuskan dulu. Bila dikecualikan, cukup jangan daftarkan mereka sebagai peserta; mereka tetap bisa jadi penilai (KO) |
| 3 | Jadwal. Usulan README: 1–15 Des self/peer, 16–24 Des KO & Kepala RQ, 28–31 Des kalibrasi. Hari ini 18 Nov | Bila data master belum siap, mundurkan satu pekan daripada membuka dengan data bolong |
| 4 | Pertanyaan SDM di sheet Panduan yang belum dijawab: ambang menit terlambat (DS01), pengisi KO untuk Kumik dan Koordinator Ekstra, BD06 masih Bendahara atau sudah SDM | Jawab sebelum Kepala RQ memasukkan nilai disiplin |
| 5 | Tanda tangan Kepala RQ berupa gambar di rapor (sekarang hanya tanda tangan pegawai) | Tunda; bisa memakai fitur tanda tangan KPI bila perlu |
| 6 | Ekspor Excel hasil PKG | Tunda sampai ada kebutuhan nyata |

## Yang perlu disiapkan sebelum pengisian dibuka

1. Sapaan (ust/usth) semua pegawai. Bila kosong, formulir diri sendiri diblokir.
2. Jenis kepegawaian guru dan karyawan, supaya daftar kandidat peserta benar.
3. Tautan akun pengurus ke baris guru (`linked_user_id`) bagi pengurus yang juga mengajar.

## Langkah besok (urutan yang disarankan)

1. Putuskan butir 1–3 di atas.
2. Commit kode (dengan blok "Pembaruan").
3. Uji klik di browser dengan 2–3 peserta: sebagai Kepala RQ, guru, karyawan, dan pengurus, termasuk di layar HP.
4. Masukkan peserta nyata (Peserta → Penugasan → Input), lalu buka pengisian.

## Perintah yang dipakai

- `npm run seed:pkg` — isi bank PKG 2026 (hanya saat periode masih `draft`); `npm run seed:pkg -- 2027` untuk tahun depan.
- `npm run uji:pkg` — uji mesin hitung, formulir, rapor, kalibrasi.

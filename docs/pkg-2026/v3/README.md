# PKG 2026 — bank soal v3

Revisi dari koreksi Kepala RQ pada 22 November 2026. Versi ini menggantikan v2.

- `bank-item-pkg-2026-v3.json` adalah sumber seed. Isinya sama dengan sheet `db_*` di `Bank_Soal_PKG_RQ_2026_v3.xlsx`.
- Jumlah butir: 126, termasuk 45 butir eksternal.

## Yang berubah dari v2

1. **Tiap penilai menghasilkan nilai 0–100 sendiri.**
   - Nilai rapor = Σ(bobot × nilai penilai) ÷ Σ bobot penilai yang sudah mengisi.
   - Contoh SDM: (90×60 + 80×20 + 70×10 + 80×10) ÷ 100 = 85.
2. **Ada tujuh rapor, masing-masing dengan bobot sendiri:**

   | Rapor | K | KO | E | P | S |
   |---|---|---|---|---|---|
   | SDM (SM), Kumik (KK), Bendahara (BD) | 60 | – | 20 (BPH terkait) | 10 | 10 |
   | Koordinator Unit (KU) | 60 | 10 (Kumik) | 10 (Kepala Sekolah) | 10 | 10 |
   | Koordinator Ekstra (KE) | 60 | 20 (Kumik) | – | 10 | 10 |
   | Humas (HM) | 60 | – | 20 (BPH Humas) | 10 | 10 |
   | Guru Qur'an (GR) | 60 | 20 (koordinator unitnya) | – | 10 | 10 |

   Koordinator Ekstra dan Humas merangkap guru Qur'an: nilai akhir = (rapor jabatan + rapor GR) ÷ 2, per komponen. SDM, Kumik, Bendahara, Koordinator SD/SMP hanya rapor jabatan.
   Peer: SDM ↔ Bendahara ↔ Kumik; Koord. SD ↔ Koord. SMP + Koord. Ekstra; Humas ← 3 manajemen + 3 koordinator; sebagai guru ← sesama guru Qur'an.
3. **Isi nilai 0–100 tiap penilai:**
   - **72 poin dari isiannya sendiri:** KQ 36, Perilaku 24, Inisiatif 4, Kerjasama 4, Tanggung jawab 4.
   - **28 poin bersama**, sama untuk semua penilai:
     - Disiplin 12, Tahsin 4, Tahfidz 4 — diinput Kepala RQ
     - Spiritual 8 — dari mutaba'ah self yang bersangkutan
4. **Penilai eksternal kini menilai lebih banyak komponen.**
   - Dari instrumen eksternal: 6 butir KQ (→36) dan 3 butir Perilaku (→24).
   - Ditambah 8 butir umum Inisiatif, Kerjasama, dan Tanggung jawab.
5. **Butir ditulis sebagai aspek yang dinilai**, bukan kalimat tanya.
6. **Koordinator Ekstra tidak punya penilai eksternal.** Butir `EKE*` dihapus.

## Perhitungan per penilai (tipe t)

1. Skor butir untuk tipe t = rata-rata skor semua orang bertipe t pada butir itu (0–4).
2. **KQ internal** dihitung per sub-blok: Beban 8, Karya 8, Yayasan 8, dan Jabatan atau Mengajar 12.
   - Sub-blok yang tidak diisi tipe t dikeluarkan, lalu sisanya diskalakan ke 36.
   - `KQ_MENGAJAR` = rata-rata modul GQ/GE/GK yang diampu.
3. **KQ eksternal** = rata-rata 6 butir ÷ 4 × 36. **Perilaku eksternal** = rata-rata 3 butir ÷ 4 × 24.
4. Komponen lain = rata-rata butir ÷ 4 × poin.
5. Nilai t = Σ komponen yang dinilai (72) + komponen bersama (28).

Sheet `Simulasi` memperagakan langkah ini dan mencocokkan contoh hitung Kepala RQ.

## Perubahan mesin (`lib/pkg/hitung.ts` dan kawan-kawan)

Mesin v1 menggabung penilai **per butir**. Model v3 menggabung **per penilai** sesudah tiap penilai punya nilai 0–100. Jadi `hitungPeserta` perlu ditulis ulang. Daftar perubahannya:

- `TipePenilai` + `'E'`. KO dan E bisa lebih dari satu orang dan dirata-rata seperti P.
- `pkg_peserta.rapor text[]`, misalnya `['HM','GR']` untuk Humas. Bobot diambil dari `rapor[].bobot`. Ini menggantikan `porsi_mengajar`, `jabatan`, dan `struktural`.
- `pkg_item.rapor text[]` dan `komponen`. `kelompok` sekarang berarti sub-blok di dalam komponen.
- Komponen bersama dihitung sekali dan ditambahkan ke nilai setiap penilai.
- Butir `metode = 'eksternal'` hanya tampil untuk penugasan bertipe E.
- Perlu akun Kepala Sekolah SD/SMP berfitur tunggal, mengikuti pola akun `bph_*` di migrasi 0131/0132.
- Butir N/A (TF02 bagi yang sudah 30 juz, SM03 bila tidak ada banding) dikeluarkan tanpa membuat hasil dianggap belum lengkap.
- Butir mutaba'ah hanya tampil di formulir S. Di tampilan penilai lain hanya poinnya yang terlihat.

## Menunggu konfirmasi

- **Disiplin** dijadikan komponen bersama yang diinput Kepala RQ.
- **Training & Pelatihan dan QULS** untuk sementara memakai rapor Guru.

## Revisi 10 Desember 2026 (mengikuti SOP PKG Revisi 4_XI/2026)

- **Predikat** memakai 10 tingkat SOP: A 96–100, A- 90–95, B+ 88–89, B 84–87, B- 80–83, C+ 78–79, C 74–77, C- 70–73, D 60–69, E <60.
- **Spiritual**: semua pegawai memakai mutaba'ah standar guru Qur'an (9 butir A–E, total 0–36 ÷ 36 × 8), kecuali Bendahara yang memakai Amalan Yaumiyah SOP (butir `MYB01–MYB12`, S=4…T=1; 37–48 = 8, 25–36 = 6, 13–24 = 4, ≤12 = 2).
- **Tahsin & tahfidz** = 90% input Kepala RQ (mewakili Kepala RQ, atasan, peer) + 10% self (`metode = input_kepala+self`).
- **Bendahara** memakai butir khusus `TH01B`, `TH02B`, `TF01B`, `TF02B`. Nilai maksimal: lulus Jilid 6 / mencapai Al-Qur'an; hafalan >1 juz.
- **SDM**: butir `SM01–SM06` dan `ESM01–ESM06` diganti sesuai tugas utama 2026, yaitu SOP Kepegawaian RQ, mentoring gukar, perencanaan & pelaksanaan pembinaan Qur'an guru, rekrutmen, dan penyelesaian masalah kepegawaian.
- **Disiplin DS01**: periode Jan–Nov, ambang ≤200 / >200–300 / >300–400 / >400–500 / >500 menit. **DS03**: ≥90 / 80–89 / 70–79 / 60–69 / <60%.

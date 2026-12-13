# PKG 2026 — bank soal final

Sumber: `BOBOT_PKG_final.xlsx` dari Kepala RQ (Desember 2026). Menggantikan v3.

- Teks soal, rubrik A–E, dan penilai per butir **selalu** diambil dari Excel ini:
  `npm run pkg:bank-dari-excel` → `docs/pkg-2026/bank-item-pkg-2026.json` (sumber `npm run seed:pkg`).
- 145 butir (TH02B & TF02B Bendahara dibuang 13 Des 2026: tahsin/tahfidz Bendahara cukup level tahsin TH01B dan total hafalan TF01B). Baru dibanding v3: **GN01–GN05 Dukungan terhadap Ekstra RQ** (pengganti blok Guru Ekstra
  bagi guru Qur'an yang tidak mengampu ekstra). Butir KU01–KU03, BD01–BD06, EBD01–EBD09 mengikuti teks Excel;
  di eksternal Bendahara, kesekretariatan (EBD07) masuk Kualitas & kuantitas, diskusi bendahara (EBD06) masuk Perilaku.

## Cara hitung (mesin: `lib/pkg/hitung.ts`)

1. Tiap tipe penilai (Kepala RQ, atasan internal, eksternal, peer, self) menghasilkan nilai 0–100:
   72 dari isiannya (KQ 36, Perilaku 24, Inisiatif 4, Kerjasama 4, Tanggung jawab 4) + 28 komponen bersama
   (Disiplin 12 input Kepala RQ, Spiritual 8 mutaba'ah self, Tahsin 4 & Tahfidz 4 = 90% Kepala RQ + 10% self).
2. Sub-blok yang tak boleh diisi seorang penilai dikeluarkan lalu sisanya diskalakan (mis. beban kerja guru hanya Kepala RQ).
3. Nilai rapor = Σ(bobot × nilai penilai) ÷ Σ bobot penilai yang sudah mengisi. Bobot per rapor ada di tab 1 Excel.
4. Humas & Koord. Ekstra: dua rapor (jabatan + Guru Qur'an), tiap komponen ÷ 2.
5. Guru Qur'an: Kualitas Mengajar = rata-rata modul (Qur'an reguler, Guru Ekstra **atau** Dukungan Ekstra, gukar).
6. Mengajar ekstra pengurus (Fariz, Luluk, Maulana, Nisa) = **lampiran** 0–12, tidak masuk nilai.

Satu penilai menjawab satu butir **sekali** per pegawai; jawabannya dipakai di setiap rapor yang ia nilai.

## Komentar → rapor (13 Des 2026)

RF01 dipecah menjadi **RF01A Kelebihan**, **RF01B Perlu diperbaiki** (wajib) dan **RF01C Masukan**
(opsional) untuk Kepala RQ, atasan, dan rekan; RF02 eksternal masuk kolom Masukan (`kategori` di refleksi).
Halaman rapor Kepala RQ (`/pkg/rapor/[pesertaId]`) menampilkan kompilasinya (`lib/pkg/kompilasi.ts`) dan
dua isian narasi rapor (capaian & saran, target periode depan) yang tersimpan sebagai draf di
`pkg_peserta.narasi_rapor` sampai final.

DS01 (keterlambatan) 2026 diisi dari `Rekap Presensi.xlsx` SDM: jumlah kolom "Keterlambatan (menit)"
sheet JAN 26 … NOV (periode 21 Des 2025 – 20 Nov 2026).

## Peserta 2026 (`npm run seed:pkg-penugasan-2026`)

| Pegawai | Rapor | Modul Guru Qur'an | Lampiran |
|---|---|---|---|
| Fariz (SDM) | SDM | — | Guru Ekstra |
| Luluk (Kumik) | Kumik | — | Guru Ekstra |
| Dewi Maghfiroh (Bendahara) | Bendahara | — | — |
| Erna (Koord. SD) | Koordinator Unit | — | — |
| Maulana (Koord. SMP) | Koordinator Unit | — | Guru Ekstra |
| Nisa (Koord. Ekstra) | Koord. Ekstra + Guru Qur'an | Qur'an reguler | Guru Ekstra (dinilai Kumik) |
| Sella (Humas) | Humas + Guru Qur'an | Qur'an reguler + **Dukungan Ekstra** | — |
| Hendra | Guru Qur'an | Qur'an reguler + **Dukungan Ekstra** | — |
| Rima, Akhid, Herlina | Guru Qur'an | Qur'an reguler + Guru Ekstra | — |

Guru Qur'an non-ekstra (keputusan Kepala RQ 12 Des 2026): Erna, Dewi Maghfiroh, Sella, Hendra.
Erna & Dewi dinilai dengan rapor jabatannya saja, jadi blok Dukungan Ekstra hanya muncul bagi Sella & Hendra.

## Urutan menerapkan

1. Tempel `drizzle/0134_pkg_final_PASTE_TO_SUPABASE.sql` di Supabase SQL Editor.
2. `npm run seed:bph-pkg` — menambah akun `kepsek_sd` & `kepsek_smp` (password `bismillah`).
3. `npm run seed:pkg` — bank final ke PKG 2026 (masih draft).
4. `npm run seed:pkg-penugasan-2026` — rapor, modul, lampiran, dan semua penilai (`-- --cek` untuk melihat dulu).
5. Tempel `drizzle/0135_pkg_narasi_rapor_PASTE_TO_SUPABASE.sql` — narasi rapor dari kompilasi komentar.
6. Opsional: `npm run seed:pkg-2025 -- --ulang` — bangun ulang periode uji coba dengan model final.

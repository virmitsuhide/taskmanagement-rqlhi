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
   (Disiplin 12, Tahsin 4 & Tahfidz 4 = 90% input Kepala RQ + 10% self; Spiritual 8 = mutaba'ah self).
   Kepala RQ mengisi butir pertanyaan lewat formulir (bobot 60) **dan** data di halaman Input; data itulah
   yang dipakai sebagai komponen bersama karena atasan & peer tidak memegang data disiplin/tahsin/tahfidz.
2. Sub-blok yang tak boleh diisi seorang penilai dikeluarkan lalu sisanya diskalakan (mis. beban kerja guru hanya Kepala RQ).
3. Nilai rapor = Σ(bobot × nilai penilai) ÷ Σ bobot penilai yang sudah mengisi, per komponen. Bobot per rapor ada di tab 1 Excel,
   disesuaikan dengan `penilaian.xlsx` (lihat di bawah).
4. Humas & Koord. Ekstra: dua rapor (jabatan + Guru Qur'an), tiap komponen ÷ 2.
5. Guru Qur'an: Kualitas Mengajar = rata-rata modul (Qur'an reguler, Guru Ekstra **atau** Dukungan Ekstra, gukar).
6. Mengajar ekstra pengurus (Fariz, Luluk, Maulana, Nisa) = **lampiran** 0–12, tidak masuk nilai.

Satu penilai menjawab satu butir **sekali** per pegawai; jawabannya dipakai di setiap rapor yang ia nilai.

## Form dasar peer & atasan (13 Des 2026)

Tab Excel **"form dasar peer & koor"** → `form_dasar` di bank & `pkg_periode.konfigurasi` (migrasi 0136).

- **Peer selalu memakai form dasar**: satu angka per komponen dalam rentangnya — KQ 0–36, Perilaku 0–24,
  Inisiatif/Kerjasama/Tanggung jawab 0–4 — dipandu uraian tingkat A–E (A = penuh, B = ¾, C = ½, D = ¼, E = 0).
  Angka boleh di antara dua tingkat (mis. 30, 3,5; maks. dua desimal). Peer tidak menjawab pertanyaan rinci per butir.
- **Atasan internal boleh memilih** form dasar atau pertanyaan rinci di layar pembuka formulir
  (`pkg_penugasan.bentuk`; bawaan rinci). KQ versi atasan memakai rumusan SOP (125% / 100% / ±75% / ±50% / ±25% target);
  versi peer memakai uraian "yang saya lihat/rasakan".
- Kepala RQ, self, dan penilai eksternal tetap pertanyaan rinci. Disiplin, spiritual, tahsin, tahfidz tidak diisi peer/atasan.
- Modul **lampiran** (mis. GE Nisa yang dinilai Kumik) tetap rinci walau atasannya memilih form dasar — tidak ada padanannya
  di form dasar, dan tidak masuk nilai.
- Hitungan: isian form dasar = nilai komponen orang itu. Dalam satu slot penilai, form dasar & rinci dirata-rata
  **per orang**: (Σ angka dasar + komponen rinci × n orang rinci) ÷ (n dasar + n rinci). Beberapa peer dirata-rata
  dulu, lalu masuk rumus bobot per komponen seperti biasa. Hanya bentuk yang dipilih saat dikirim yang dihitung.
- Isian disimpan di `pkg_jawaban_dasar` (penugasan × komponen, `numeric(5,2)`), di lingkup rapor pertama penilai
  (atau lingkup modul sudut pandang bagi Koord. Ekstra/SDM).

## Penyesuaian penilaian.xlsx (13 Des 2026)

Contoh penilaian Kepala RQ: tiap komponen = (self×1 + atasan×2 + Kepala RQ×6 + peer×1) ÷ 10.

| Komponen | Penilai |
|---|---|
| KQ, Perilaku, Inisiatif, Kerjasama, Tanggung jawab | Kepala RQ 60 · atasan/eksternal 20 · peer 10 · self 10 (tab 1) |
| Disiplin, Tahsin, Tahfidz | 90% input Kepala RQ + 10% self — **DS01–DS03 kini juga ditanyakan ke self** |
| Spiritual | self 100 |
| Penyesuaian | Kepala RQ |

**Guru Qur'an — atasan per sudut pandang** (`ko_pov` di rapor GR, `lib/pkg/hitung.ts` slot `KO:<lingkup>`):

| Lingkup penugasan KO | Penilai | Bobot | Modul Kualitas Mengajar yang ia nilai |
|---|---|---|---|
| GR | koordinator unit (Sella: Koord. SMP; Nisa sebagai guru: Koord. SD — Kumik hanya atasannya sebagai Koord. Ekstra) | 10 | Qur'an reguler (GQ) |
| GE / GN | Koord. Ekstra | 5 | Guru Ekstra / Dukungan Ekstra RQ |
| GK | SDM | 5 | Mentor Qur'an gukar |

Tiap atasan juga menjawab butir umum (karya, yayasan, perilaku, inisiatif, kerjasama, tanggung jawab, RF01A–C)
dari amanah yang ia amati; formulirnya diberi judul sudut pandang. Semua guru Qur'an PKG 2026 pengampu gukar,
jadi modul GK berlaku bagi keenamnya (Kualitas Mengajar = Qur'an + ekstra/dukungan + gukar ÷ 3).
Peer Humas = Koord. SD, Koord. SMP, Koord. Ekstra; peer Sella & Nisa sebagai guru = 5 guru Qur'an lainnya.
Inisiatif dinilai seperti kerjasama & tanggung jawab: bobot penilainya mengikuti rapor jabatan (dikonfirmasi Kepala RQ).
Excel ini sudah memuat semua penyesuaian (tab 1 bagian 6 "Bobot penilai per komponen" + catatan di tab pertanyaan).

Perubahan ini ditulis langsung ke DB PKG 2026 (sudah berstatus *isi*); skrip seed sudah disesuaikan untuk periode berikutnya.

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
| Nisa (Koord. Ekstra) | Koord. Ekstra + Guru Qur'an | Qur'an reguler + gukar | Guru Ekstra (dinilai Kumik) |
| Sella (Humas) | Humas + Guru Qur'an | Qur'an reguler + **Dukungan Ekstra** + gukar | — |
| Hendra | Guru Qur'an | Qur'an reguler + **Dukungan Ekstra** + gukar | — |
| Rima, Akhid, Herlina | Guru Qur'an | Qur'an reguler + Guru Ekstra + gukar | — |

Guru Qur'an non-ekstra (keputusan Kepala RQ 12 Des 2026): Erna, Dewi Maghfiroh, Sella, Hendra.
Erna & Dewi dinilai dengan rapor jabatannya saja, jadi blok Dukungan Ekstra hanya muncul bagi Sella & Hendra.

## Urutan menerapkan

1. Tempel `drizzle/0134_pkg_final_PASTE_TO_SUPABASE.sql` di Supabase SQL Editor.
2. `npm run seed:bph-pkg` — menambah akun `kepsek_sd` & `kepsek_smp` (password `bismillah`).
3. `npm run seed:pkg` — bank final ke PKG 2026 (masih draft).
4. `npm run seed:pkg-penugasan-2026` — rapor, modul, lampiran, dan semua penilai (`-- --cek` untuk melihat dulu).
5. Tempel `drizzle/0135_pkg_narasi_rapor_PASTE_TO_SUPABASE.sql` — narasi rapor dari kompilasi komentar.
6. Tempel `drizzle/0136_pkg_form_dasar_PASTE_TO_SUPABASE.sql` — form dasar peer & atasan (PKG 2026: sudah diterapkan 13 Des 2026,
   termasuk `konfigurasi.form_dasar`).
7. Opsional: `npm run seed:pkg-2025 -- --ulang` — bangun ulang periode uji coba dengan model final.

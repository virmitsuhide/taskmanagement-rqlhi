# PKG 2026 — bank soal v2 (internal + eksternal)

Versi ini menggantikan bank v1 (`../bank-item-pkg-2026.json`). Dasarnya adalah BOBOT_PKG
Kepala RQ (22 Nov 2026). Isinya sama persis dengan sheet `db_*` di `Bank_Soal_PKG_RQ_2026_v2.xlsx`.

- `bank-item-pkg-2026-v2.json` — sumber seed: 4 profil, 9 peran, 14 kelompok, 137 butir.
  Semua butir berrubrik A–E.
- `Bank_Soal_PKG_RQ_2026_v2.xlsx` — versi baca dengan rincian berikut:
  - instrumen internal dan eksternal
  - peta formulir per penilai
  - simulasi untuk keempat profil
  - keputusan yang menunggu konfirmasi

## Model baru

| Konsep | v1 | v2 |
|---|---|---|
| Subjek | struktural / guru saja | **profil**: `MNJ` (SDM, Kumik, Bendahara), `KOR` (Koord. Unit, Koord. Ekstra), `HMS` (Humas), `GRU` (guru reguler/ekstra/mentoring) |
| Tipe penilai | K, KO, P, S | K, KO, **E** (eksternal: BPH terkait / Kepala Sekolah), P, S |
| Bobot penilai | satu global 60/20/10/10 | **per profil** (`profil[].bobot`), relatif, dinormalisasi per butir |
| Poin kelompok | `poin_struktural` / `poin_guru` | `poin_efektif[profil]` |
| Instrumen | satu | `internal` + `eksternal` (9 soal per jabatan) |
| Filter butir | `peran` | `profil` **dan** `peran` |

## Perhitungan

1. **Skor butir** = Σ(bobot tipe × skor tipe) ÷ Σ(bobot tipe yang berhak dan sudah mengisi).
   - Bobotnya diambil dari profil peserta.
   - P dan E masing-masing = rata-rata semua orangnya.
   - KO hanya dihitung pada kelompok yang ada di `profil.ko_menilai_kelompok` (`*` = semua).
2. **Skor kelompok** = rata-rata berbobot skor butir (0–4).
   - `KQ_JABATAN`: rata-rata sama rata antarjabatan yang dipegang.
   - `KQ_MENGAJAR`: rata-rata sama rata antarmodul GQ/GE/GK yang diampu (Qur'an + gukar ÷ 2, ketiganya ÷ 3).
3. **Poin** = skor ÷ 4 × `poin_efektif[profil]`. Untuk MNJ/KOR/HMS, kelompok `KQ_*` internal sudah dikali 0,8 dan `KQ_EKSTERNAL` = 7,2. Artinya komponen 36 = 80% internal + 20% eksternal. Untuk GRU tidak ada eksternal.
4. **Nilai akhir** = MIN(100, MAX(0, Σ poin + penyesuaian)) → dibulatkan → predikat SOP.

Sheet `Simulasi` (profil dipilih di B4) bisa dijadikan kasus uji untuk `scripts/uji-pkg.ts`.

## Perubahan yang dibutuhkan di kode (`lib/pkg`)

1. `TipePenilai` + `'E'`. Skor E dirata-rata seperti P (`SkorTipe.E: number[]`).
2. `pkg_peserta.profil` (MNJ/KOR/HMS/GRU), ditetapkan Kepala RQ. `bobot` diambil dari profil, bukan dari `konfigurasi.bobot_penilai`.
3. `pkg_item.profil text[]`. `itemBerlaku()` menyaring berdasarkan profil peserta, peran, dan varian gender.
4. `pkg_kelompok.poin jsonb` per profil, menggantikan `poin_struktural`/`poin_guru`. `hitungNilaiAkhir` membaca `poin[profil]`.
5. `metode = 'eksternal'`: hanya tampil di formulir penugasan bertipe E. Akun eksternal:
   - BPH sudah ada (`bph_sdm`, `bph_keu`, `bph_kur`, `bph_humas` — migrasi 0131/0132).
   - Kepala Sekolah SD/SMP **belum ada**: perlu role baru berfitur tunggal dengan pola yang sama.
6. Butir **tidak berlaku** (TF02 bagi yang sudah 30 juz, SM03 bila tidak ada banding): Kepala RQ bisa menandai N/A. Butir N/A dikeluarkan dari penyebut tanpa membuat hasil `lengkap: false`.
7. **Mutaba'ah tersembunyi**: butir `SPIRITUAL` hanya tampil di formulir S. Di rapor yang dilihat penilai lain hanya muncul poinnya, tanpa rincian butir.
8. Seed: periode masih `draft`, jadi bank v1 bisa diganti. Ubah `scripts/seed-pkg.ts` agar membaca berkas v2 (atau beri argumen versi).

## Sumber data otomatis (usulan nilai untuk Kepala RQ)

| Butir | Sumber |
|---|---|
| DS01 | Σ `kpi_monthly.late_minutes` Jan–Des + alpha dari SDM |
| DS03 | `kpi_monthly.seragam_daily` / `seragam_total` |
| TH01 | `teachers.quran_competencies`, `ijazah_sanad` |
| TH02 | `setoran_guru` jenis `tuhfatul` (bait_ke terakhir) / `kpi_monthly.tuhfatul_bait` |
| TF01, TF02 | `setoran_guru.juz_selesai` (akhir tahun; selisih Jan→Des) |
| GQ03 | Σ `kpi_monthly.db_late_days` |
| GQ04, GQ05 | `kpi_monthly.halaqoh_hadir/akhiri`, `lapor_ortu_daily` |
| GK01–GK03 | `gukar_monthly` |
| HM01 | `content_requests` (requested_date vs finished_at) |
| KK03 | `laporan_kurikulum` |
| SM02, SM03 | `kpi_monthly.status/terbit_at`, `kpi_banding` |
| TJ02, KR01 | `tasks` (due_date, status, weight) |

Nilai otomatis selalu tampil sebagai **usulan** yang dikonfirmasi, bukan nilai final.

## Menunggu keputusan Kepala RQ

Lihat sheet Panduan → "Keputusan yang perlu dikonfirmasi":

1. Bobot di BOBOT_PKG berjumlah 110 per profil.
2. Tafsiran "manajemen di atasnya" bagi Koordinator.
3. Training & Pelatihan dan QULS tidak tercantum.
4. Pegawai berprofil ganda.
5. Ambang data.
6. BD04 dan SM01 tumpang tindih.

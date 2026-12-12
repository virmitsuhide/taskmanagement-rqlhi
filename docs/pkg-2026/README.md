# PKG 2026 — spesifikasi data untuk fitur

Fitur tahunan **PKG 2026** (Penilaian Kinerja Guru kontrak yayasan RQ, selain kepala unit).
Periode penilaian 1 Januari – 31 Desember 2026. Dasar: SOP Penilaian Pegawai YPPI Rev. 3_X/2025.

Sumber kebenaran isi: `bank-item-pkg-2026.json` (sama persis dengan sheet `db_*` di
`Bank_Item_PKG_RQ_2026.xlsx`). Jangan menyalin teks item ke kode; seed dari JSON ini.

## Isi JSON

| Kunci | Isi |
|---|---|
| `kelompok` (15) | Unit perhitungan poin. `poin_struktural` dipakai bila pegawai punya ≥1 jabatan, `poin_guru` bila hanya mengajar. Keduanya berjumlah 100. |
| `peran` (10) | `mengajar` (GQ, GE) dan `jabatan` (KU, KE, KK, QL, TP, SM, BD, HM), dengan `user_role_terkait` ke enum `user_role`. |
| `item` (107) | Kode stabil, `kelompok`, `peran` (null = berlaku untuk semua), `bobot` di dalam kelompok+peran, `metode`, `penilai`, `varian_gender`, `sumber_data`, `rubrik` A–E (skor 4–0). |
| `bobot_penilai` | K 0,6 • KO 0,2 • P 0,1 • S 0,1 |
| `penyesuaian`, `predikat`, `refleksi`, `teks`, `rumus` | Sesuai namanya. |

`metode`:
- `dinilai` — diisi self, peer, KO, dan Kepala RQ sesuai `penilai`.
- `input_kepala` — diinput Kepala RQ (beban kerja, disiplin, tahsin, tahfidz).
- `self` — mutaba'ah yaumiyah, diisi sekali. `MY01` (varian L) atau `MY01b` (varian P) dipilih dari `sapaan` (`ust`/`usth`).

## Perhitungan

1. Skor item dinilai = Σ(bobot penilai × skor tipe) ÷ Σ(bobot tipe yang berhak **dan** sudah mengisi). Skor tipe P = rata-rata semua peer.
2. Skor kelompok = Σ(bobot item × skor item) ÷ Σ bobot item (skala 0–4).
3. Multi-peran: `KQ_MENGAJAR` digabung dengan porsi mengajar (GQ/GE); `KQ_YAYASAN` dan `KQ_JABATAN` digabung dengan porsi jabatan. Porsi ditetapkan Kepala RQ, masing-masing total 100%.
4. Poin kelompok = skor kelompok ÷ 4 × poin (struktural atau guru).
5. Nilai akhir = MIN(100, MAX(0, Σ poin + Σ penyesuaian)) → dibulatkan → predikat.

Sheet `Simulasi` di workbook adalah contoh hitung yang bisa dijadikan kasus uji.

## Sumber data yang sudah ada di sistem

| Item | Kandidat sumber |
|---|---|
| DS01 keterlambatan | `kpi_monthly.late_minutes` (jumlahkan Jan–Des) + alpha dari SDM |
| DS03 seragam | `kpi_monthly.seragam_daily` |
| TH01 bacaan guru | `kpi_monthly.bacaan_score` bila guru punya KPI bulanan; selain itu input tashih |
| TH02 mikro-kredensial | `teachers.quran_competencies`, `ijazah_sanad` (diverifikasi Kepala RQ) |
| TF01, TF02 hafalan guru | `setoran_guru` |
| Subjek penilaian | `teachers.employment_type = 'kontrak_yayasan'` (dan `employees` bila ada), kursi pengurus lewat `linked_user_id` → `users.role` |

Nilai dari sumber otomatis tetap tampil sebagai **usulan** yang dikonfirmasi Kepala RQ, bukan langsung final.

## Usulan tabel (prefiks `pkg_`)

- `pkg_periode` — tahun, tanggal buka/tutup per tahap, status (`draft` → `isi` → `kalibrasi` → `final`). Fitur hanya tampil bila ada periode berstatus `isi`/`kalibrasi`.
- `pkg_kelompok`, `pkg_peran`, `pkg_item`, `pkg_rubrik` — diseed dari JSON, terikat ke periode (bank item 2027 bisa berbeda tanpa merusak 2026).
- `pkg_peserta` — periode, pegawai, porsi mengajar & jabatan (JSON), status struktural.
- `pkg_penugasan` — periode, dinilai, penilai, tipe (K/KO/P/S), lingkup (`inti` atau kode peran). UNIQUE(periode, dinilai, penilai, tipe, lingkup) agar tidak ada respons ganda.
- `pkg_jawaban` — penugasan, item, skor, alasan/bukti (wajib untuk A dan D/E).
- `pkg_input_kepala` — periode, pegawai, item, nilai mentah, skor, sumber.
- `pkg_penyesuaian`, `pkg_refleksi_jawaban`, `pkg_hasil` (terkunci setelah final), `pkg_persetujuan` (TTD & keberatan, SOP poin 8–12).

Perubahan skema mengikuti `docs/DATABASE.md` (migrasi manual + `db:snapshot`).

## Hak akses ringkas

- Pegawai: self, mutaba'ah, peer yang ditugaskan; melihat hasil sendiri setelah final (peer agregat, tanpa nama, minimal 3 peer).
- KO: penilaian pegawai yang ditugaskan kepadanya.
- Kepala RQ (`kepala_rq`): semua penilaian, input data, matriks penugasan, kalibrasi, finalisasi.

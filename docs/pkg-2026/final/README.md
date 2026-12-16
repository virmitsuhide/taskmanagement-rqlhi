# PKG 2026 — bank soal final

Sumber: `BOBOT_PKG_final.xlsx` dari Kepala RQ (Desember 2026). Menggantikan v3.

- Teks soal, rubrik A–E, dan penilai per butir **selalu** diambil dari Excel ini:
  `npm run pkg:bank-dari-excel` → `docs/pkg-2026/bank-item-pkg-2026.json` (sumber `npm run seed:pkg`).
- 152 butir. Dari notulen rapat (14 Des 2026) ditambah **GQ07** (mendidik tanpa kekerasan & keselamatan siswa) dan **GQ08**
  (kesiapan siswa sebelum didaftarkan ujian — proses menyimak/jadwal/adab, bukan persentase lulus agar tidak tumpang-tindih
  dengan GQ02). Blok Qur'an reguler kini 8 × 1,5 = 12; total tetap 100. Satu butir GQ bernilai E menurunkan KQ 0,5
  (guru 3 modul) atau 0,75 (guru 2 modul).
- 14 Des 2026 juga ditambah **KR01G** & **Y01G** (pengganti KR01 & Y01 di rapor Guru Qur'an), **Y05** (kurikulum Qur'an sesuai PHI;
  Yayasan kini 5 × 1,6), **DS04** (khusus guru: mencari pengganti saat izin terencana; tak pernah izin → "tidak berlaku")
  dan **DS05** (tidak keluar sekolah tanpa izin / kembali tepat dari istirahat). Disiplin: non-guru 4 × 3, guru 5 × 2,4.
  Y02 kini menyebut BTHCQ. Baris "1G"/"4G" di Excel = varian khusus Guru Qur'an.
- Sebelumnya 145 butir (TH02B & TF02B Bendahara dibuang 13 Des 2026: tahsin/tahfidz Bendahara cukup level tahsin TH01B dan total hafalan TF01B). Baru dibanding v3: **GN01–GN05 Dukungan terhadap Ekstra RQ** (pengganti blok Guru Ekstra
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
- **Atasan internal dan Kepala RQ boleh memilih** form dasar atau pertanyaan rinci **per komponen** — di awal tiap
  komponen (KQ, Perilaku, Inisiatif, Kerjasama, Tanggung jawab) ada saklar "Form dasar / Pertanyaan rinci"; layar
  pembuka punya pintasan "semua dasar / semua rinci" (`pkg_penugasan.bentuk_komponen`, migrasi 0138; komponen yang
  belum dipilih memakai `bentuk` lama; bawaan rinci). Kepala RQ sejak 15 Des 2026 (beban formulirnya 24–44 butir per orang);
  ia memakai uraian KQ versi atasan, tanpa pilihan "tidak cukup mengamati". Input disiplin/tahsin/tahfidz tetap di halaman Input. KQ versi atasan memakai rumusan SOP (125% / 100% / ±75% / ±50% / ±25% target);
  versi peer memakai uraian "yang saya lihat/rasakan".
- Self dan penilai eksternal tetap pertanyaan rinci. Disiplin, spiritual, tahsin, tahfidz tidak diisi peer/atasan.
- Modul **lampiran** (mis. GE Nisa yang dinilai Kumik) tetap rinci walau atasannya memilih form dasar — tidak ada padanannya
  di form dasar, dan tidak masuk nilai.
- Hitungan: isian form dasar = nilai komponen orang itu. Dalam satu slot penilai, form dasar & rinci dirata-rata
  **per orang**: (Σ angka dasar + komponen rinci × n orang rinci) ÷ (n dasar + n rinci). Beberapa peer dirata-rata
  dulu, lalu masuk rumus bobot per komponen seperti biasa. Hanya bentuk yang dipilih saat dikirim yang dihitung.
- **14 Des 2026:** petunjuk "yang diamati" per komponen (KQ peer per jenis rekan: manajemen / koordinator / guru Qur'an);
  peer boleh memilih **"tidak cukup mengamati"** untuk KQ & Tanggung jawab saja (nilai NULL; dirata-rata dari penilai lain,
  bila semua peer memilihnya bobot peer dibagi ke penilai lain); **komentar wajib** bila nilai ≥ 87,5% atau ≤ 37,5% rentang.
  Komentar form dasar masuk kompilasi Kepala RQ (nilai tinggi → Kelebihan, rendah → Perlu diperbaiki), tidak ke lembar rapor.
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

**Tampil di rapor (16 Des 2026):** nilai peer selalu dihitung, tetapi baru ditampilkan di rapor bila minimal 3 rekan
sudah mengirim — atau **2 bila rekan yang ditugaskan memang hanya 2** (koordinator & manajemen). Satu rekan tidak
pernah ditampilkan. Kode: `ambangPeer()` di `lib/pkg/kesiapan.ts`.
Inisiatif dinilai seperti kerjasama & tanggung jawab: bobot penilainya mengikuti rapor jabatan (dikonfirmasi Kepala RQ).
Excel ini sudah memuat semua penyesuaian (tab 1 bagian 6 "Bobot penilai per komponen" + catatan di tab pertanyaan).

Perubahan ini ditulis langsung ke DB PKG 2026 (sudah berstatus *isi*); skrip seed sudah disesuaikan untuk periode berikutnya.

## Nasihat sebelum mengisi (14 Des 2026)

Layar pembuka setiap formulir menampilkan `konfigurasi.teks.nasihat`: ajakan mengisi dengan JUJUR dan objektif
("menilai dengan objektif adalah salah satu tanda kejujuran", QS. Al-Mā'idah: 8). Tombol **Mulai** baru aktif setelah
penilai mencentang "Bismillah, saya akan mengisi dengan jujur, sungguh-sungguh, dan objektif". Teksnya ada di
`scripts/pkg-bank-dari-excel.ts` (`teks`), dan bisa diubah tanpa mengubah kode tampilan.

Hal penting dari notulen rapat yang belum menjadi butir: [temuan-notulen-2026.md](temuan-notulen-2026.md).

## Panduan data sistem (15 Des 2026)

Butir yang jawabannya bisa dibaca dari data sistem dirangkum per peserta dalam **dokumen Word**
(keputusan Kepala RQ: dibagikan lewat Word, tidak ditampilkan di formulir):

    npm run pkg:panduan-word            # → docs/pkg-2026/final/Panduan-Data-Sistem-PKG-2026.docx

Berkasnya berisi data kinerja per orang: tidak di-commit (`.gitignore`), dan sebaiknya tiap orang hanya menerima
halamannya sendiri (koordinator: halaman guru yang ia nilai). Isinya panduan, bukan nilai. Kode:
`lib/pkg/panduan.ts` (ambang rubrik, murni) + `lib/data/pkg-panduan.ts` (pengambil data) + `scripts/pkg-panduan-word.ts`.

| Butir | Sumber | Usulan tingkat |
|---|---|---|
| GQ02 kualitas bacaan | `ujian_tahsin` yang didaftarkan guru: % siswa lulus | ya (min. 5 siswa) |
| GQ03 ketepatan input | `tahfidz_logs`/`tahsin_logs` reguler: hari setoran yang diinput sesudah hari setornya | ya |
| GE02 input ekstra | log ekstra: jeda input | ya (dengan catatan jadwal forum akhir bulan) |
| KR01G tugas tambahan | penguji tahsin/juz'iyah/tasmi' (`ujian_*`.penguji ↔ `ujian_pengujis`) | ya, sebagai batas bawah |
| TF01, TH02 hafalan & Tuhfatul | setoran guru terakhir (`setoran_guru`) | ya |
| TJ02, KR01 tugas | `tasks` (tenggat vs selesai, bobot) | tidak (pemakaian sistem tugas masih sebagian) |

Data harian sistem baru ada sejak 26 Agustus 2026; setiap baris menyebut periodenya.
**Sengaja tidak dipakai:** isian KPI bulanan (buka-tutup halaqah, lapor ortu, buku pegangan, seragam, pengganti):
per 15 Des 2026 hanya Agustus–September dan hampir semua baris masih draf berisi nilai bawaan yang sama untuk
semua guru (16/16 pertemuan, grid penuh). Kehadiran rapat (KS01) juga tidak, karena nama peserta rapat ditulis bebas.

## Komentar → rapor (13 Des 2026)

**15 Des 2026 — komentar ditahan:** jawaban refleksi penilai (kelebihan, perlu diperbaiki, masukan, refleksi diri)
TIDAK lagi tampil di rapor pegawai, juga tidak masuk foto rapor saat final. Atasan sering hanya satu orang per sudut
pandang sehingga penulisnya mudah ditebak. Kepala RQ membacanya di kompilasi komentar, lalu menuliskannya sendiri
sebagai narasi rapor (capaian & saran, target) — hanya narasi itu yang sampai ke pegawai.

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
7. Tempel `drizzle/0138_pkg_bentuk_per_komponen_PASTE_TO_SUPABASE.sql` — pilihan form dasar/rinci per komponen
   (PKG 2026: sudah diterapkan 15 Des 2026).
7a. Tempel `drizzle/0137_pkg_form_dasar_komentar_PASTE_TO_SUPABASE.sql` — "tidak cukup mengamati" & komentar form dasar
   (PKG 2026: sudah diterapkan 14 Des 2026, beserta 5 butir baru dan `konfigurasi.teks`).
8. Opsional: `npm run seed:pkg-2025 -- --ulang` — bangun ulang periode uji coba dengan model final.

-- ============================================================
-- Ekstra: koordinator bisa mengubah capaian peserta non-LHI
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Butuh 0122 & 0123 lebih dulu.
--
-- Yang berubah (tabel ekstra_peserta_luar):
--   • koreksi_tahsin_at  → kapan koordinator terakhir menetapkan posisi tahsin.
--     Bila terisi, method_id/jilid_id/halaman = posisi hasil koreksi.
--   • tahfidz_surat_id, tahfidz_ayat_dari, tahfidz_ayat_ke, koreksi_tahfidz_at
--     → posisi hafalan hasil koreksi koordinator.
--
-- Koreksi BUKAN setoran: tidak menambah jumlah setoran / laporan. Posisi
-- yang tampil = mana yang lebih baru antara koreksi dan setoran terakhir
-- (menurut tanggal, lalu waktu input). Setoran guru sesudah koreksi
-- melanjutkan dari posisi baru seperti biasa.
--
-- Aplikasi aman dijalankan sebelum file ini: tombol Ubah capaian
-- menampilkan pesan bila kolomnya belum ada.
-- ============================================================

BEGIN;

ALTER TABLE "ekstra_peserta_luar" ADD COLUMN IF NOT EXISTS "koreksi_tahsin_at"  timestamptz;
ALTER TABLE "ekstra_peserta_luar" ADD COLUMN IF NOT EXISTS "tahfidz_surat_id"   smallint
  CHECK ("tahfidz_surat_id" IS NULL OR "tahfidz_surat_id" BETWEEN 1 AND 114);
ALTER TABLE "ekstra_peserta_luar" ADD COLUMN IF NOT EXISTS "tahfidz_ayat_dari"  smallint
  CHECK ("tahfidz_ayat_dari" IS NULL OR "tahfidz_ayat_dari" >= 1);
ALTER TABLE "ekstra_peserta_luar" ADD COLUMN IF NOT EXISTS "tahfidz_ayat_ke"    smallint
  CHECK ("tahfidz_ayat_ke" IS NULL OR "tahfidz_ayat_ke" >= 1);
ALTER TABLE "ekstra_peserta_luar" ADD COLUMN IF NOT EXISTS "koreksi_tahfidz_at" timestamptz;

COMMIT;

-- Verifikasi (opsional):
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'ekstra_peserta_luar' AND column_name LIKE '%koreksi%';  -- 2 baris

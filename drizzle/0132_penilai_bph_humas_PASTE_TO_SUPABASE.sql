-- ============================================================
-- Penilai PKG dari BPH Humas
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang).
--
-- Yang berubah:
--   • enum user_role : + bph_humas
--
-- Melengkapi 0131 (bph_sdm, bph_keu, bph_kur): KO lingkup Humas RQ di PKG
-- dinilai pejabat BPH Humas. Akun ber-fitur tunggal, sama seperti tiga lainnya.
--
-- ⚠️ Nilai enum tidak bisa dihapus di Postgres.
-- ⚠️ Akunnya dibuat setelah SQL ini jalan:   npm run seed:bph-pkg
--    (aman diulang; akun yang sudah ada tidak ditimpa)
-- ============================================================

ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'bph_humas';

-- Verifikasi (opsional):
-- SELECT unnest(enum_range(NULL::user_role));     -- 21 baris

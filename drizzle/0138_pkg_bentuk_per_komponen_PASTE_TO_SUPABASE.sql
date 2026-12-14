-- ============================================================
-- PKG — bentuk formulir per komponen (15 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--
-- Atasan internal & Kepala RQ kini memilih form dasar atau pertanyaan rinci
-- PER KOMPONEN (Kualitas & kuantitas, Perilaku, Inisiatif, Kerjasama,
-- Tanggung jawab), di awal tiap komponen — bukan sekali untuk seluruh formulir.
--
--   pkg_penugasan.bentuk_komponen  {"KQ":"rinci","PERILAKU":"dasar",…}
--                                  komponen yang tak tercantum memakai
--                                  pkg_penugasan.bentuk (bawaan lama).
-- ============================================================

ALTER TABLE "pkg_penugasan" ADD COLUMN IF NOT EXISTS "bentuk_komponen" jsonb;

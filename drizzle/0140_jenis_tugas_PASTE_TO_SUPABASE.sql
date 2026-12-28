-- ============================================================
-- Tugas: jenis pekerjaan — task, assignment, project (28 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--    Sebaiknya dijalankan SEBELUM kodenya ter-deploy.
--
--   task        pekerjaan kecil sekali jadi, langkahnya sedikit
--   assignment  penugasan dengan hasil yang diserahkan lalu diperiksa
--   project     pekerjaan besar berlangkah banyak, ada awal dan akhirnya
--   NULL        belum dipilih (semua tugas lama). Sengaja tidak ditebak.
--
-- Pekerjaan rutin tidak termasuk: ia punya modulnya sendiri.
-- ============================================================

ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "jenis" text;

ALTER TABLE "tasks" DROP CONSTRAINT IF EXISTS "tasks_jenis_check";
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_jenis_check"
  CHECK ("jenis" IN ('task', 'assignment', 'project'));

-- Supaya API langsung mengenali kolom baru.
NOTIFY pgrst, 'reload schema';

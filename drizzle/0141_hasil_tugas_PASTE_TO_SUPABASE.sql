-- ============================================================
-- Tugas: hasil kerja dan tautan bukti saat diserahkan (28 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--    Sebaiknya dijalankan SEBELUM kodenya ter-deploy.
--
--   hasil         apa yang sudah dikerjakan, ditulis pelaksana
--   hasil_tautan  tautan bukti (Drive, foto, dokumen); hanya http/https,
--                 disaring di lib/tasks/hasil.ts
--
-- Isi lama tidak hilang bila tugas dikembalikan lalu diserahkan ulang:
-- setiap penyerahan menyalin hasilnya ke task_history.notes.
-- ============================================================

ALTER TABLE "tasks"
  ADD COLUMN IF NOT EXISTS "hasil"        text,
  ADD COLUMN IF NOT EXISTS "hasil_tautan" text[];

-- Supaya API langsung mengenali kolom baru.
NOTIFY pgrst, 'reload schema';

-- ============================================================
-- Rapat: poin rapat berisi butir-butir (27 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--    Sebaiknya dijalankan SEBELUM kodenya ter-deploy.
--
-- Satu baris agenda_items kini berarti satu BUTIR dengan sifatnya sendiri
-- (kolom tag). Judul pembahasannya, mis. "Wisuda Akbar", ada di kolom poin;
-- butir berurutan dengan judul yang sama tampil sebagai satu poin rapat.
--
--   poin        judul poin rapat; NULL = notulen lama tanpa judul
--   pic         penanggung jawab, teks bebas: boleh orang di luar sistem
--   tenggat     batas waktu tindak lanjut
--   catatan_tl  catatan hasil tindak lanjut
--   tag 'tugas' tugas untuk orang tertentu
--
-- Tidak ada tabel baru: status approval, tautan tugas (tasks.source_agenda_id),
-- dan arsip papan sudah menempel di agenda_items, jadi otomatis berlaku per butir.
--
-- ALTER TYPE ... ADD VALUE sengaja tanpa BEGIN/COMMIT (lihat 0111).
-- ============================================================

ALTER TYPE public.agenda_tag ADD VALUE IF NOT EXISTS 'tugas';

ALTER TABLE "agenda_items"
  ADD COLUMN IF NOT EXISTS "poin"       text,
  ADD COLUMN IF NOT EXISTS "pic"        text,
  ADD COLUMN IF NOT EXISTS "tenggat"    date,
  ADD COLUMN IF NOT EXISTS "catatan_tl" text;

-- Supaya API langsung mengenali kolom baru.
NOTIFY pgrst, 'reload schema';

-- ============================================================
-- PKG — form dasar peer & atasan (BOBOT_PKG_final.xlsx, 13 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--
-- Tab "form dasar peer & koor": peer TIDAK lagi menjawab pertanyaan rinci
-- per butir, melainkan SATU ANGKA per komponen dalam rentangnya
-- (KQ 0–36, Perilaku 0–24, Inisiatif/Kerjasama/Tanggung jawab 0–4), dipandu
-- uraian tingkat A–E. Angka boleh di antara dua tingkat (mis. 30, 3,5).
-- Atasan internal BOLEH MEMILIH form dasar atau pertanyaan rinci.
--
--   pkg_jawaban_dasar   isian form dasar per penugasan × komponen
--   pkg_penugasan.bentuk pilihan bentuk formulir: 'rinci' | 'dasar';
--                        NULL = bawaan tipe (peer → dasar, selain itu rinci)
--
-- Uraian tingkat A–E disimpan di pkg_periode.konfigurasi.form_dasar
-- (npm run seed:pkg, dari tab Excel).
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS "pkg_jawaban_dasar" (
  "id"            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "penugasan_id"  uuid NOT NULL REFERENCES "pkg_penugasan"("id") ON DELETE CASCADE,
  "komponen"      text NOT NULL,
  -- Rentang per komponen (36/24/4) ditegakkan di aksi simpan; di sini batas umum.
  "nilai"         numeric(5,2) NOT NULL CHECK ("nilai" >= 0 AND "nilai" <= 100),
  "updated_at"    timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("penugasan_id", "komponen")
);
ALTER TABLE "pkg_jawaban_dasar" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "pkg_penugasan" ADD COLUMN IF NOT EXISTS "bentuk" text;
ALTER TABLE "pkg_penugasan" DROP CONSTRAINT IF EXISTS "pkg_penugasan_bentuk_check";
ALTER TABLE "pkg_penugasan" ADD CONSTRAINT "pkg_penugasan_bentuk_check"
  CHECK ("bentuk" IS NULL OR "bentuk" IN ('rinci','dasar'));

COMMIT;

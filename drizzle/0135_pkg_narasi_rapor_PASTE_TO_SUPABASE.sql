-- ============================================================
-- PKG — narasi rapor hasil kompilasi komentar (Kepala RQ)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Menyusul 0134.
--
-- ── ISI ─────────────────────────────────────────────────────
--
--   • pkg_peserta.narasi_rapor — dua isian rapor yang ditulis Kepala RQ dari
--     kompilasi komentar Kepala RQ, atasan, rekan, dan eksternal:
--       {"capaian": "Serangkaian target yang telah diraih … dan saran",
--        "target":  "Target yang akan dicapai pada penilaian yang akan datang"}
--     Tersimpan sebagai draf selama periode belum final; ikut dibekukan ke
--     pkg_hasil.rapor saat final.
-- ============================================================

BEGIN;

ALTER TABLE "pkg_peserta" ADD COLUMN IF NOT EXISTS "narasi_rapor" jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMIT;

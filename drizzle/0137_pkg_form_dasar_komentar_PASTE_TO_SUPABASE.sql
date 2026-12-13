-- ============================================================
-- PKG — form dasar: "tidak cukup mengamati" & komentar (14 Des 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Aditif: tidak mengubah data lama.
--
-- Tab "form dasar peer & koor" (BOBOT_PKG_final.xlsx, 14 Des 2026):
--   • Peer boleh memilih "tidak cukup mengamati" untuk Kualitas & kuantitas
--     dan Tanggung jawab → nilai NULL; komponen itu dirata-rata dari peer yang
--     mengisi (bila semua peer memilihnya, bobot peer dibagi ke penilai lain).
--   • Komentar/contoh kejadian wajib bila nilai setara A (≥ 87,5% rentang)
--     atau D/E (≤ 37,5% rentang) — ditegakkan di aksi simpan.
--
--   pkg_jawaban_dasar.nilai     boleh NULL = tidak cukup mengamati
--   pkg_jawaban_dasar.komentar  komentar / contoh kejadian
-- ============================================================

BEGIN;

ALTER TABLE "pkg_jawaban_dasar" ALTER COLUMN "nilai" DROP NOT NULL;
ALTER TABLE "pkg_jawaban_dasar" ADD COLUMN IF NOT EXISTS "komentar" text NOT NULL DEFAULT '';

COMMIT;

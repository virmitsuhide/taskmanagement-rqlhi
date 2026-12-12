-- ============================================================
-- PKG — kalibrasi, hasil terkunci, persetujuan (tahap 4)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang). Menyusul 0129.
--
-- ── ISI ─────────────────────────────────────────────────────
--
--   • pkg_peserta.catatan_kalibrasi — catatan Kepala RQ saat meninjau nilai
--     (mis. "KO terlalu longgar, nilai K dipakai"). Hanya terlihat Kepala RQ.
--   • pkg_hasil — foto (snapshot) rapor tiap peserta, ditulis SAAT periode
--     difinalkan. Setelah itu rapor dibaca dari sini, bukan dihitung ulang:
--     mengubah bank soal, bobot, atau menghapus akun tak boleh menggeser
--     angka yang sudah dibagikan.
--   • pkg_persetujuan — alur sesudah final (SOP poin 8–12): rapor dibagikan,
--     pegawai menandatangani, dan bila keberatan, mengajukannya sekali lalu
--     ditanggapi Kepala RQ.
-- ============================================================

BEGIN;

ALTER TABLE "pkg_peserta" ADD COLUMN IF NOT EXISTS "catatan_kalibrasi" text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "pkg_hasil" (
  "id"          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"  uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "peserta_id"  uuid NOT NULL REFERENCES "pkg_peserta"("id") ON DELETE CASCADE,
  "nilai_akhir" smallint NOT NULL CHECK ("nilai_akhir" BETWEEN 0 AND 100),
  "predikat"    text NOT NULL DEFAULT '',
  -- false = ada kelompok yang belum bisa dihitung saat dikunci.
  "lengkap"     boolean NOT NULL DEFAULT true,
  -- Seluruh isi rapor (lib/pkg/rapor.ts → RaporPkg).
  "rapor"       jsonb NOT NULL,
  "dikunci_at"  timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("peserta_id")
);
CREATE INDEX IF NOT EXISTS "pkg_hasil_periode_idx" ON "pkg_hasil" ("periode_id");

CREATE TABLE IF NOT EXISTS "pkg_persetujuan" (
  "id"             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"     uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "peserta_id"     uuid NOT NULL REFERENCES "pkg_peserta"("id") ON DELETE CASCADE,
  -- Rapor baru terlihat pegawai setelah dibagikan.
  "dibagikan_at"   timestamptz,
  "ttd_at"         timestamptz,
  -- Nama penanda tangan saat itu (akun bisa berganti nama kemudian).
  "ttd_oleh"       text,
  "keberatan"      text,
  "keberatan_at"   timestamptz,
  "tanggapan"      text,
  "tanggapan_at"   timestamptz,
  "updated_at"     timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("peserta_id")
);

ALTER TABLE "pkg_hasil"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_persetujuan"  ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Verifikasi (opsional):
-- SELECT table_name FROM information_schema.tables WHERE table_name IN ('pkg_hasil','pkg_persetujuan');

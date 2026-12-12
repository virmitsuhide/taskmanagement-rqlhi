-- ============================================================
-- PKG — model final (BOBOT_PKG_final.xlsx, Desember 2026)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang).
--    Setelahnya, berurutan:
--      npm run seed:bph-pkg             (+ akun kepsek_sd & kepsek_smp, password bismillah)
--      npm run seed:pkg                 (bank soal final → PKG 2026, hanya saat draft)
--      npm run seed:pkg-penugasan-2026  (rapor, modul, & penilai 11 peserta)
--
-- ── YANG BERUBAH ────────────────────────────────────────────
--
-- Model lama menggabung penilai PER BUTIR. Model final:
--   • tiap tipe penilai menghasilkan nilai 0–100 sendiri
--     (72 dari isiannya + 28 komponen bersama),
--   • nilai rapor = Σ(bobot × nilai penilai) ÷ Σ bobot, bobot per RAPOR
--     (SDM, Kumik, Bendahara, Koord. Unit, Koord. Ekstra, Humas, Guru Qur'an),
--   • Koord. Ekstra & Humas punya dua rapor (jabatan + Guru Qur'an) ÷ 2.
--
--   pkg_penugasan.tipe   + 'E'  (penilai eksternal: BPH / Kepala Sekolah)
--   pkg_item/kelompok.metode + 'eksternal', 'input_kepala_self'
--                         (tahsin & tahfidz = 90% Kepala RQ + 10% self)
--   pkg_item.rapor        rapor tempat butir berlaku (kosong = semua)
--   pkg_kelompok.komponen komponen SOP pemilik sub-blok (KQ, PERILAKU, …)
--   pkg_peserta.rapor     rapor yang dipakai, mis. {HM,GR} untuk Humas
--   pkg_peserta.lampiran  modul yang dinilai sebagai lampiran saja, mis. {GE}
--                         (mengajar ekstra pengurus — tidak masuk nilai)
--   pkg_input_kepala.skor boleh NULL = "tidak berlaku" (mis. TF02 bagi yang
--                         tidak lagi ziyadah)
--   enum user_role       + kepsek_sd, kepsek_smp (penilai eksternal Koord. Unit)
--
-- pkg_peserta.porsi_mengajar tetap dipakai, kini sebagai DAFTAR MODUL rapor
-- Guru Qur'an: {"GQ":1,"GN":1} — nilainya diabaikan, modul dirata-rata sama.
-- pkg_peserta.jabatan tidak dipakai lagi oleh mesin hitung.
--
-- ⚠️ Nilai enum tidak bisa dihapus di Postgres.
-- ============================================================

ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'kepsek_sd';
ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'kepsek_smp';

BEGIN;

ALTER TABLE "pkg_penugasan" DROP CONSTRAINT IF EXISTS "pkg_penugasan_tipe_check";
ALTER TABLE "pkg_penugasan" ADD CONSTRAINT "pkg_penugasan_tipe_check"
  CHECK ("tipe" IN ('K','KO','E','P','S'));

ALTER TABLE "pkg_item" DROP CONSTRAINT IF EXISTS "pkg_item_metode_check";
ALTER TABLE "pkg_item" ADD CONSTRAINT "pkg_item_metode_check"
  CHECK ("metode" IN ('dinilai','input_kepala','self','eksternal','input_kepala_self'));

ALTER TABLE "pkg_kelompok" DROP CONSTRAINT IF EXISTS "pkg_kelompok_metode_check";
ALTER TABLE "pkg_kelompok" ADD CONSTRAINT "pkg_kelompok_metode_check"
  CHECK ("metode" IN ('dinilai','input_kepala','self','eksternal','input_kepala_self'));

ALTER TABLE "pkg_item"      ADD COLUMN IF NOT EXISTS "rapor"    text[] NOT NULL DEFAULT '{}';
ALTER TABLE "pkg_kelompok"  ADD COLUMN IF NOT EXISTS "komponen" text   NOT NULL DEFAULT '';
ALTER TABLE "pkg_peserta"   ADD COLUMN IF NOT EXISTS "rapor"    text[] NOT NULL DEFAULT '{}';
ALTER TABLE "pkg_peserta"   ADD COLUMN IF NOT EXISTS "lampiran" text[] NOT NULL DEFAULT '{}';

ALTER TABLE "pkg_input_kepala" ALTER COLUMN "skor" DROP NOT NULL;

COMMIT;

-- Verifikasi (opsional):
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name IN ('pkg_item','pkg_kelompok','pkg_peserta') AND column_name IN ('rapor','komponen','lampiran');

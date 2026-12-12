-- ============================================================
-- Penilai PKG dari BPH yayasan — BPH SDM, BPH Keuangan, BPH Kurikulum
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang).
--
-- Yang berubah:
--   • enum user_role : + bph_sdm, bph_keu, bph_kur
--
-- ── KENAPA ──────────────────────────────────────────────────
--
-- Sebagian koordinator penilai (KO) PKG bukan pegawai RQ, melainkan pejabat
-- BPH yayasan (mis. Bendahara dinilai oleh BPH Keuangan; SDM RQ oleh BPH SDM).
-- Mereka butuh akun untuk mengisi penilaian yang DITUGASKAN Kepala RQ, tetapi
-- tidak boleh melihat modul lain. Akun ini ber-fitur tunggal: hanya tugas PKG
-- (/pkg/isi) dan ganti password — dijaga di proxy.ts dan menu.
--
-- ⚠️ Nilai enum tidak bisa dihapus di Postgres. Kalau perlu rollback,
--    harus membuat type baru.
--
-- ⚠️ Akunnya TIDAK dibuat di sini (password harus di-hash bcrypt, dan nilai
--    enum baru tidak boleh dipakai di transaksi yang sama dengan
--    ALTER TYPE-nya). Setelah SQL ini jalan:
--        npm run seed:bph-pkg
-- ============================================================

ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'bph_sdm';
ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'bph_keu';
ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'bph_kur';

-- Verifikasi (opsional):
-- SELECT unnest(enum_range(NULL::user_role));     -- 20 baris

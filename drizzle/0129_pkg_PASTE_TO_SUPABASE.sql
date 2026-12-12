-- ============================================================
-- PKG — Penilaian Kinerja Guru (fitur tahunan, tahap 1)
-- ============================================================
-- 📋 CARA PAKAI: Supabase SQL Editor → paste seluruh file → Run.
--    Idempoten (boleh dijalankan ulang).
--    Setelahnya: npm run seed:pkg   (isi bank item dari docs/pkg-2026/*.json)
--
-- ── LATAR ───────────────────────────────────────────────────
--
-- PKG 2026 menilai guru kontrak/tetap yayasan RQ dan karyawan yayasan setahun
-- sekali (SOP YPPI Rev. 3_X/2025). Tahun depan bernama PKG 2027 dengan bank
-- item yang boleh berbeda — karena itu SEMUA isi bank (kelompok, peran, item,
-- rubrik, bobot) terikat ke satu periode, bukan tabel tunggal.
--
-- ── PEGAWAI = DUA TABEL, BUKAN SATU ─────────────────────────
--
-- Orang yang dinilai/menilai bisa berupa teachers, employees, atau users
-- (koor/pengurus yang tak punya baris guru). Ketiganya punya sesi login
-- sendiri, jadi pegawai ditunjuk dengan pasangan (jenis, id) tanpa FK:
--   jenis ∈ {'teacher','employee','user'}
-- Keutuhannya dijaga aplikasi (lib/pkg/pegawai.ts). linked_user_id dicatat
-- agar jabatan (users.role) terbaca untuk guru yang menjabat.
--
-- ── ALUR STATUS PERIODE ─────────────────────────────────────
--   draft → isi → kalibrasi → final
-- Menu PKG hanya tampil bagi pegawai bila ada periode berstatus isi/kalibrasi.
-- ============================================================

BEGIN;

-- ── Periode ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "pkg_periode" (
  "id"           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tahun"        smallint NOT NULL UNIQUE,
  "nama"         text NOT NULL,
  "versi_bank"   text NOT NULL DEFAULT '',
  "mulai"        date NOT NULL,
  "selesai"      date NOT NULL,
  "status"       text NOT NULL DEFAULT 'draft'
                 CHECK ("status" IN ('draft','isi','kalibrasi','final')),
  -- Jadwal per tahap (informasi untuk pegawai; tidak mengunci otomatis).
  "buka_isi"     date,
  "tutup_isi"    date,
  "tutup_ko"     date,
  "cutoff_data"  date,
  -- Konfigurasi bank yang ikut periode: bobot penilai, skala, predikat,
  -- penyesuaian, refleksi, teks pembuka/penutup, rumus (dokumentasi).
  "konfigurasi"  jsonb NOT NULL DEFAULT '{}'::jsonb,
  "final_at"     timestamptz,
  "created_at"   timestamptz NOT NULL DEFAULT now(),
  "updated_at"   timestamptz NOT NULL DEFAULT now()
);

-- ── Bank: kelompok, peran, item ──────────────────────────────
CREATE TABLE IF NOT EXISTS "pkg_kelompok" (
  "periode_id"        uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "kode"              text NOT NULL,
  "komponen_sop"      text NOT NULL,
  "nama"              text NOT NULL,
  "poin_struktural"   numeric NOT NULL,
  "poin_guru"         numeric NOT NULL,
  "metode"            text NOT NULL CHECK ("metode" IN ('dinilai','input_kepala','self')),
  "gabung_multi_peran" text NOT NULL DEFAULT '-',
  "penilai"           text[] NOT NULL DEFAULT '{}',
  "urutan"            smallint NOT NULL DEFAULT 0,
  PRIMARY KEY ("periode_id", "kode")
);

CREATE TABLE IF NOT EXISTS "pkg_peran" (
  "periode_id"        uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "kode"              text NOT NULL,
  "nama"              text NOT NULL,
  "jenis"             text NOT NULL CHECK ("jenis" IN ('mengajar','jabatan')),
  "pengisi_ko"        text NOT NULL DEFAULT '',
  "user_role_terkait" text[] NOT NULL DEFAULT '{}',
  "urutan"            smallint NOT NULL DEFAULT 0,
  PRIMARY KEY ("periode_id", "kode")
);

CREATE TABLE IF NOT EXISTS "pkg_item" (
  "id"            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"    uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "kode"          text NOT NULL,
  "kelompok"      text NOT NULL,
  -- NULL = berlaku untuk semua pegawai ("lingkup inti"); selain itu kode peran.
  "peran"         text,
  "teks"          text NOT NULL,
  "bukti"         text NOT NULL DEFAULT '',
  "bobot"         numeric NOT NULL DEFAULT 1,
  "metode"        text NOT NULL CHECK ("metode" IN ('dinilai','input_kepala','self')),
  "penilai"       text[] NOT NULL DEFAULT '{}',
  -- 'L' = hanya ikhwan, 'P' = hanya akhwat, NULL = semua (MY01 / MY01b).
  "varian_gender" text CHECK ("varian_gender" IN ('L','P')),
  "sumber_data"   text,
  "catatan"       text,
  -- [{huruf:'A', skor:4, deskriptor:'…'}, …] urut A–E.
  "rubrik"        jsonb NOT NULL DEFAULT '[]'::jsonb,
  "urutan"        smallint NOT NULL DEFAULT 0,
  UNIQUE ("periode_id", "kode"),
  FOREIGN KEY ("periode_id", "kelompok") REFERENCES "pkg_kelompok"("periode_id", "kode") ON DELETE CASCADE,
  FOREIGN KEY ("periode_id", "peran") REFERENCES "pkg_peran"("periode_id", "kode") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "pkg_item_kelompok_idx" ON "pkg_item" ("periode_id", "kelompok");

-- ── Peserta (yang dinilai) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS "pkg_peserta" (
  "id"             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"     uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "pegawai_jenis"  text NOT NULL CHECK ("pegawai_jenis" IN ('teacher','employee','user')),
  "pegawai_id"     uuid NOT NULL,
  -- Akun users yang tertaut (jabatan = users.role). NULL bila tak ada.
  "user_id"        uuid,
  -- Salinan nama & sapaan saat didaftarkan: rapor tahun lalu tak ikut berubah
  -- bila nama di master diganti.
  "nama"           text NOT NULL,
  "sapaan"         text,
  -- Porsi mengajar {"GQ":0.7,"GE":0.3} — total 1 (kosong = tidak mengajar).
  "porsi_mengajar" jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Jabatan [{"peran":"KK","porsi":0.6},{"peran":"KE","porsi":0.4}] — ≤2, total 1.
  "jabatan"        jsonb NOT NULL DEFAULT '[]'::jsonb,
  "status"         text NOT NULL DEFAULT 'aktif' CHECK ("status" IN ('aktif','dikecualikan')),
  "catatan"        text NOT NULL DEFAULT '',
  "created_at"     timestamptz NOT NULL DEFAULT now(),
  "updated_at"     timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("periode_id", "pegawai_jenis", "pegawai_id")
);

-- ── Penugasan penilai ────────────────────────────────────────
-- Penilai DITUGASKAN, bukan memilih sendiri. 1 penilai × 1 dinilai × 1 tipe ×
-- 1 lingkup = 1 respons — UNIQUE di bawah menjamin tak ada jawaban ganda.
-- lingkup: 'inti' (perilaku dll.) atau kode peran (GQ, GE, KU, KK, …).
CREATE TABLE IF NOT EXISTS "pkg_penugasan" (
  "id"            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"    uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "peserta_id"    uuid NOT NULL REFERENCES "pkg_peserta"("id") ON DELETE CASCADE,
  "penilai_jenis" text NOT NULL CHECK ("penilai_jenis" IN ('teacher','employee','user')),
  "penilai_id"    uuid NOT NULL,
  "tipe"          text NOT NULL CHECK ("tipe" IN ('K','KO','P','S')),
  "lingkup"       text NOT NULL,
  "status"        text NOT NULL DEFAULT 'belum' CHECK ("status" IN ('belum','draf','terkirim')),
  "dikirim_at"    timestamptz,
  "created_at"    timestamptz NOT NULL DEFAULT now(),
  "updated_at"    timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("peserta_id", "penilai_jenis", "penilai_id", "tipe", "lingkup")
);
CREATE INDEX IF NOT EXISTS "pkg_penugasan_penilai_idx" ON "pkg_penugasan" ("periode_id", "penilai_jenis", "penilai_id");

-- ── Jawaban penilai ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "pkg_jawaban" (
  "id"            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "penugasan_id"  uuid NOT NULL REFERENCES "pkg_penugasan"("id") ON DELETE CASCADE,
  "item_id"       uuid NOT NULL REFERENCES "pkg_item"("id") ON DELETE CASCADE,
  "skor"          smallint NOT NULL CHECK ("skor" BETWEEN 0 AND 4),
  -- Wajib untuk nilai A (4) dan D/E (1/0): ditegakkan di aksi simpan.
  "alasan"        text NOT NULL DEFAULT '',
  "updated_at"    timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("penugasan_id", "item_id")
);

CREATE TABLE IF NOT EXISTS "pkg_refleksi_jawaban" (
  "id"            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "penugasan_id"  uuid NOT NULL REFERENCES "pkg_penugasan"("id") ON DELETE CASCADE,
  "kode"          text NOT NULL,
  "jawaban"       text NOT NULL DEFAULT '',
  "updated_at"    timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("penugasan_id", "kode")
);

-- ── Input Kepala RQ (beban kerja, disiplin, tahsin, tahfidz) ─
-- "usulan" = angka dari sumber otomatis (mis. menit terlambat dari KPI);
-- baru jadi nilai setelah Kepala RQ memilih skor dan menyimpan.
CREATE TABLE IF NOT EXISTS "pkg_input_kepala" (
  "id"          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"  uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "peserta_id"  uuid NOT NULL REFERENCES "pkg_peserta"("id") ON DELETE CASCADE,
  "item_id"     uuid NOT NULL REFERENCES "pkg_item"("id") ON DELETE CASCADE,
  "skor"        smallint NOT NULL CHECK ("skor" BETWEEN 0 AND 4),
  "nilai_mentah" text NOT NULL DEFAULT '',
  "sumber"      text NOT NULL DEFAULT 'manual' CHECK ("sumber" IN ('manual','usulan')),
  "catatan"     text NOT NULL DEFAULT '',
  "updated_at"  timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("peserta_id", "item_id")
);

-- ── Penyesuaian (teguran, SP, penghargaan) ───────────────────
CREATE TABLE IF NOT EXISTS "pkg_penyesuaian" (
  "id"          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "periode_id"  uuid NOT NULL REFERENCES "pkg_periode"("id") ON DELETE CASCADE,
  "peserta_id"  uuid NOT NULL REFERENCES "pkg_peserta"("id") ON DELETE CASCADE,
  "kode"        text NOT NULL,
  "jumlah"      smallint NOT NULL DEFAULT 1 CHECK ("jumlah" >= 0),
  "catatan"     text NOT NULL DEFAULT '',
  "updated_at"  timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("peserta_id", "kode")
);

ALTER TABLE "pkg_periode"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_kelompok"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_peran"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_item"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_peserta"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_penugasan"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_jawaban"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_refleksi_jawaban"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_input_kepala"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pkg_penyesuaian"       ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Verifikasi (opsional):
-- SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'pkg\_%' ORDER BY 1;

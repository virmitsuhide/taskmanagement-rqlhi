/**
 * Tipe & konstanta fitur PKG (Penilaian Kinerja Guru, tahunan).
 *
 * Isi bank item (kelompok, peran, item, rubrik) TIDAK ditulis di kode: ia
 * diseed dari docs/pkg-2026/bank-item-pkg-2026.json ke tabel pkg_* dan terikat
 * ke periode. Berkas ini hanya memuat bentuk datanya.
 */

/**
 * Tipe penilai: Kepala RQ, atasan internal (Kumik/koordinator), eksternal
 * (BPH/Kepala Sekolah), Peer, Self.
 */
export type TipePenilai = 'K' | 'KO' | 'E' | 'P' | 'S'
export const TIPE_PENILAI: TipePenilai[] = ['K', 'KO', 'E', 'P', 'S']
export const LABEL_TIPE: Record<TipePenilai, string> = {
  K: 'Kepala RQ', KO: 'Atasan internal', E: 'Penilai eksternal', P: 'Rekan (peer)', S: 'Diri sendiri',
}

/** Rapor jabatan & rapor Guru Qur'an (kode = pkg_peserta.rapor). */
export const RAPOR_GURU = 'GR'
/** Modul rapor Guru Qur'an (kunci pkg_peserta.porsi_mengajar & pkg_item.peran). */
export const MODUL_GURU = ['GQ', 'GE', 'GN', 'GK'] as const
export const adalahModul = (kode: string | null | undefined): boolean => !!kode && (MODUL_GURU as readonly string[]).includes(kode)

export type StatusPeriode = 'draft' | 'isi' | 'kalibrasi' | 'final'
export const URUTAN_STATUS: StatusPeriode[] = ['draft', 'isi', 'kalibrasi', 'final']
export const LABEL_STATUS: Record<StatusPeriode, string> = {
  draft: 'Persiapan', isi: 'Pengisian', kalibrasi: 'Kalibrasi', final: 'Final',
}

/**
 * dinilai          = diisi penilai sesuai `penilai`
 * eksternal        = hanya tampil untuk penilai E (instrumen BPH/Kepala Sekolah)
 * input_kepala     = diisi Kepala RQ di halaman Input (disiplin)
 * input_kepala_self= 90% input Kepala RQ + 10% self (tahsin, tahfidz)
 * self             = hanya yang bersangkutan (mutaba'ah)
 */
export type MetodeItem = 'dinilai' | 'eksternal' | 'input_kepala' | 'input_kepala_self' | 'self'
export const diinputKepala = (m: MetodeItem): boolean => m === 'input_kepala' || m === 'input_kepala_self'
export type JenisPegawai = 'teacher' | 'employee' | 'user'
export type StatusPenugasan = 'belum' | 'draf' | 'terkirim'

/** Satu baris pkg_periode. */
export interface PkgPeriode {
  id: string
  tahun: number
  nama: string
  versi_bank: string
  mulai: string
  selesai: string
  status: StatusPeriode
  buka_isi: string | null
  tutup_isi: string | null
  tutup_ko: string | null
  cutoff_data: string | null
  konfigurasi: PkgKonfigurasi
  final_at: string | null
}

export type BobotPenilai = Record<TipePenilai, number>

/**
 * Satu sudut pandang atasan internal di rapor yang atasannya lebih dari satu
 * jabatan (Guru Qur'an: koordinator unit 10, Koord. Ekstra 5, SDM 5 — penilaian.xlsx).
 * Kuncinya = lingkup penugasan KO (GR, GE, GN, GK).
 */
export interface PovAtasan {
  label: string
  /** Bobot (persen) penilai ini di rapor; jumlah semua POV = bobot.KO. */
  bobot: number
  /** Modul Kualitas Mengajar yang dinilai dari sudut pandang ini. */
  modul: string[]
}

/** Satu rapor (SDM, Kumik, …, Guru Qur'an) dan bobot penilainya (persen). */
export interface RaporDef {
  kode: string
  nama: string
  bobot: BobotPenilai
  /** Atasan internal dibagi per sudut pandang; tanpa ini KO = satu kelompok. */
  ko_pov?: Record<string, PovAtasan>
  penilai_KO?: string
  penilai_E?: string
  penilai_P?: string
  catatan?: string
}

/** Komponen SOP (KQ 36, Perilaku 24, …) — penjumlahnya 100. */
export interface KomponenDef {
  kode: string
  komponen_sop: string
  poin: number
  /** 'dinilai' = dari isian tiap penilai; selain itu komponen bersama. */
  jenis: string
}

export interface PredikatDef { huruf: string; sebutan: string; min: number; maks: number }
export interface PenyesuaianDef { kode: string; nama: string; poin: number }
/** Ke kolom mana jawaban refleksi masuk saat dikompilasi untuk Kepala RQ. */
export type KategoriKomentar = 'kelebihan' | 'kekurangan' | 'masukan'
export const LABEL_KATEGORI: Record<KategoriKomentar, string> = {
  kelebihan: 'Kelebihan', kekurangan: 'Perlu diperbaiki', masukan: 'Masukan',
}

export interface RefleksiDef {
  kode: string
  untuk: string
  pengisi: TipePenilai[]
  pertanyaan: string
  wajib: boolean
  /** Tanpa kategori (mis. RF01 lama, refleksi diri) = tampil sebagai "komentar lain". */
  kategori?: KategoriKomentar
}

/**
 * Form dasar (tab "form dasar peer & koor", 13 Des 2026): satu angka per
 * komponen dinilai dalam rentang 0–maks, dipandu uraian tingkat A–E. Angka
 * boleh di antara dua tingkat. Peer WAJIB memakainya; atasan internal boleh
 * memilih form dasar atau pertanyaan rinci.
 */
export interface FormDasarDef {
  /** Kode komponen (KQ, PERILAKU, INISIATIF, KERJASAMA, TANGGUNG_JAWAB). */
  komponen: string
  nama: string
  maks: number
  tingkat: { huruf: string; nilai: number; deskriptor: string }[]
  /** Uraian khusus atasan internal (KQ: rumusan SOP berbasis target). */
  tingkat_ko?: { huruf: string; nilai: number; deskriptor: string }[]
  /**
   * Petunjuk "yang diamati" (tidak diskor), satu baris per hal. KQ peer berisi
   * baris "Sesama manajemen: …", "Sesama koordinator: …", "Sesama guru Qur'an: …".
   */
  amati?: string[]
  amati_ko?: string[]
  /** Peer boleh memilih "tidak cukup mengamati" (KQ & Tanggung jawab). */
  boleh_kosong?: boolean
}

/** Isian form dasar satu komponen; nilai null = "tidak cukup mengamati". */
export interface IsianDasar { nilai: number | null; komentar: string }

/** Bentuk formulir sebuah penugasan: pertanyaan rinci per butir, atau form dasar. */
export type BentukFormulir = 'rinci' | 'dasar'

/** Isi pkg_peserta.narasi_rapor (0135): dua isian rapor yang ditulis Kepala RQ. */
export interface NarasiRapor {
  /** "Serangkaian target yang telah diraih pada penilaian sebelumnya dan saran". */
  capaian?: string
  /** "Target yang akan dicapai pada penilaian yang akan datang". */
  target?: string
}

/** Isi kolom pkg_periode.konfigurasi. */
export interface PkgKonfigurasi {
  /** Model lama (v1) — tidak dipakai lagi oleh mesin hitung. */
  bobot_penilai?: BobotPenilai
  rapor?: RaporDef[]
  /** Rapor yang dinilai juga sebagai Guru Qur'an, mis. {HM:['HM','GR']}. */
  gabung_rapor?: Record<string, string[]>
  komponen?: KomponenDef[]
  modul_guru?: Record<string, string>
  predikat?: PredikatDef[]
  penyesuaian?: PenyesuaianDef[]
  refleksi?: RefleksiDef[]
  /** Form dasar peer & atasan internal (lihat FormDasarDef). */
  form_dasar?: FormDasarDef[]
  /** nasihat = ajakan jujur & objektif di layar pembuka; penilai menyetujuinya sebelum mulai. */
  teks?: { pembuka: string; penutup: string; nasihat?: string }
  rumus?: Record<string, string>
}

export interface PkgKelompok {
  periode_id: string
  kode: string
  /** Kode komponen (KQ, PERILAKU, …); sub-blok di dalamnya berpoin `poin_struktural`. */
  komponen: string
  komponen_sop: string
  nama: string
  /** Poin sub-blok di dalam komponennya (model final: sama dengan poin_guru). */
  poin_struktural: number
  poin_guru: number
  metode: MetodeItem
  gabung_multi_peran: string
  penilai: TipePenilai[]
  urutan: number
}

export interface PkgPeran {
  periode_id: string
  kode: string
  nama: string
  jenis: 'mengajar' | 'jabatan'
  pengisi_ko: string
  user_role_terkait: string[]
  urutan: number
}

export interface RubrikTingkat { huruf: string; skor: number; deskriptor: string }

export interface PkgItem {
  id: string
  periode_id: string
  kode: string
  kelompok: string
  /** Kode jabatan (KK, BD, …) atau modul guru (GQ, GE, GN, GK); null = umum. */
  peran: string | null
  /** Rapor tempat butir berlaku; kosong = semua rapor. */
  rapor: string[]
  teks: string
  bukti: string
  bobot: number
  metode: MetodeItem
  penilai: TipePenilai[]
  varian_gender: 'L' | 'P' | null
  sumber_data: string | null
  catatan: string | null
  rubrik: RubrikTingkat[]
  urutan: number
}

export interface JabatanPorsi { peran: string; porsi: number }

export interface PkgPeserta {
  id: string
  periode_id: string
  pegawai_jenis: JenisPegawai
  pegawai_id: string
  user_id: string | null
  nama: string
  sapaan: string | null
  /** Rapor yang dipakai: ['SM'], ['KU'], ['HM','GR'], ['GR'], … */
  rapor: string[]
  /** Modul rapor Guru Qur'an: {"GQ":1,"GN":1} — nilai diabaikan, modul dirata-rata sama. */
  porsi_mengajar: Record<string, number>
  /** Modul yang dinilai sebagai lampiran saja (tidak masuk nilai), mis. ['GE']. */
  lampiran: string[]
  /** Model lama — tidak dipakai mesin hitung. */
  jabatan: JabatanPorsi[]
  status: 'aktif' | 'dikecualikan'
  catatan: string
  /** Catatan Kepala RQ saat kalibrasi (0130); hanya terlihat olehnya. */
  catatan_kalibrasi?: string
  /** Narasi rapor dari kompilasi komentar (0135); draf sampai periode final. */
  narasi_rapor?: NarasiRapor
}

export interface PkgPenugasan {
  id: string
  periode_id: string
  peserta_id: string
  penilai_jenis: JenisPegawai
  penilai_id: string
  tipe: TipePenilai
  lingkup: string
  status: StatusPenugasan
  dikirim_at: string | null
  /** 0136: null = bawaan tipe (peer → dasar, selain itu rinci). */
  bentuk?: BentukFormulir | null
  /** 0138: pilihan per komponen (KQ, PERILAKU, …); yang tak tercantum memakai `bentuk`. */
  bentuk_komponen?: Record<string, BentukFormulir> | null
}

/**
 * Bentuk formulir yang berlaku: peer selalu form dasar; atasan internal dan
 * Kepala RQ memilih (bawaan rinci — Kepala RQ boleh memilih sejak 15 Des 2026);
 * eksternal dan self selalu rinci.
 */
export function bentukPenugasan(t: Pick<PkgPenugasan, 'tipe'> & { bentuk?: BentukFormulir | null }): BentukFormulir {
  if (t.tipe === 'P') return 'dasar'
  if (t.tipe === 'KO' || t.tipe === 'K') return t.bentuk === 'dasar' ? 'dasar' : 'rinci'
  return 'rinci'
}

/**
 * Bentuk satu komponen dinilai (KQ, PERILAKU, …) pada satu penugasan. Atasan
 * internal & Kepala RQ memilihnya di awal tiap komponen (0138); komponen yang
 * belum dipilih memakai bentuk bawaan penugasan.
 */
export function bentukKomponen(
  t: Pick<PkgPenugasan, 'tipe'> & { bentuk?: BentukFormulir | null; bentuk_komponen?: Record<string, BentukFormulir> | null },
  komponen: string,
): BentukFormulir {
  if (t.tipe !== 'KO' && t.tipe !== 'K') return bentukPenugasan(t)
  const pilih = t.bentuk_komponen?.[komponen]
  return pilih === 'dasar' || pilih === 'rinci' ? pilih : bentukPenugasan(t)
}

export interface PkgInputKepala {
  id: string
  periode_id: string
  peserta_id: string
  item_id: string
  /** null = tidak berlaku bagi pegawai ini (mis. TF02 bagi yang tak lagi ziyadah). */
  skor: number | null
  nilai_mentah: string
  sumber: 'manual' | 'usulan'
  catatan: string
}

export interface PkgPenyesuaian {
  id: string
  periode_id: string
  peserta_id: string
  kode: string
  jumlah: number
  catatan: string
}

/**
 * Lingkup penugasan model lama (perilaku & komponen umum). Model final memakai
 * kode rapor (SM, GR, …) atau kode modul (GE, GN, GK) sebagai lingkup.
 */
export const LINGKUP_INTI = 'inti'

/** Modul GR milik peserta (kunci porsi_mengajar yang dikenali). */
export function modulPeserta(p: Pick<PkgPeserta, 'porsi_mengajar'>): string[] {
  return MODUL_GURU.filter(m => (p.porsi_mengajar ?? {})[m] !== undefined && (p.porsi_mengajar[m] ?? 0) > 0)
}

/** Sapaan → varian gender item mutaba'ah (MY01 ikhwan / MY01b akhwat). */
export function genderDariSapaan(sapaan: string | null | undefined): 'L' | 'P' | null {
  const s = (sapaan ?? '').trim().toLowerCase()
  if (s === 'ust' || s === 'ustadz') return 'L'
  if (s === 'usth' || s === 'ustadzah') return 'P'
  return null
}

/** Satu baris pkg_persetujuan (0130): alur sesudah final. */
export interface PkgPersetujuan {
  id: string
  periode_id: string
  peserta_id: string
  dibagikan_at: string | null
  ttd_at: string | null
  ttd_oleh: string | null
  keberatan: string | null
  keberatan_at: string | null
  tanggapan: string | null
  tanggapan_at: string | null
}

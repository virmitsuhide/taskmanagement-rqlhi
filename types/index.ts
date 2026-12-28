export type UserRole =
  | 'kepala_rq'
  | 'kumik'
  | 'sdm'
  | 'bendahara'
  | 'koor_ekstra'
  | 'koor_sd'
  | 'koor_smp'
  /** Koor QULS SD — siswa SD berprogram QULS, seluruhnya metode KIBAR. */
  | 'koor_qulssd'
  /** Koor TPAIT LHI — jenjang 'paud'. Wewenang meniru koor SD (0099). */
  | 'koor_tpait'
  /** Koor SD LHI Juara — jenjang 'sd_juara' (0099). */
  | 'koor_sdjuara'
  /** Koor SMA LHI — jenjang 'sma' (0099). */
  | 'koor_sma'
  | 'humas'
  | 'div_training'
  | 'new_squad'
  /** Divisi Qur'an Boarding Putra — membina santri asrama putra SMPIT LHI. */
  | 'div_quran_bpa'
  /** Divisi Qur'an Boarding Putri — membina santri asrama putri SMPIT LHI. */
  | 'div_quran_bpi'
  /**
   * Penilai PKG dari BPH yayasan (SDM / Keuangan / Kurikulum) — akun ber-fitur
   * tunggal: hanya mengisi penilaian PKG yang ditugaskan Kepala RQ (0131).
   */
  | 'bph_sdm'
  | 'bph_keu'
  | 'bph_kur'
  | 'bph_humas'
  | 'kepsek_sd'
  | 'kepsek_smp'
  /**
   * Admin sistem — BUKAN jabatan pengurus. Hanya mengelola penempatan
   * pengurus, akun & password, dan data karyawan (migrasi 0090).
   */
  | 'admin'

export type MeetingType =
  | 'manajemen'
  | 'kumik'
  | 'new_squad'
  | 'koor_sd'
  | 'koor_smp'
  /** Rapat Koor x SD — dibuat koor SD */
  | 'koor_x_sd'
  /** Rapat Koor x SMP — dibuat koor SMP */
  | 'koor_x_smp'
  /** Rapat Koor x Boarding — dibuat koor SMP */
  | 'koor_x_boarding'
  /** Rapat RQ x QULS — dibuat kumik, terbatas untuk kumik/kepala/SDM/bendahara */
  | 'rq_x_quls'
  /** Rapat Humas Yayasan — dibuat humas, dipantau manajemen */
  | 'humas_yayasan'
  /** Rapat Tahsin Rekomendasi — dibuat koor SD, dipantau manajemen */
  | 'tahsin_rekomendasi'
  /** Rapat internal seluruh guru QULS SD — lihat migrasi 0045. */
  | 'quls_sd'
  /** Rapat internal koor TPAIT / SD Juara / SMA — padanan Rapat Koor SD (0099). */
  | 'koor_tpait'
  | 'koor_sdjuara'
  | 'koor_sma'

export type AgendaTag =
  | 'keputusan' | 'informasi' | 'perlu_diskusi' | 'tindak_lanjut' | 'approval'
  /** Kategori BPH (0111) — hanya di Rapat Manajemen & rapat Koor (tagNotulenUntuk). */
  | 'informasi_bph' | 'bahas_bph'
  /** Tugas untuk orang tertentu, di dalam maupun di luar sistem (0139). */
  | 'tugas'

export type TaskPriority = 'low' | 'middle' | 'high'

/** Bobot/berat pengerjaan — terpisah dari mendesak-tidaknya (priority). */
export type TaskWeight = 'easy' | 'medium' | 'hard'

/**
 * Horizon tugas pribadi (jangka pendek vs panjang). Dulu dititipkan pada
 * priority='jangka_panjang'; dipisah saat priority berubah jadi low/middle/high.
 */
export type TaskHorizon = 'pendek' | 'panjang'

/** Jenis pekerjaan di luar tugas rutin — migrasi 0140. */
export type JenisTugas = 'task' | 'assignment' | 'project'

export type TaskStatus = 'todo' | 'in_progress' | 'problem' | 'submitted' | 'done' | 'returned'

/** Jenis hambatan saat task berstatus 'problem' — menentukan warna kartu di papan. */
export type TaskProblemType = 'bottleneck' | 'blocked' | 'wip_limit' | 'others'

/** Irama pengulangan tugas rutin — 0043 (pekanan, bulanan) & 0060 (dua sisanya). */
export type RoutineCadence = 'pekanan' | 'bulanan' | 'semesteran' | 'tahunan'

/**
 * Hasil pelaksanaan sebuah tugas rutin pada satu periode (0060).
 *
 * Tidak ada nilai 'belum' di sini, dan itu disengaja: "belum dilaporkan"
 * adalah ketiadaan baris, bukan sebuah hasil. Memasukkannya ke enum akan
 * membuat dua cara menyatakan hal yang sama — baris hilang, dan baris berisi
 * 'belum' — yang pasti berbeda jawabannya suatu saat.
 */
export type RoutineOutcome = 'terlaksana' | 'tidak_terlaksana'

/** Tugas rutin milik seorang pengurus. */
export interface RoutineTask {
  id: string
  owner_id: string
  description: string
  cadence: RoutineCadence
  order_num: number
  created_at: string
  updated_at: string
}

/** Satu tugas rutin beserta keadaannya pada periode yang sedang berjalan. */
export interface RoutineTaskState {
  task: RoutineTask
  /** null = belum dilaporkan pada periode berjalan. */
  outcome: RoutineOutcome | null
  /** Sebab tugas tidak terlaksana — hanya terisi saat outcome 'tidak_terlaksana'. */
  reason: string | null
  /** Kapan dilaporkan — null bila belum. */
  checkedAt: string | null
  /**
   * Tugas bersama (0073). Tidak ada = tugas pribadi. `outcome` di atas hanya
   * 'terlaksana' bila laporan itu sudah dikonfirmasi semua rekan; laporan yang
   * masih menunggu atau ditolak tercatat di `laporan` di bawah.
   */
  bersama?: RoutineBersama
}

export type StatusAnggotaRutin = 'menunggu' | 'diterima' | 'ditolak'
export type KonfirmasiRutin = 'selesai' | 'menunggu' | 'ditolak'

export interface RoutineBersama {
  /** Pemilik (pembuat) tugas — label jabatannya. */
  pemilik: { userId: string; label: string }
  sayaPemilik: boolean
  /** Semua yang diajak, termasuk yang belum menjawab atau menolak. */
  anggota: { userId: string; label: string; status: StatusAnggotaRutin }[]
  /** Laporan terlaksana yang belum selesai dikonfirmasi; null bila tidak ada. */
  laporan: {
    konfirmasi: Exclude<KonfirmasiRutin, 'selesai'>
    pelapor: { userId: string; label: string }
    /** Rekan yang belum memutuskan (menunggu) atau yang menolak (ditolak). */
    rekan: string[]
    saya: 'pelapor' | 'perlu_konfirmasi' | 'sudah_setuju' | 'menolak'
  } | null
}

export type TaskSource = 'rapat' | 'mandiri' | 'home_publik' | 'humas_request'

export type ContentRequestType = 'flyer_ujian' | 'flyer_lain' | 'video' | 'lain_lain'

export type ContentPriority = 'low' | 'medium' | 'high'

export type ContentStatus = 'requested' | 'on_process' | 'finish'

export type PublicPostType = 'pengumuman' | 'tugas_guru'

export type PublicTarget = 'all' | 'sd' | 'smp'

export interface User {
  id: string
  username: string
  role: UserRole
  display_name: string
  email: string | null
  can_change_password: boolean
  created_at: string
}

/** 'ust' → "Ust. Habib", 'usth' → "Usth. Aul" */
export type Sapaan = 'ust' | 'usth'

export type EducationLevel = 'SD' | 'SMP' | 'SMA' | 'D3' | 'S1' | 'S2' | 'S3'

/**
 * Titik fokus foto di dalam lingkaran. x/y persen untuk CSS object-position,
 * zoom persen (100 = tanpa perbesaran). Berkas aslinya tidak pernah dipotong.
 */
export interface PhotoFocus {
  x: number
  y: number
  zoom: number
}

/**
 * Satu jenjang pendidikan formal. Pengurus memilih jenjangnya lebih dulu,
 * lalu mengisi lembaga/jurusan/tahun lulus; barisnya bisa ditambah untuk
 * jenjang berikutnya.
 */
export interface EducationEntry {
  level: EducationLevel
  institution: string
  major: string
  graduation_year: string
}

export interface TrainingEntry {
  name: string
  year: string
  organizer: string
}

export interface AmanahEntry {
  position: string
  period: string
}

/**
 * Satu kompetensi beserta lembaga yang menjaminnya.
 *
 * institution kosong = kompetensinya diakui tapi belum tersertifikasi. Sengaja
 * tidak ada bendera "certified" terpisah: satu kolom menjawab dua pertanyaan
 * sekaligus, jadi keduanya mustahil bertentangan.
 */
export interface CompetencyEntry {
  name: string
  institution: string
}

export interface AwardEntry {
  name: string
  year: string
}

/** Profil lengkap pengurus — semua role kecuali new_squad. */
export interface PengurusProfile extends User {
  sapaan: Sapaan | null
  nickname: string | null
  full_name: string | null
  nip: string | null
  birth_place: string | null
  birth_date: string | null
  current_amanah: string | null
  /** Jenjang tertinggi — turunan dari education_history, disimpan untuk kueri lama. */
  education_level: EducationLevel | null
  education_history: EducationEntry[] | null
  photo_url: string | null
  photo_focus: PhotoFocus | null
  /** Gambar tanda tangan — dibubuhkan ke rapor KPI yang disahkan (0050). */
  signature_path: string | null
  signature_focus: SignatureFocus | null
  quran_competencies: CompetencyEntry[] | null
  other_competencies: CompetencyEntry[] | null
  /** Nama ijazah/sanad saja — tanpa tahun, tanpa lembaga. */
  ijazah_sanad: string[] | null
  trainings: TrainingEntry[] | null
  amanah_history: AmanahEntry[] | null
  awards: AwardEntry[] | null
}

export interface Meeting {
  id: string
  type: MeetingType
  subject: string
  date: string
  start_time: string | null
  end_time: string | null
  location: string | null
  mc: string | null
  notulis: string | null
  /** Peserta yang hadir. */
  participants: string[]
  /** Peserta yang izin (0089). Opsional: belum ada sebelum migrasinya dijalankan. */
  peserta_izin?: string[]
  created_by: string
  created_at: string
  updated_at: string
  deleted_at: string | null
  deleted_by: string | null
  creator?: User
}

export interface AgendaItem {
  id: string
  meeting_id: string
  order_num: number
  tag: AgendaTag
  discussion: string
  follow_up: string | null
  /** Papan Rapat (0077). Opsional supaya baris dari query lama tetap lolos tipe. */
  butuh_biaya?: boolean
  approval_status?: ApprovalStatus | null
  biaya?: number | null
  selesai_at?: string | null
  diarsipkan_at?: string | null
  /** Poin rapat berisi butir (0139). Opsional: kolomnya mungkin belum ada. */
  poin?: string | null
  pic?: string | null
  tenggat?: string | null
  catatan_tl?: string | null
  created_at: string
}

export type ApprovalStatus = 'menunggu' | 'disetujui' | 'ditolak'

export interface Task {
  id: string
  title: string
  description: string | null
  source_type: TaskSource
  source_meeting_id: string | null
  source_agenda_id: string | null
  assigned_by: string
  assigned_to: string
  public_target: PublicTarget | null
  priority: TaskPriority
  weight: TaskWeight
  horizon: TaskHorizon
  /** Kosong = belum dipilih (tugas sebelum 0140, atau kolomnya belum ada). */
  jenis?: JenisTugas | null
  status: TaskStatus
  problem_type: TaskProblemType | null
  problem_notes: string | null
  /** Tanggal mulai — ujung kiri batang Gantt. Kosong = pakai created_at. */
  start_date: string | null
  due_date: string | null
  return_notes: string | null
  /** Hasil kerja & tautan bukti dari pelaksana — migrasi 0141. */
  hasil?: string | null
  hasil_tautan?: string[] | null
  verified_by: string | null
  verified_at: string | null
  /** Terisi = tugas sudah dihapus (disembunyikan, masih bisa dipulihkan). */
  deleted_at: string | null
  created_at: string
  updated_at: string
  assignee?: User
  assigner?: User
}

/** Jenis peristiwa di riwayat tugas — lihat migrasi 0018 (dependency_* sejak 0071). */
export type TaskHistoryAction = 'status' | 'edited' | 'deleted' | 'restored' | 'dependency_added' | 'dependency_removed'

/** Relasi "tugas ini menunggu tugas itu" — migrasi 0071. */
export interface TaskDependency {
  id: string
  /** Tugas yang menunggu. */
  task_id: string
  /** Tugas yang ditunggu (penghambat). */
  depends_on_id: string
  created_by: string | null
  created_at: string
}

export interface TaskHistory {
  id: string
  task_id: string
  changed_by: string
  old_status: TaskStatus | null
  new_status: TaskStatus
  /** Baris lama sebelum migrasi 0018 bisa undefined — perlakukan sebagai 'status'. */
  action?: TaskHistoryAction | null
  notes: string | null
  created_at: string
  changer?: User
}

/** Status rincian tugas — lihat migrasi 0041. */
export type SubtaskStatus = 'todo' | 'in_progress' | 'done'

/**
 * Rincian (sub-tugas) dari sebuah tugas. Bukan tugas tersendiri: tidak masuk
 * papan kanban, tidak diverifikasi, tidak punya notifikasi sendiri.
 */
export interface TaskSubtask {
  id: string
  task_id: string
  title: string
  order_num: number
  start_date: string | null
  due_date: string | null
  status: SubtaskStatus
  created_by: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
}

export interface TaskComment {
  id: string
  task_id: string
  author_id: string | null
  body: string
  mentions: string[] | null
  created_at: string
  author?: User
}

// Ringkasan riwayat penyelesaian satu tugas (untuk dashboard Kepala RQ).
export interface CompletedTaskEntry {
  task: Task
  startedAt: string | null   // waktu mulai dikerjakan (entri in_progress pertama)
  completedAt: string        // waktu penyelesaian (verified_at / entri done)
  durationMs: number | null  // lama pengerjaan (completedAt - startedAt)
  comments: TaskComment[]    // history diskusi tugas
}

// Riwayat penyelesaian dikelompokkan per pengurus (assignee).
export interface MemberCompletion {
  user: Pick<User, 'id' | 'display_name' | 'role'>
  tasks: CompletedTaskEntry[]
}

/** Status urgensi pengumuman di beranda. */
export type PostPriority = 'penting' | 'info' | 'pengingat'

/**
 * Ikon yang dipilih penulis untuk sebuah post di beranda.
 *
 * Sumbu terpisah dari PostPriority: prioritas menentukan warnanya (seberapa
 * mendesak), ikon menentukan gambarnya (post ini soal apa). Satu post bisa
 * saja bergambar tugas tapi berstatus penting.
 */
export type PostIcon = 'info' | 'pengumuman' | 'pengingat' | 'tugas'

export interface PublicPost {
  id: string
  type: PublicPostType
  target: PublicTarget
  title: string
  content: string
  due_date: string | null
  /** Post lama sebelum migrasi 0017 bisa undefined — perlakukan sebagai 'info'. */
  priority?: PostPriority | null
  /** Post sebelum migrasi 0030 belum punya ikon — lihat postIconOf(). */
  icon?: PostIcon | null
  /** Url publik gambar/flyer (0088); null/undefined = tanpa gambar. */
  image_url?: string | null
  created_by: string
  is_active: boolean
  created_at: string
  updated_at: string
  creator?: User
}

export interface ContentRequest {
  id: string
  request_type: ContentRequestType
  description: string
  requested_by: string
  requested_date: string
  priority: ContentPriority | null
  status: ContentStatus
  finished_by: string | null
  finished_at: string | null
  /** Tugas yang memegang kemajuan request ini. Null untuk request pra-0033. */
  task_id?: string | null
  task?: Pick<Task, 'id' | 'status' | 'priority' | 'problem_type' | 'assigned_to' | 'assigned_by' | 'deleted_at'> | null
  created_at: string
  updated_at: string
  requester?: User
}

export type NewsCategory = 'sdit_lhi' | 'smpit_lhi' | 'sma_lhi' | 'paud_lhi' | 'sd_lhi_juara'
export type NewsType = 'berita' | 'artikel'

export interface NewsArticle {
  id: string
  title: string
  excerpt: string | null
  content: string
  thumbnail_url: string | null
  category: NewsCategory | null
  type: NewsType
  author_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  author?: User
}

export interface PrivateNote {
  id: string
  user_id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

export interface SessionData {
  userId: string
  username: string
  role: UserRole
  displayName: string
  isLoggedIn: boolean
}

export interface ActionResult {
  success: boolean
  error?: string
  data?: unknown
}

/**
 * Satu agenda kalender pendidikan (tabel kaldik_events, 0085).
 *
 * `date` adalah bentuk yang benar-benar dikirim API (YYYY-MM-DD, sehari penuh);
 * `start`/`end`/`location` dipertahankan opsional untuk agenda berjam yang
 * mungkin menyusul.
 */
export interface KaldiEvent {
  id?: string
  title: string
  date?: string
  start?: string
  end?: string
  location?: string
  description?: string | null
  /** Jenjang pemilik agenda: 'SD' | 'SMP' | 'NASIONAL' | … dipakai untuk legenda. */
  unit?: string
  /** 'agenda' | 'libur_nasional' | … */
  type?: string
  color?: string
  year?: number
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

export interface AboutRq {
  id: number
  vision: string
  mission: string
  history: string
  updated_at: string
  updated_by: string | null
}

/** Kunci warna aksen program — dipetakan ke kelas Tailwind di lib/programs/theme.ts */
export type ProgramAccent =
  | 'emerald' | 'teal' | 'blue' | 'violet' | 'amber' | 'sky' | 'rose'

export interface Program {
  id: string
  slug: string
  title: string
  description: string
  photo_url: string | null
  icon: string
  accent: ProgramAccent
  long_description: string
  curriculum: string
  schedule: string
  target_audience: string
  contact_info: string
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
  updated_by: string | null
}

/** @deprecated digantikan `Program`. */
export interface ProgramDetail {
  slug: string
  long_description: string
  curriculum: string
  schedule: string
  target_audience: string
  contact_info: string
  updated_at: string
  updated_by: string | null
}

export interface KaldiApiResponse {
  events: KaldiEvent[]
  total: number
  meta: {
    from: string
    to: string
    days: number
    limit: number
    unit: string
    source: string
  }
}

// ─── PHASE 0 — Tahsin & Tahfidz ─────────────────────────────────────
export type Gender = 'L' | 'P'
// Jenjang berfungsi sebagai "unit" RQ LHI. 'sd_juara' = SD LHI Juara (metode KIBAR).
export type Jenjang = 'paud' | 'sd' | 'sd_juara' | 'smp' | 'sma'

/**
 * Kepada siapa seorang guru bertanggung jawab (0052).
 *
 * Bukan pengganti `unit` melainkan pertanyaan lain: `unit` menentukan rubrik
 * KPI yang dipakai, `lingkup` menentukan siapa yang mengesahkan rapornya.
 * 'yayasan' berarti lintas unit — disahkan Kepala RQ, bukan koordinator unit.
 */
export type LingkupPenugasan = 'unit' | 'yayasan'

/**
 * Rombongan guru Qur'an (0053) — pertanyaan ketiga di samping `unit` dan
 * `lingkup_penugasan`: siapa yang membawahinya.
 *
 * - guru_rq      : di bawah RQ; bisa ditugaskan ke QULS SD, QULS SMP, SD Juara.
 * - guru_quls_sd : hanya QULS SD, dan berada di bawah unit SD — bukan RQ.
 * - musyrif_smp  : guru Qur'an jam asrama SMPIT LHI, mengampu halaqoh boarding.
 * - guru_tpait / guru_sd_juara / guru_sma : guru Qur'an unit TPAIT LHI, SD LHI
 *                    Juara, SMA LHI — satu per koordinator unit (0102; dulu
 *                    tergabung sebagai guru_unit_lain).
 *
 * QULS SMP tidak punya nilainya sendiri: gurunya guru RQ yang ditugaskan ke SMP.
 * null = belum ditetapkan SDM.
 */
export type KategoriGuru =
  | 'guru_rq' | 'guru_quls_sd' | 'musyrif_smp' | 'guru_tpait' | 'guru_sd_juara' | 'guru_sma'
/**
 * Status setoran tahsin. 'lanjut' (0109) = halaman belum tuntas, anak baru
 * sanggup beberapa baris — posisi tetap, BUKAN kegagalan seperti 'ulang'.
 */
export type TahsinStatus = 'lulus' | 'ulang' | 'lanjut'
/** Status tasmi' — hanya lulus/ulang; 'lanjut' milik setoran tahsin. */
export type TasmiStatus = 'lulus' | 'ulang'
// Jenis setoran tahfidz (semantik RQ LHI):
//  - ziyadah        : menambah hafalan baru (dihitung ke progress juz)
//  - murojaah_baru  : mengulang hafalan di juz yang sedang berjalan
//  - murojaah_lama  : mengulang hafalan di juz yang sudah diujikan (dijuz'iyahkan)
//  - tasmi          : menyetorkan beberapa juz sekaligus (lihat TasmiLog) — disimpan di tabel tasmi_logs
export type TahfidzKind = 'ziyadah' | 'murojaah_baru' | 'murojaah_lama' | 'tasmi'
// Cakupan tasmi: 3 juz atau 5 juz
export type TasmiScope = 3 | 5

export interface TahsinMethod {
  id: string
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}

export interface JilidLevel {
  id: string
  method_id: string
  label: string
  order_num: number
  total_pages: number | null
  is_quran: boolean
  // Tahap terakhir metode = "Lulus Tahsin". Saat siswa naik ke level ini,
  // ia dianggap lulus tahsin untuk metode tersebut.
  is_terminal: boolean
  created_at: string
  method?: TahsinMethod
}

export interface SuratMaster {
  id: number
  name_arabic: string
  name_latin: string
  name_id: string
  total_ayat: number
  juz_start: number
  juz_end: number
  is_makkiyah: boolean
}

/**
 * Profil lengkap seorang guru Qur'an — kolom kepegawaian yang sudah ada di
 * teachers, ditambah data diri dari migrasi 0044.
 *
 * Bentuk data dirinya sengaja sama persis dengan PengurusProfile supaya satu
 * komponen form melayani keduanya. Yang berbeda hanya siapa yang boleh
 * menyunting bagian mana — lihat app/actions/teacher-profile.ts.
 */
export interface GuruProfile {
  id: string
  full_name: string
  nip: string | null
  photo_url: string | null
  photo_focus: PhotoFocus | null
  /** Gambar tanda tangan guru — dibubuhkan ke rapor KPI-nya sendiri (0050). */
  signature_path: string | null
  signature_focus: SignatureFocus | null
  unit: Jenjang | null
  /** Lingkup penugasan (0052). 'yayasan' = lintas unit, disahkan Kepala RQ. */
  lingkup_penugasan: LingkupPenugasan
  /** Rombongan guru (0053). null = belum ditetapkan SDM. */
  kategori_guru: KategoriGuru | null
  /** Ditunjuk koor TPAIT/SMA sebagai pembina gukar (0106). Opsional sebelum migrasinya jalan. */
  pembina_gukar?: boolean
  employment_type: TeacherEmployment | null
  /** TMT — terhitung mulai tanggal bertugas. Null = belum diisi (0044). */
  joined_at: string | null
  sapaan: Sapaan | null
  nickname: string | null
  birth_place: string | null
  birth_date: string | null
  education_level: EducationLevel | null
  education_history: EducationEntry[] | null
  quran_competencies: CompetencyEntry[] | null
  other_competencies: CompetencyEntry[] | null
  ijazah_sanad: string[] | null
  trainings: TrainingEntry[] | null
  amanah_history: AmanahEntry[] | null
  awards: AwardEntry[] | null
}

export interface Teacher {
  id: string
  username: string
  full_name: string
  nip: string | null
  email: string | null
  phone: string | null
  photo_url: string | null
  is_active: boolean
  /** Terisi kalau akunnya dihapus (hapus lunak). */
  deleted_at: string | null
  /** Unit penempatan. Kosong untuk pengurus yang tidak terikat satu unit. */
  unit: Jenjang | null
  /** Lingkup penugasan (0052). 'yayasan' = lintas unit, disahkan Kepala RQ. */
  lingkup_penugasan: LingkupPenugasan
  /** Rombongan guru (0053). null = belum ditetapkan SDM. */
  kategori_guru: KategoriGuru | null
  employment_type: TeacherEmployment | null
  contract_start: string | null
  /** Hari terakhir kontrak berlaku. NULL = tidak pernah kedaluwarsa. */
  contract_end: string | null
  can_change_password: boolean
  joined_at: string
  linked_user_id: string | null
  created_at: string
  updated_at: string
}

export interface Halaqoh {
  id: string
  name: string
  jenjang: Jenjang
  /** Program pemilik kelompok, mis. 'quls'. null = reguler / belum ditandai. */
  program: string | null
  wali_teacher_id: string | null
  schedule_note: string | null
  /** Sesi belajar 1–3; jamnya ada di lib/rq/sesi.ts, tidak disimpan per baris. */
  sesi: number | null
  /** Ruang belajar — atribut, bukan bagian dari nama halaqoh. */
  tempat: string
  is_active: boolean
  created_at: string
  updated_at: string
  wali_teacher?: Teacher
}

export interface HalaqohTeacher {
  halaqoh_id: string
  teacher_id: string
  role: string
  created_at: string
  teacher?: Teacher
  halaqoh?: Halaqoh
}

export interface Student {
  id: string
  nis: string | null
  full_name: string
  gender: Gender | null
  birth_date: string | null
  photo_url: string | null
  jenjang: Jenjang
  kelas: string | null
  program: string | null
  halaqoh_id: string | null
  wali_name: string | null
  wali_phone: string | null
  wali_email: string | null
  current_method_id: string | null
  current_jilid_id: string | null
  current_jilid_page: number | null
  is_active: boolean
  enrolled_at: string
  created_at: string
  updated_at: string
  halaqoh?: Halaqoh
  current_method?: TahsinMethod
  current_jilid?: JilidLevel
}

export interface TahsinLog {
  id: string
  student_id: string
  teacher_id: string
  halaqoh_id: string | null
  setoran_date: string
  method_id: string | null
  jilid_id: string | null
  halaman: number | null
  baris_dari: number | null
  baris_ke: number | null
  nilai_fashohah: number | null
  nilai_tajwid: number | null
  nilai_kelancaran: number | null
  status: TahsinStatus
  catatan: string | null
  created_at: string
  student?: Student
  teacher?: Teacher
  method?: TahsinMethod
  jilid?: JilidLevel
}

export interface JilidPromotion {
  id: string
  student_id: string
  from_jilid_id: string | null
  to_jilid_id: string
  promoted_by: string | null
  promotion_date: string
  exam_score: number | null
  catatan: string | null
  created_at: string
  from_jilid?: JilidLevel
  to_jilid?: JilidLevel
  promoter?: Teacher
}

export interface TahfidzLog {
  id: string
  student_id: string
  teacher_id: string
  halaqoh_id: string | null
  setoran_date: string
  kind: TahfidzKind
  surat_id: number
  ayat_dari: number
  ayat_ke: number
  nilai_fashohah: number | null
  nilai_tajwid: number | null
  nilai_kelancaran: number | null
  catatan: string | null
  created_at: string
  student?: Student
  teacher?: Teacher
  surat?: SuratMaster
}

export interface JuzProgress {
  student_id: string
  juz_number: number
  ayat_hafal: number
  last_setoran_at: string | null
  mutqin: boolean
  updated_at: string
}

export interface JuzPromotion {
  id: string
  student_id: string
  juz_number: number
  promoted_by: string | null
  promotion_date: string
  exam_score: number | null
  catatan: string | null
  created_at: string
  promoter?: Teacher
}

// Setoran tasmi' — menyetorkan beberapa juz sekaligus (3 atau 5 juz)
export interface TasmiLog {
  id: string
  student_id: string
  teacher_id: string
  halaqoh_id: string | null
  setoran_date: string
  scope_juz: TasmiScope          // 3 atau 5
  juz_from: number               // juz awal (1-30)
  juz_to: number                 // juz akhir (1-30)
  nilai_fashohah: number | null
  nilai_tajwid: number | null
  nilai_kelancaran: number | null
  status: TasmiStatus
  catatan: string | null
  created_at: string
  student?: Student
  teacher?: Teacher
}

// Teacher session (terpisah dari admin user session)
export interface TeacherSessionData {
  teacherId: string
  username: string
  fullName: string
  isLoggedIn: boolean
  type: 'teacher'
}

// ─── Karyawan RQ ────────────────────────────────────────────────────────────

/** Sesi karyawan — terpisah dari sesi pengurus maupun guru. */
export interface EmployeeSessionData {
  employeeId: string
  username: string
  fullName: string
  isLoggedIn: boolean
  type: 'employee'
}

/** Baris daftar karyawan untuk menu admin. */
export interface Employee {
  id: string
  username: string
  full_name: string
  jabatan: string | null
  nip: string | null
  email: string | null
  phone: string | null
  photo_url: string | null
  is_active: boolean
  deleted_at: string | null
  employment_type: TeacherEmployment | null
  joined_at: string | null
  contract_start: string | null
  contract_end: string | null
}

/**
 * Profil karyawan.
 *
 * Bentuknya sengaja sepadan dengan GuruProfile — bedanya hanya `unit` (karyawan
 * tidak punya unit penugasan) diganti `jabatan`. Kesepadanan itu yang membuat
 * satu komponen form bisa melayani guru, karyawan, dan pengurus sekaligus.
 */
export interface EmployeeProfile {
  id: string
  full_name: string
  jabatan: string | null
  nip: string | null
  photo_url: string | null
  photo_focus: PhotoFocus | null
  employment_type: TeacherEmployment | null
  joined_at: string | null
  sapaan: Sapaan | null
  nickname: string | null
  birth_place: string | null
  birth_date: string | null
  education_level: EducationLevel | null
  education_history: EducationEntry[] | null
  quran_competencies: CompetencyEntry[] | null
  other_competencies: CompetencyEntry[] | null
  ijazah_sanad: string[] | null
  trainings: TrainingEntry[] | null
  amanah_history: AmanahEntry[] | null
  awards: AwardEntry[] | null
}

// Total ayat per juz — referensi cepat untuk hitung progress
export const AYAT_PER_JUZ: Record<number, number> = {
  1: 148,  2: 111,  3: 125,  4: 132,  5: 124,  6: 110,  7: 149,  8: 142,
  9: 159, 10: 127, 11: 151, 12: 170, 13: 154, 14: 227, 15: 185, 16: 269,
 17: 190, 18: 202, 19: 339, 20: 171, 21: 178, 22: 169, 23: 357, 24: 175,
 25: 246, 26: 165, 27: 429, 28: 137, 29: 431, 30: 564, // 26/27: Az-Zariyat 1–30 ikut juz 27 (mushaf RQ, 0118)
}


// ─── Tampilan Beranda & identitas situs (dikelola Humas) ────────────

/** Seksi yang bisa dinyalakan/dimatikan & diurutkan di beranda publik. */
export type HomeSectionKey =
  | 'agenda'
  /** Pengumuman + tugas guru, digabung dalam satu papan. */
  | 'pengumuman'
  | 'news'
  | 'program'
  | 'profil_guru'
  /** Jenis ekstra tahsin & tahfidz yang sedang membuka jadwal (0091). */
  | 'ekstra'

export interface HomeSection {
  key: HomeSectionKey
  enabled: boolean
  /** Judul yang tampil di beranda. Kosong = pakai judul bawaan. */
  title: string
  /** Jumlah item maksimum. Diabaikan untuk seksi tanpa daftar. */
  limit: number
}

export interface FooterUnit {
  name: string
  address: string
  phone: string
}

export interface FooterLink {
  label: string
  href: string
}

export interface SiteSettings {
  id: number
  header_brand: string
  header_tagline: string
  footer_brand: string
  footer_brand_sub: string
  footer_tagline: string
  footer_units: FooterUnit[]
  footer_links: FooterLink[]
  footer_email: string
  footer_phone: string
  footer_hours: string
  footer_copyright: string
  sections: HomeSection[]
  updated_at: string
  updated_by: string | null
}

/** Guru yang ditampilkan di halaman Profil Guru publik. */
export interface PublicTeacher {
  id: string
  full_name: string
  photo_url: string | null
  photo_focus: PhotoFocus | null
  public_title: string | null
  public_bio: string | null
  display_order: number
  /**
   * Keterangan di bawah nama pada kartu publik — dihitung, bukan diketik:
   * jabatan pengurus (lewat linked_user_id), lalu public_title dari Humas,
   * lalu "Guru Qur'an <unit>". Lihat getPublicTeachers.
   */
  keterangan: string
  /**
   * true kalau photo_url dipinjam dari akun pengurus lewat teachers.linked_user_id
   * — guru ini belum punya fotonya sendiri. Panel Humas memakainya untuk
   * menjelaskan kenapa foto muncul padahal belum pernah diunggah di sana.
   */
  photo_from_user?: boolean
}

// ─── Keuangan Bendahara ──────────────────────────────────────────────────────

export type FinanceAccountKind = 'pemasukan' | 'pengeluaran'
export type FinancePaymentStatus = 'lunas' | 'piutang'

export interface FinanceAccount {
  id: string
  kind: FinanceAccountKind
  slug: string
  name: string
  hint: string
  display_order: number
  is_active: boolean
}

/** Satu penerimaan / pengeluaran. `period` = bulan tagihan, `paid_at` = kapan
 *  uangnya berpindah; laporan bulanan menjumlah berdasarkan `paid_at`. */
export interface FinanceTransaction {
  id: string
  account_id: string
  period: string
  amount: number
  description: string
  status: FinancePaymentStatus
  paid_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  /** Alokasi dana sumber — hanya terisi untuk transaksi pengeluaran. */
  funding?: FinanceFunding[]
}

export interface FinanceFunding {
  id: string
  transaction_id: string
  source_slug: string
  amount: number
}

export interface FinanceBudget {
  id: string
  account_id: string
  period: string
  amount: number
}

export interface FinanceTrustFund {
  id: string
  slug: string
  name: string
  opening_balance: number
  opening_date: string
  display_order: number
  is_active: boolean
}

export interface FinanceTrustEntry {
  id: string
  fund_id: string
  entry_date: string
  description: string
  /** Bertanda: positif = dana masuk, negatif = dana diambil. */
  amount: number
}

export interface FinanceProgramPlan {
  id: string
  period: string
  name: string
  funding_source: string
  amount: number
}

/** Bagian naratif laporan yang ditulis bendahara sendiri. */
export type FinanceNoteSection =
  | 'catatan_pemasukan'
  | 'catatan_pengeluaran'
  | 'evaluasi_anggaran'
  | 'analisis_kemandirian'

export interface FinanceReportNote {
  id: string
  period: string
  section: FinanceNoteSection
  content: string
  updated_at: string
}

// ─── Tahun ajaran, keanggotaan halaqoh, & sesi mengajar ──────────────────────

export type AcademicSemester = 'ganjil' | 'genap'

/** Jenis kepegawaian guru — menentukan pos gaji dan apakah kontraknya habis. */
export type TeacherEmployment = 'tetap_yayasan' | 'kontrak_yayasan' | 'kontrak_rq'

export const TEACHER_EMPLOYMENT_LABELS: Record<TeacherEmployment, string> = {
  tetap_yayasan: 'Guru Tetap Yayasan',
  kontrak_yayasan: 'Guru Kontrak Yayasan',
  kontrak_rq: 'Guru Kontrak RQ',
}

export interface AcademicTerm {
  id: string
  /** Label tahun ajaran, mis. '2025/2026'. */
  year_label: string
  semester: AcademicSemester
  start_date: string
  end_date: string
  is_current: boolean
  /**
   * Kapan kenaikan kelas dijalankan MENUJU tahun ajaran ini (0055).
   * null = belum. Terisi = kenaikan ditolak, supaya tidak berjalan dua kali.
   */
  kenaikan_at: string | null
}

export interface HalaqohMember {
  halaqoh_id: string
  student_id: string
  joined_at: string
  left_at: string | null
}

export interface HalaqohSession {
  id: string
  halaqoh_id: string
  /** 1 = Senin … 7 = Ahad, mengikuti ISO-8601. */
  day_of_week: number
  start_time: string
  end_time: string
  note: string
}

/** Nama hari untuk sesi, diindeks 1–7 seperti kolom day_of_week. */
export const DAY_LABELS: Record<number, string> = {
  1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Ahad',
}

// ─── Pembinaan Guru & Karyawan (Gukar) ───────────────────────────────────────

export type GukarKind = 'guru' | 'karyawan'

/** Status kepegawaian peserta — menentukan kelompok tindak lanjut SDM. */
export type GukarStatusPegawai = 'tetap' | 'calon_tetap' | 'kontrak'

export interface GukarGroup {
  id: string
  term_id: string
  name: string
  pengampu_id: string | null
  unit: string
  display_order: number
  is_active: boolean
}

export interface GukarParticipant {
  id: string
  group_id: string
  full_name: string
  unit: string
  kind: GukarKind | null
  level_awal: string
  /** NULL = belum ditetapkan SDM. */
  status_pegawai: GukarStatusPegawai | null
  /** Kunci baris STANDAR_PERAN, mis. 'guru_kelas'. Kosong = pakai ambang inti. */
  kategori_peran: string
  is_active: boolean
  /**
   * Metode tahsin yang dipakai membina orang ini (0061) — UMMI atau Syajaroh.
   *
   * Tinggal di peserta, bukan di baris bulanan, karena ia ditetapkan sekali
   * lalu tidak berganti. NULL = belum dipilih; begitu terisi, formulir
   * menguncinya.
   */
  metode_id: string | null
}

/** Catatan satu peserta pada satu bulan. */
export interface GukarMonthly {
  id: string
  participant_id: string
  period: string
  capaian_tahsin: string
  capaian_tahfidz: string
  /** Tahap tahsin baku dari TAHAP_TAHSIN. Kosong = capaian_tahsin yang dibaca. */
  tahap_tahsin: string
  /** Juz yang sudah tuntas; NULL = belum diisi terstruktur. */
  juz_tuntas: number | null
  /** Nomor juz yang sedang dihafal. */
  juz_berjalan: number | null
  /** Nilai ujian hafalan 0–100. */
  nilai_tahfidz: number | null
  /** Banyak surat pilihan di luar juz yang dikuasai. */
  surat_pilihan: number
  hadir_1: boolean
  hadir_2: boolean
  hadir_3: boolean
  hadir_4: boolean
  hadir_5: boolean
  /** Kolom lama pra-0061 — diganti dua kolom setoran di bawah. */
  jumlah_halaman: number
  catatan: string

  // ── Posisi & setoran terukur (0061) ──────────────────────────────
  /** Tahap tahsin yang sedang dijalani — baris jilid_levels. */
  jilid_id: string | null
  /** Halaman di dalam jilid berbuku. NULL pada tahap Al-Qur'an & Lulus. */
  halaman: number | null
  /** Surat & ayat terakhir yang dibaca, saat tahapnya Al-Qur'an. */
  tahsin_surat: number | null
  tahsin_ayat: number | null
  /** Surat & ayat terakhir yang DISETORKAN hafalannya. */
  tahfidz_surat: number | null
  tahfidz_ayat: number | null
  /**
   * Jarak yang ditempuh bulan ini dalam halaman — dihitung saat menyimpan,
   * bukan saat dibaca, supaya angka yang sudah dilaporkan tidak berubah
   * sendiri ketika catatan bulan sebelumnya disunting. Lihat migrasi 0061.
   */
  setoran_tahsin_halaman: number
  setoran_tahfidz_halaman: number

  // ── Setor per sesi: awal / sedang / akhir (0069) ─────────────────
  // Kolom posisi di atas adalah setoran SEDANG, dan menjadi setoran AKHIR
  // begitu bulannya terkunci (lihat statusSetoranBulan).
  awal_jilid_id: string | null
  awal_halaman: number | null
  awal_tahsin_surat: number | null
  awal_tahsin_ayat: number | null
  awal_tahfidz_surat: number | null
  awal_tahfidz_ayat: number | null
  /** Tanggal setoran pertama bulan itu; NULL = belum setor bulan ini. */
  awal_tanggal: string | null
  /** Tanggal setoran paling baru — asal posisi "sedang". */
  setoran_terakhir: string | null
  /** Banyak hari setor yang berbeda bulan itu. */
  jumlah_setoran: number
  /** Terisi bila pengampu mengunci setoran akhir sebelum bulannya habis. */
  dikunci_at: string | null
  /** Rekap manual akhir bulan. NULL = belum direkap, bukan nol kehadiran. */
  jumlah_hadir: number | null
  /** Siklus Senin–Jumat yang terlaksana bulan itu — penyebut kehadiran. */
  jumlah_siklus: number | null
}

/** Ambang kehadiran yang dipakai rekap — mengikuti kolom "Kekurangan (75%)". */
export const GUKAR_TARGET_HADIR = 0.75

/** Capaian awal & akhir satu siswa pada satu bulan. */
export interface StudentMonthly {
  id: string
  student_id: string
  period: string
  level: string
  halaman_awal_tahsin: string
  halaman_akhir_tahsin: string
  tahfidz_awal: string
  tahfidz_akhir: string
  capaian_halaman: number
  catatan: string
  /** Ujian yang terjadi bulan itu (0056), mis. "Tahfidz 1 juz — Mumtaz". */
  ujian_tercatat: string
  /** Capaian hafalan kumulatif seperti tercetak di rapor (0056). */
  total_hafalan: string
  /** true = dihitung dari setoran harian; false = diketik guru (0056). */
  dari_setoran: boolean
}

// ── KPI bulanan guru Qur'an ────────────────────────────────────────

/** Satu baris KPI: bahan mentahnya saja, nilainya dihitung lib/kpi/hitung.ts. */
export interface KpiMonthly {
  id: string
  teacher_id: string
  year: number
  month: number
  late_minutes: number
  db_late_days: number
  hafalan_juz: number
  hafalan_pages: number
  tuhfatul_bait: number
  bacaan_score: number
  buku_pegangan_meetings: number
  izin_wa_cases: number
  pengganti_cases: number
  pengganti_found: number
  seragam_daily: number[] | null
  lapor_ortu_daily: number[] | null
  halaqoh_hadir: number[] | null
  halaqoh_akhiri: number[] | null
  seragam_total: number | null
  lapor_ortu_total: number | null
  halaqoh_total: number | null
  /** Nilai akhir 0–100 yang diketik di tabel isi cepat (0097); null = dari rincian. */
  nilai_hadir?: number | null
  nilai_database?: number | null
  nilai_buku_pegangan?: number | null
  nilai_perizinan?: number | null
  nilai_pengganti?: number | null
  /** Unit guru SAAT dinilai. Rubrik SD & SMP berbeda — lihat drizzle/0035. */
  unit: Jenjang | null
  /** Butir apresiasi tulisan SDM; kosong/null = rapor memakai kalimat turunan. */
  apresiasi: string[] | null
  /** Butir area pengembangan tulisan SDM; kosong/null = kalimat turunan. */
  pengembangan: string[] | null
  notes: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string

  // ── Pengesahan & penyerahan (0050) ────────────────────────────
  status: KpiRaporStatus
  selesai_sebab: KpiSelesaiSebab | null
  versi: number
  diajukan_at: string | null
  diajukan_by: string | null
  dikembalikan_alasan: string | null
  terbit_at: string | null
  terbit_by: string | null
  koor_ttd_path: string | null
  koor_ttd_focus: SignatureFocus | null
  guru_dibuka_at: string | null
  guru_ttd_at: string | null
  guru_ttd_path: string | null
  guru_ttd_focus: SignatureFocus | null
  banding_batas: string | null
  direset_at: string | null
  direset_by: string | null
}

/**
 * Siklus hidup selembar rapor KPI.
 *
 *   draft → diajukan → terbit → (ttd guru | banding) → selesai
 *              ↑ dikembalikan ┘
 */
export type KpiRaporStatus =
  | 'draft'
  | 'diajukan'
  | 'dikembalikan'
  | 'terbit'
  | 'banding'
  | 'selesai'

/**
 * Kenapa rapor menjadi final — bukan hal yang sama dengan "guru setuju".
 * Rapor yang final karena tenggatnya lewat tidak boleh dilaporkan sebagai
 * disetujui: tidak ada seorang pun yang menyetujuinya.
 */
export type KpiSelesaiSebab = 'ttd_guru' | 'lewat_tenggat' | 'putusan_final'

export type KpiBandingStatus =
  | 'diajukan'
  | 'diterima'
  | 'diterima_sebagian'
  | 'ditolak'
  /** Pemutus melewati tenggatnya sendiri. */
  | 'kedaluwarsa'

export type KpiRiwayatAksi =
  | 'diajukan' | 'dikembalikan' | 'terbit' | 'ttd_guru'
  | 'banding_diajukan' | 'banding_diputus' | 'banding_eskalasi'
  | 'direset' | 'final_tenggat'

/**
 * Penataan gambar tanda tangan di dalam kotaknya.
 *
 * Sebentuk PhotoFocus, tapi tipe tersendiri karena maknanya berbeda: foto
 * profil dipangkas dalam lingkaran (object-fit: cover), tanda tangan tidak
 * boleh dipangkas sama sekali — lihat lib/kpi/tanda-tangan.ts.
 */
export interface SignatureFocus {
  /** 0–100, geser mendatar di dalam kotak. */
  x: number
  /** 0–100, geser tegak. */
  y: number
  /** 50–200 persen. */
  zoom: number
}

/**
 * Satu butir sanggahan: indikator mana, tercatat berapa, mestinya berapa.
 *
 * Banding wajib berbentuk seperti ini — bukan keberatan bebas atas rapor
 * secara utuh — supaya bisa diperiksa terhadap sumber datanya, bukan
 * diperdebatkan.
 */
export interface KpiBandingItem {
  /** Indeks indikator 0–10, mengikuti urutan KPI_INDIKATOR di lib/kpi/hitung.ts. */
  indikator: number
  /** Nilai yang tercetak di rapor, disalin saat banding diajukan. */
  nilaiTercatat: number
  /** Nilai yang menurut guru seharusnya. */
  nilaiDiklaim: number
  alasan: string
}

export interface KpiBanding {
  id: string
  /** Null setelah rapornya dihapus lewat reset Kepala RQ (0051). */
  kpi_monthly_id: string | null
  teacher_id: string
  /** Periode yang disanggah — disalin, jadi tetap terbaca tanpa barisnya. */
  year: number | null
  month: number | null
  versi_rapor: number
  /** 1 = sengketa fakta (SDM). 2 = sengketa penilaian (Kepala RQ, final). */
  tingkat: number
  /** Tingkat 2 menunjuk banding tingkat 1 yang dieskalasi. */
  induk_id: string | null
  items: KpiBandingItem[]
  lampiran_url: string[] | null
  status: KpiBandingStatus
  diajukan_at: string
  putusan_batas: string | null
  putusan_oleh: string | null
  putusan_at: string | null
  putusan_alasan: string | null
  eskalasi_alasan: string | null
  created_at: string
}

/** Satu peristiwa dalam hidup selembar rapor — sekaligus sumber notifikasi. */
export interface KpiRaporRiwayat {
  id: string
  /** Null setelah rapornya dihapus — riwayatnya sengaja tidak ikut hilang. */
  kpi_monthly_id: string | null
  teacher_id: string | null
  year: number | null
  month: number | null
  versi: number
  aksi: KpiRiwayatAksi
  actor_user_id: string | null
  actor_teacher_id: string | null
  catatan: string | null
  created_at: string
}

/** Guru + baris KPI-nya (kalau sudah ada) untuk satu periode. */
export interface KpiRow {
  teacherId: string
  fullName: string
  unit: Jenjang | null
  employmentType: string | null
  /** Null = belum pernah diisi untuk periode ini. */
  entry: KpiMonthly | null
  /**
   * Guru ini dinilai di unit ini, tapi sekarang sudah pindah ke unit lain.
   * Barisnya tetap ditampilkan karena penilaiannya memang terjadi di sini.
   */
  pindahKe?: Jenjang | null
}

/** Satu perpindahan unit seorang guru. */
export interface TeacherUnitMove {
  id: string
  teacher_id: string
  from_unit: Jenjang | null
  to_unit: Jenjang
  effective_date: string
  notes: string | null
  moved_by: string | null
  created_at: string
}

// ─── Pengajuan ujian tahsin & tahfidz ────────────────────────────────────────

/**
 * Unit penyelenggara ujian — satu per koordinator unit. Nilainya yang
 * tersimpan di kolom `unit` tabel ujian; padanan jenjangnya ada di
 * UJIAN_UNIT_JENJANG (lib/rq/ujian.ts). TPAIT, 'SD Juara', dan SMA sejak 0100 —
 * sebelumnya SD Juara menumpang antrean SD.
 */
export type UjianUnit = 'TPAIT' | 'SD' | 'SD Juara' | 'SMP' | 'SMA'

export type UjianStatus = 'diajukan' | 'dijadwalkan' | 'selesai'

export type UjianPredikat = 'mumtaz' | 'jayyid_jiddan' | 'jayyid' | 'maqbul' | 'mengulang'

export type TahfidzTipe = '1_juz' | '3_juz' | '5_juz'

export interface UjianTahfidz {
  id: string
  unit: UjianUnit
  tipe: TahfidzTipe
  juz: string
  /** Siswa yang diuji. null = catatan lama yang belum dipetakan. */
  student_id: string | null
  nama_siswa: string
  /** Nama singkat untuk flyer & broadcast. null = pakai nama_siswa. */
  nama_flyer: string | null
  kelas: string
  is_quls: boolean
  jadwal: string | null
  penguji: string | null
  predikat: UjianPredikat | null
  catatan: string | null
  status: UjianStatus
  created_by_teacher: string | null
  created_by_user: string | null
  created_at: string
  updated_at: string
  /** Diisi trigger (0063). Opsional selama migrasinya belum dijalankan. */
  dijadwalkan_at?: string | null
  selesai_at?: string | null
}

/** Satu anak di dalam pengajuan tahsin. */
export interface UjianSiswa {
  nama: string
  predikat: 'lulus' | 'mengulang' | null
  /**
   * Level anak ini. Opsional demi data lama — kalau kosong, pakai `level`
   * pada pengajuannya.
   */
  level?: string
  /**
   * Tautan ke baris students (0062). Opsional demi pengajuan lama yang
   * namanya diketik bebas dan tidak bisa dicocokkan lagi.
   *
   * Inilah yang membuat kelulusan bisa masuk ke capaian anaknya: tanpa id,
   * yang tersimpan hanya sebuah nama, dan tidak ada cara mengetahui siswa
   * mana yang naik jilid.
   */
  student_id?: string | null
  /** Kelas saat diajukan — ikut disimpan supaya flyer tidak perlu query ulang. */
  kelas?: string | null
}

export interface UjianTahsin {
  id: string
  unit: UjianUnit
  /** Ada anak QULS di kelompok ini (0105). Opsional selama migrasinya belum dijalankan. */
  is_quls?: boolean
  nama_kelompok: string
  sesi: string
  level: string
  siswa: UjianSiswa[]
  jadwal: string | null
  penguji: string | null
  catatan: string | null
  status: UjianStatus
  created_by_teacher: string | null
  created_by_user: string | null
  created_at: string
  updated_at: string
  /** Diisi trigger (0063). Opsional selama migrasinya belum dijalankan. */
  dijadwalkan_at?: string | null
  selesai_at?: string | null
}

export interface UjianPenguji {
  id: string
  /** Nama yang tercetak di rapor ujian. */
  nama: string
  /** Guru yang ditunjuk entri ini (0054). null = entri warisan belum tertaut. */
  teacher_id: string | null
  created_at: string
  /** Unit & kategori guru terkait — hanya terisi kalau teacher_id ada. */
  unit?: Jenjang | null
  kategori_guru?: KategoriGuru | null
}

/** Guru yang boleh dipilih jadi penguji — isi dropdown pencarian. */
export interface CalonPenguji {
  id: string
  full_name: string
  unit: Jenjang | null
  kategori_guru: KategoriGuru | null
  /** Sudah ada di daftar penguji? Dipakai menandai, bukan menyembunyikan. */
  sudahPenguji: boolean
}

/** Angka ringkas untuk kartu dashboard & badge. */
export interface UjianStats {
  diajukan: number
  dijadwalkan: number
  selesai: number
  total: number
}

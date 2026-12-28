import {
  pgTable, pgEnum, text, uuid, boolean,
  timestamp, integer, date, time, numeric, smallint, primaryKey, jsonb, unique,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import type { FooterLink, FooterUnit, HomeSection } from '@/types'

// ─── Enums ───────────────────────────────────────────────────────────────────
export const userRoleEnum = pgEnum('user_role', [
  'kepala_rq', 'kumik', 'sdm', 'bendahara',
  'koor_ekstra', 'koor_sd', 'koor_smp', 'koor_qulssd',
  'koor_tpait', 'koor_sdjuara', 'koor_sma',
  'humas', 'div_training', 'new_squad',
  'div_quran_bpa', 'div_quran_bpi',
  'bph_sdm', 'bph_keu', 'bph_kur', 'bph_humas', 'kepsek_sd', 'kepsek_smp',
  'admin',
])
export const meetingTypeEnum = pgEnum('meeting_type', [
  'manajemen', 'kumik', 'new_squad', 'koor_sd', 'koor_smp',
  'koor_x_sd', 'koor_x_smp', 'koor_x_boarding', 'rq_x_quls', 'humas_yayasan',
  'tahsin_rekomendasi', 'quls_sd',
  'koor_tpait', 'koor_sdjuara', 'koor_sma',
])
export const agendaTagEnum = pgEnum('agenda_tag', [
  'keputusan', 'informasi', 'perlu_diskusi', 'tindak_lanjut', 'approval', 'informasi_bph', 'bahas_bph',
])
export const taskPriorityEnum = pgEnum('task_priority', ['low', 'middle', 'high'])
export const taskWeightEnum = pgEnum('task_weight', ['easy', 'medium', 'hard'])
export const taskHorizonEnum = pgEnum('task_horizon', ['pendek', 'panjang'])
export const taskStatusEnum = pgEnum('task_status', ['todo', 'in_progress', 'problem', 'submitted', 'done', 'returned'])
/**
 * Status rincian tugas. Sengaja jauh lebih pendek dari task_status: rincian
 * adalah langkah pengerjaan, bukan penugasan — tidak ada review/verifikasi.
 */
export const subtaskStatusEnum = pgEnum('subtask_status', ['todo', 'in_progress', 'done'])
export const taskProblemTypeEnum = pgEnum('task_problem_type', ['bottleneck', 'blocked', 'wip_limit', 'others'])
/** Jenis peristiwa di task_history — memisahkan sunting/hapus dari ubah status. */
export const taskHistoryActionEnum = pgEnum('task_history_action', ['status', 'edited', 'deleted', 'restored', 'dependency_added', 'dependency_removed'])
/** Irama pengulangan tugas rutin (0043; semesteran & tahunan ditambah 0060). */
export const routineCadenceEnum = pgEnum('routine_cadence', [
  'pekanan', 'bulanan', 'semesteran', 'tahunan',
])
/** Hasil pelaksanaan tugas rutin pada satu periode (0060). */
export const routineOutcomeEnum = pgEnum('routine_outcome', ['terlaksana', 'tidak_terlaksana'])
export const taskSourceEnum = pgEnum('task_source', ['rapat', 'mandiri', 'home_publik', 'humas_request'])
export const contentRequestTypeEnum = pgEnum('content_request_type', [
  'flyer_ujian', 'flyer_lain', 'video', 'lain_lain',
])
export const contentPriorityEnum = pgEnum('content_priority', ['low', 'medium', 'high'])
export const contentStatusEnum = pgEnum('content_status', ['requested', 'on_process', 'finish'])
export const publicPostTypeEnum = pgEnum('public_post_type', ['pengumuman', 'tugas_guru'])
/** Status urgensi pengumuman — ditentukan penulis, bukan disimpulkan dari tanggal. */
export const postPriorityEnum = pgEnum('post_priority', ['penting', 'info', 'pengingat'])
export const postIconEnum = pgEnum('post_icon', ['info', 'pengumuman', 'pengingat', 'tugas'])
export const publicTargetEnum = pgEnum('public_target', ['all', 'sd', 'smp'])
export const academicSemesterEnum = pgEnum('academic_semester', ['ganjil', 'genap'])
/** Jenis kepegawaian guru, selaras dengan pos gaji di laporan keuangan. */
export const gukarKindEnum = pgEnum('gukar_kind', ['guru', 'karyawan'])
export const gukarStatusPegawaiEnum = pgEnum('gukar_status_pegawai', [
  'tetap', 'calon_tetap', 'kontrak',
])
export const teacherEmploymentEnum = pgEnum('teacher_employment', [
  'tetap_yayasan', 'kontrak_yayasan', 'kontrak_rq',
])

// ─── Tables ──────────────────────────────────────────────────────────────────
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: text('username').unique().notNull(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  display_name: text('display_name').notNull(),
  email: text('email'),
  can_change_password: boolean('can_change_password').default(true),
  /** Kapan dropdown notifikasi terakhir dibuka — mengendalikan badge lonceng. */
  notifications_seen_at: timestamp('notifications_seen_at', { withTimezone: true }),
  /** Kapan halaman kelola pengajuan ujian terakhir dibuka — mengendalikan badge "pengajuan baru". */
  ujian_seen_at: timestamp('ujian_seen_at', { withTimezone: true }),

  // ── Profil pengurus (semua role kecuali new_squad) ──────────────
  /** 'ust' | 'usth' — menentukan sapaan "Ust." atau "Usth." */
  sapaan: text('sapaan'),
  nickname: text('nickname'),
  full_name: text('full_name'),
  nip: text('nip'),
  birth_place: text('birth_place'),
  birth_date: date('birth_date'),
  current_amanah: text('current_amanah'),
  /** SD | SMP | SMA | S1 | S2 | S3 — jenjang tertinggi, turunan education_history. */
  education_level: text('education_level'),
  /** [{ level, institution, major, graduation_year }] — urut dari jenjang terendah. */
  education_history: jsonb('education_history'),
  photo_url: text('photo_url'),
  /** { x, y, zoom } — posisi foto di dalam lingkaran, lihat lib/profil/foto.ts. */
  photo_focus: jsonb('photo_focus'),
  /**
   * Gambar tanda tangan, diunggah sekali di halaman profil (0050).
   *
   * Yang dibubuhkan ke rapor KPI adalah SALINAN url ini pada saat
   * menandatangani, bukan acuan ke kolom ini — supaya mengganti gambarnya
   * tidak ikut mengubah tanda tangan di rapor-rapor yang sudah terbit.
   */
  signature_path: text('signature_path'),
  /** { x, y, zoom } — penataan di dalam kotak TTD, sebentuk photo_focus. */
  signature_focus: jsonb('signature_focus'),
  /** [{ name, institution }] — lembaga kosong = belum tersertifikasi (0042). */
  quran_competencies: jsonb('quran_competencies'),
  /** [{ name, institution }] — kompetensi di luar Al-Qur'an (0042). */
  other_competencies: jsonb('other_competencies'),
  /** Nama ijazah/sanad yang dimiliki, tanpa tahun (0042). */
  ijazah_sanad: text('ijazah_sanad').array(),
  /** [{ name, year, organizer }] */
  trainings: jsonb('trainings'),
  /** [{ position, period }] */
  amanah_history: jsonb('amanah_history'),
  /** [{ name, year }] */
  awards: jsonb('awards'),

  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const meetings = pgTable('meetings', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: meetingTypeEnum('type').notNull(),
  subject: text('subject').notNull(),
  date: date('date').notNull(),
  start_time: time('start_time'),
  end_time: time('end_time'),
  location: text('location'),
  mc: text('mc'),
  notulis: text('notulis'),
  participants: text('participants').array(),
  /** Nama peserta yang izin (0089); participants = yang hadir. */
  peserta_izin: text('peserta_izin').array().notNull().default([]),
  created_by: uuid('created_by').references(() => users.id),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
  deleted_by: uuid('deleted_by').references(() => users.id),
})

export const agendaItems = pgTable('agenda_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  meeting_id: uuid('meeting_id').references(() => meetings.id, { onDelete: 'cascade' }),
  order_num: integer('order_num').notNull(),
  tag: agendaTagEnum('tag').notNull(),
  discussion: text('discussion').notNull(),
  follow_up: text('follow_up'),
  // ── Papan Rapat (0077) — kolom yang tidak relevan untuk tag-nya tetap NULL ──
  /** Approval: dicentang notulis bila yang disetujui memerlukan biaya. */
  butuh_biaya: boolean('butuh_biaya').notNull().default(false),
  /** Approval: 'menunggu' | 'disetujui' | 'ditolak'. */
  approval_status: text('approval_status'),
  approval_by: uuid('approval_by').references(() => users.id, { onDelete: 'set null' }),
  approval_at: timestamp('approval_at', { withTimezone: true }),
  /** Rupiah bulat, diisi bendahara untuk approval disetujui yang butuh biaya. */
  biaya: integer('biaya'),
  biaya_catatan: text('biaya_catatan'),
  biaya_by: uuid('biaya_by').references(() => users.id, { onDelete: 'set null' }),
  biaya_at: timestamp('biaya_at', { withTimezone: true }),
  /** Perlu Diskusi Lanjut: ditandai selesai. */
  selesai_by: uuid('selesai_by').references(() => users.id, { onDelete: 'set null' }),
  selesai_at: timestamp('selesai_at', { withTimezone: true }),
  /** Dikeluarkan dari papan aktif; poin notulennya tetap utuh. */
  diarsipkan_by: uuid('diarsipkan_by').references(() => users.id, { onDelete: 'set null' }),
  diarsipkan_at: timestamp('diarsipkan_at', { withTimezone: true }),
  // ── Poin rapat berisi butir (0139) ──
  /** Judul poin rapat; butir berurutan dengan judul sama = satu poin. */
  poin: text('poin'),
  /** Penanggung jawab, teks bebas — boleh orang di luar sistem. */
  pic: text('pic'),
  tenggat: date('tenggat'),
  catatan_tl: text('catatan_tl'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description'),
  source_type: taskSourceEnum('source_type').notNull(),
  /** Rapat asal tugas ini. Dilepas jadi NULL kalau rapatnya dihapus (0031). */
  source_meeting_id: uuid('source_meeting_id').references(() => meetings.id, { onDelete: 'set null' }),
  /** Poin agenda asal tugas ini. Dilepas jadi NULL kalau agendanya ikut terhapus (0032). */
  source_agenda_id: uuid('source_agenda_id').references(() => agendaItems.id, { onDelete: 'set null' }),
  assigned_by: uuid('assigned_by').references(() => users.id),
  assigned_to: uuid('assigned_to').references(() => users.id),
  public_target: publicTargetEnum('public_target'),
  priority: taskPriorityEnum('priority').default('middle'),
  weight: taskWeightEnum('weight').default('medium'),
  horizon: taskHorizonEnum('horizon').default('pendek'),
  /** 'task' | 'assignment' | 'project' (0140). NULL = belum dipilih. */
  jenis: text('jenis'),
  status: taskStatusEnum('status').default('todo'),
  problem_type: taskProblemTypeEnum('problem_type'),
  problem_notes: text('problem_notes'),
  /** Ujung kiri batang Gantt (0041). Kosong = tanggal tugas dibuat. */
  start_date: date('start_date'),
  due_date: date('due_date'),
  return_notes: text('return_notes'),
  /** Hasil kerja & tautan bukti (0141); tautannya disaring lib/tasks/hasil.ts. */
  hasil: text('hasil'),
  hasil_tautan: text('hasil_tautan').array(),
  verified_by: uuid('verified_by').references(() => users.id),
  verified_at: timestamp('verified_at', { withTimezone: true }),
  /**
   * Penanda hapus. Tugas tidak pernah dibuang secara fisik: riwayatnya
   * ON DELETE CASCADE, dan notifikasi diturunkan dari riwayat itu — hard delete
   * akan menghapus notifikasi "tugas dihapus" bersamaan dengan pembuatannya.
   */
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * Relasi "tugas ini menunggu tugas itu" (0071) — finish-to-start saja.
 * task_id = yang menunggu, depends_on_id = yang ditunggu.
 */
export const taskDependencies = pgTable('task_dependencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  task_id: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  depends_on_id: uuid('depends_on_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('task_dependencies_unik').on(t.task_id, t.depends_on_id)])

/** Sprint bulanan RQ (0072) — satu baris per bulan kalender; status diturunkan dari tanggal. */
export const sprints = pgTable('sprints', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Selalu tanggal 1. */
  periode: date('periode').notNull().unique(),
  ditutup_at: timestamp('ditutup_at', { withTimezone: true }),
  ditutup_by: uuid('ditutup_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

/** Sprint Goal, review, dan retrospektif per jabatan (0072). */
export const sprintGoals = pgTable('sprint_goals', {
  id: uuid('id').primaryKey().defaultRandom(),
  sprint_id: uuid('sprint_id').notNull().references(() => sprints.id, { onDelete: 'cascade' }),
  jabatan: userRoleEnum('jabatan').notNull(),
  goal: text('goal').notNull().default(''),
  disahkan_at: timestamp('disahkan_at', { withTimezone: true }),
  disahkan_by: uuid('disahkan_by').references(() => users.id, { onDelete: 'set null' }),
  hasil: text('hasil'),
  catatan_review: text('catatan_review').notNull().default(''),
  retro_baik: text('retro_baik').notNull().default(''),
  retro_hambatan: text('retro_hambatan').notNull().default(''),
  retro_ubah: text('retro_ubah').notNull().default(''),
  updated_by: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('sprint_goals_satu_per_jabatan').on(t.sprint_id, t.jabatan)])

/** Tugas yang disanggupi sebuah jabatan dalam satu sprint (0072). */
export const sprintItems = pgTable('sprint_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  sprint_id: uuid('sprint_id').notNull().references(() => sprints.id, { onDelete: 'cascade' }),
  task_id: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  jabatan: userRoleEnum('jabatan').notNull(),
  poin: smallint('poin').notNull(),
  tengah_sprint: boolean('tengah_sprint').notNull().default(false),
  /** Potret status tugas saat sprint ditutup; NULL = belum ditutup. */
  status_saat_tutup: taskStatusEnum('status_saat_tutup'),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('sprint_items_sekali_per_sprint').on(t.sprint_id, t.task_id)])

/**
 * Rincian sebuah tugas (migrasi 0041) — langkah kecil yang masing-masing boleh
 * punya tanggal mulai & tenggat sendiri. Inilah sumber batang anak pada Gantt.
 */
export const taskSubtasks = pgTable('task_subtasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  task_id: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  /** Urutan tampil — bukan diturunkan dari tanggal; rincian boleh tak bertanggal. */
  order_num: integer('order_num').notNull().default(0),
  start_date: date('start_date'),
  due_date: date('due_date'),
  status: subtaskStatusEnum('status').notNull().default('todo'),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  completed_at: timestamp('completed_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const taskSubtasksRelations = relations(taskSubtasks, ({ one }) => ({
  task: one(tasks, { fields: [taskSubtasks.task_id], references: [tasks.id] }),
  creator: one(users, { fields: [taskSubtasks.created_by], references: [users.id] }),
}))

export const taskHistory = pgTable('task_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  task_id: uuid('task_id').references(() => tasks.id, { onDelete: 'cascade' }),
  changed_by: uuid('changed_by').references(() => users.id),
  old_status: taskStatusEnum('old_status'),
  new_status: taskStatusEnum('new_status').notNull(),
  /**
   * Jenis peristiwa, terpisah dari status. new_status NOT NULL dan bertipe
   * task_status, jadi "disunting"/"dihapus" tidak bisa dititipkan di sana tanpa
   * mengotori kolom kanban — pada kedua aksi itu new_status diisi status tugas
   * saat itu dan kolom inilah yang menerangkan maksudnya.
   */
  action: taskHistoryActionEnum('action').notNull().default('status'),
  notes: text('notes'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/**
 * Item notifikasi yang sudah diklik pengguna. Notifikasinya sendiri diturunkan
 * dari task_history, jadi tabel ini hanya menyimpan status bacanya.
 */
export const notificationReads = pgTable('notification_reads', {
  user_id: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  history_id: uuid('history_id').notNull().references(() => taskHistory.id, { onDelete: 'cascade' }),
  read_at: timestamp('read_at', { withTimezone: true }).defaultNow(),
}, (t) => [primaryKey({ columns: [t.user_id, t.history_id] })])

/**
 * Tugas rutin milik seorang pengurus (migrasi 0043) — pekerjaan yang berulang
 * tiap pekan atau tiap bulan. Bukan baris tasks: tidak masuk papan kanban,
 * tidak didelegasikan, tidak diverifikasi siapa pun.
 */
export const routineTasks = pgTable('routine_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  owner_id: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  cadence: routineCadenceEnum('cadence').notNull(),
  order_num: integer('order_num').notNull().default(0),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * Satu baris per (tugas rutin, periode) yang sudah dicentang.
 *
 * Kunci primer gabungan membuat mencentang tahan diulang dan membatalkan
 * centang cukup DELETE — lihat migrasi 0043 untuk alasan lengkapnya.
 */
export const routineTaskChecks = pgTable('routine_task_checks', {
  task_id: uuid('task_id').notNull().references(() => routineTasks.id, { onDelete: 'cascade' }),
  /** '2026-W36', '2026-08', '2026-S1', '2026-TA' — lihat lib/rutin/periode.ts. */
  period: text('period').notNull(),
  /**
   * Sejak 0060 adanya baris berarti "sudah dilaporkan", bukan lagi "sudah
   * selesai"; yang menjawab selesai/tidak adalah kolom ini.
   */
  outcome: routineOutcomeEnum('outcome').notNull().default('terlaksana'),
  /** Wajib terisi saat tidak_terlaksana, wajib NULL saat terlaksana — CHECK di 0060. */
  reason: text('reason'),
  checked_by: uuid('checked_by').references(() => users.id, { onDelete: 'set null' }),
  checked_at: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  /** 'selesai' | 'menunggu' | 'ditolak' — konfirmasi rekan pada tugas bersama (0073). */
  konfirmasi: text('konfirmasi').notNull().default('selesai'),
}, (t) => [primaryKey({ columns: [t.task_id, t.period] })])

/** Pengurus yang diajak mengerjakan sebuah tugas rutin (0073). */
export const routineTaskMembers = pgTable('routine_task_members', {
  task_id: uuid('task_id').notNull().references(() => routineTasks.id, { onDelete: 'cascade' }),
  user_id: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** 'menunggu' | 'diterima' | 'ditolak' */
  status: text('status').notNull().default('menunggu'),
  invited_by: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
  responded_at: timestamp('responded_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.task_id, t.user_id] })])

/** Keputusan tiap rekan atas laporan terlaksana sebuah tugas bersama (0073). */
export const routineCheckKonfirmasi = pgTable('routine_check_konfirmasi', {
  task_id: uuid('task_id').notNull(),
  period: text('period').notNull(),
  user_id: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** 'setuju' | 'tolak' */
  keputusan: text('keputusan').notNull(),
  decided_at: timestamp('decided_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.task_id, t.period, t.user_id] })])

export const routineTasksRelations = relations(routineTasks, ({ one, many }) => ({
  owner: one(users, { fields: [routineTasks.owner_id], references: [users.id] }),
  checks: many(routineTaskChecks),
}))

export const routineTaskChecksRelations = relations(routineTaskChecks, ({ one }) => ({
  task: one(routineTasks, { fields: [routineTaskChecks.task_id], references: [routineTasks.id] }),
  checker: one(users, { fields: [routineTaskChecks.checked_by], references: [users.id] }),
}))

export const publicPosts = pgTable('public_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: publicPostTypeEnum('type').notNull(),
  target: publicTargetEnum('target').notNull().default('all'),
  title: text('title').notNull(),
  content: text('content').notNull(),
  due_date: date('due_date'),
  priority: postPriorityEnum('priority').notNull().default('info'),
  /** Null = post lama pra-0030; ikonnya diturunkan di lib/home/post-icons.ts. */
  icon: postIconEnum('icon'),
  created_by: uuid('created_by').references(() => users.id),
  is_active: boolean('is_active').default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const contentRequests = pgTable('content_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  request_type: contentRequestTypeEnum('request_type').notNull(),
  description: text('description').notNull(),
  requested_by: uuid('requested_by').references(() => users.id),
  requested_date: date('requested_date').notNull(),
  priority: contentPriorityEnum('priority'),
  status: contentStatusEnum('status').default('requested'),
  finished_by: uuid('finished_by').references(() => users.id),
  finished_at: timestamp('finished_at', { withTimezone: true }),
  /** Tugas pemegang kemajuan request ini (0033). Status diturunkan dari sana. */
  task_id: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const privateNotes = pgTable('private_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: uuid('user_id').references(() => users.id),
  title: text('title').notNull(),
  content: text('content').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const newsArticles = pgTable('news_articles', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  excerpt: text('excerpt'),
  thumbnail_url: text('thumbnail_url'),
  category: text('category'),
  type: text('type').default('berita').notNull(),
  author_id: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  is_active: boolean('is_active').default(true).notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// ─── Relations ────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  created_meetings: many(meetings, { relationName: 'creator' }),
  assigned_tasks: many(tasks, { relationName: 'assignee' }),
  created_tasks: many(tasks, { relationName: 'assigner' }),
  task_history: many(taskHistory),
  public_posts: many(publicPosts),
  content_requests: many(contentRequests),
  private_notes: many(privateNotes),
}))

export const meetingsRelations = relations(meetings, ({ one, many }) => ({
  creator: one(users, { fields: [meetings.created_by], references: [users.id], relationName: 'creator' }),
  agenda_items: many(agendaItems),
}))

export const agendaItemsRelations = relations(agendaItems, ({ one }) => ({
  meeting: one(meetings, { fields: [agendaItems.meeting_id], references: [meetings.id] }),
}))

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  assignee: one(users, { fields: [tasks.assigned_to], references: [users.id], relationName: 'assignee' }),
  assigner: one(users, { fields: [tasks.assigned_by], references: [users.id], relationName: 'assigner' }),
  history: many(taskHistory),
  subtasks: many(taskSubtasks),
}))

export const taskHistoryRelations = relations(taskHistory, ({ one }) => ({
  task: one(tasks, { fields: [taskHistory.task_id], references: [tasks.id] }),
  changer: one(users, { fields: [taskHistory.changed_by], references: [users.id] }),
}))

export const publicPostsRelations = relations(publicPosts, ({ one }) => ({
  creator: one(users, { fields: [publicPosts.created_by], references: [users.id] }),
}))

export const contentRequestsRelations = relations(contentRequests, ({ one }) => ({
  requester: one(users, { fields: [contentRequests.requested_by], references: [users.id] }),
  finisher: one(users, { fields: [contentRequests.finished_by], references: [users.id] }),
}))

export const privateNotesRelations = relations(privateNotes, ({ one }) => ({
  user: one(users, { fields: [privateNotes.user_id], references: [users.id] }),
}))

export const newsArticlesRelations = relations(newsArticles, ({ one }) => ({
  author: one(users, { fields: [newsArticles.author_id], references: [users.id] }),
}))

// ─── task_comments (migration 0005) ──────────────────────────────────────────
export const taskComments = pgTable('task_comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  task_id: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  author_id: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  mentions: uuid('mentions').array(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const taskCommentsRelations = relations(taskComments, ({ one }) => ({
  task: one(tasks, { fields: [taskComments.task_id], references: [tasks.id] }),
  author: one(users, { fields: [taskComments.author_id], references: [users.id] }),
}))

// ─── Domain guru / tahsin-tahfidz (migrations 0004, 0006, 0006a, 0007) ───────
// Sebelumnya hanya diakses lewat raw Supabase client (lib/supabase/server.ts),
// tanpa lapisan tipe Drizzle. Ditambahkan di sini murni untuk mencocokkan
// lib/db/schema.ts dengan kondisi live DB — kode aplikasi yang sudah ada
// (app/actions/teachers.ts, students.ts, halaqoh.ts, setoran.ts) TETAP pakai
// Supabase client, tidak diubah. Kolom & FK diverifikasi lewat introspeksi
// OpenAPI Supabase + isi asli file migrasi 0004/0006/0007.
/**
 * Siklus hidup satu lembar rapor KPI (0050).
 *
 *   draft → diajukan → terbit → (ttd guru | banding) → selesai
 *              ↑ dikembalikan ┘
 *
 * Tanpa status, tidak ada cara membedakan "SDM masih mengetik" dari "sudah
 * diserahkan kepada guru dan ditandatangani" — dan seluruh alur pengesahan
 * bergantung pada perbedaan itu.
 */
export const kpiRaporStatusEnum = pgEnum('kpi_rapor_status', [
  'draft', 'diajukan', 'dikembalikan', 'terbit', 'banding', 'selesai',
])
/**
 * Kenapa rapor menjadi final.
 *
 * Dibedakan karena "guru menandatangani" dan "masa banding habis tanpa guru
 * menanggapi" bukan hal yang sama. Laporan yang menyebut keduanya "disetujui"
 * mengklaim persetujuan yang tidak pernah diberikan siapa pun.
 */
export const kpiSelesaiSebabEnum = pgEnum('kpi_selesai_sebab', [
  'ttd_guru', 'lewat_tenggat', 'putusan_final',
])
export const kpiBandingStatusEnum = pgEnum('kpi_banding_status', [
  'diajukan', 'diterima', 'diterima_sebagian', 'ditolak', 'kedaluwarsa',
])
export const kpiRiwayatAksiEnum = pgEnum('kpi_riwayat_aksi', [
  'diajukan', 'dikembalikan', 'terbit', 'ttd_guru',
  'banding_diajukan', 'banding_diputus', 'banding_eskalasi',
  'direset', 'final_tenggat',
])

export const genderEnum = pgEnum('gender', ['L', 'P'])
export const jenjangEnum = pgEnum('jenjang', ['paud', 'sd', 'smp', 'sma', 'sd_juara'])

/**
 * Kepada siapa seorang guru bertanggung jawab — bukan di mana ia mengajar.
 *
 * Terpisah dari `unit` dengan sengaja (0052). `unit` menjawab satuan
 * pendidikan mana yang rubrik KPI-nya berlaku; yang ini menjawab siapa yang
 * mengesahkan rapornya. Guru lintas yayasan membuktikan keduanya berbeda: ia
 * bisa mengajar di SD sambil tidak berada di bawah Koor SD.
 */
export const lingkupPenugasanEnum = pgEnum('lingkup_penugasan', ['unit', 'yayasan'])

/**
 * Rombongan guru Qur'an (0053) — pertanyaan ketiga, di samping `unit` dan
 * `lingkup_penugasan`.
 *
 * Bukan tempat mengajar melainkan siapa yang membawahi: Guru RQ dan Guru QULS SD
 * bisa berdiri di kelas QULS SD yang sama, sama-sama ber-unit 'sd' dan
 * berlingkup 'unit'. Guru QULS SMP tidak punya nilainya sendiri — mereka guru RQ
 * yang sedang ditugaskan ke SMP.
 */
export const kategoriGuruEnum = pgEnum('kategori_guru', [
  'guru_rq', 'guru_quls_sd', 'musyrif_smp', 'guru_tpait', 'guru_sd_juara', 'guru_sma',
])
export const tahsinStatusEnum = pgEnum('tahsin_status', ['lulus', 'ulang', 'lanjut'])
/**
 * Hasil satu materi hafalan pada satu setoran (Gharib/Tajwid UMMI).
 * 'lanjut' memisahkan "materinya belum selesai dibahas" dari "sudah utuh
 * tapi belum lancar" — dua keadaan yang nasib pertemuan berikutnya berbeda.
 */
export const materiHasilEnum = pgEnum('materi_hasil', ['ulang', 'lanjut', 'lulus'])
export const tahfidzKindEnum = pgEnum('tahfidz_kind', [
  'hafalan_baru', 'murojaah', 'ziyadah', 'murojaah_baru', 'murojaah_lama', 'tasmi',
])

export const teachers = pgTable('teachers', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: text('username').notNull(),
  password_hash: text('password_hash').notNull(),
  full_name: text('full_name').notNull(),
  nip: text('nip'),
  email: text('email'),
  phone: text('phone'),
  photo_url: text('photo_url'),
  /** { x, y, zoom } — posisi foto di dalam lingkaran, lihat lib/profil/foto.ts. */
  photo_focus: jsonb('photo_focus'),
  /** Gambar tanda tangan guru — dibubuhkan ke rapor KPI-nya sendiri (0050). */
  signature_path: text('signature_path'),
  signature_focus: jsonb('signature_focus'),
  is_active: boolean('is_active').default(true),
  // Profil publik — dikelola Humas, tampil di /profil-guru
  public_title: text('public_title'),
  public_bio: text('public_bio'),
  is_public: boolean('is_public').default(false),
  display_order: integer('display_order').default(0),
  can_change_password: boolean('can_change_password').default(true),
  /** TMT — terhitung mulai tanggal bertugas. Default dilepas di 0044. */
  joined_at: date('joined_at'),
  /** Unit penempatan: sd = SDIT LHI, smp = SMPIT LHI, sd_juara = SD LHI Juara. */
  unit: jenjangEnum('unit'),
  /**
   * Lingkup penugasan (0052). 'yayasan' = lintas unit, rapor KPI-nya disahkan
   * Kepala RQ dan bukan koordinator unit mana pun.
   */
  lingkup_penugasan: lingkupPenugasanEnum('lingkup_penugasan').notNull().default('unit'),
  /**
   * Rombongan guru (0053). NULL = belum ditetapkan SDM — sengaja tanpa default,
   * sebab tidak ada nilai bawaan yang benar untuk baris lama.
   */
  kategori_guru: kategoriGuruEnum('kategori_guru'),
  /**
   * Ditunjuk koordinator unitnya sebagai pembina gukar (0106). Hanya dibaca
   * untuk guru TPAIT & SMA — lihat canDoGukarPembinaan.
   */
  pembina_gukar: boolean('pembina_gukar').notNull().default(false),
  /** Jenis kepegawaian — menentukan pos gaji & apakah kontraknya bisa habis. */
  employment_type: teacherEmploymentEnum('employment_type'),
  contract_start: date('contract_start'),
  /** Hari terakhir kontrak berlaku. NULL = tidak pernah kedaluwarsa. */
  contract_end: date('contract_end'),
  /** Penanda hapus lunak — lihat drizzle/0020_teacher_soft_delete. */
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
  // ── Profil guru (0044) — bentuknya sama persis dengan kolom sejenis di
  // users, supaya satu komponen form melayani pengurus maupun guru.
  sapaan: text('sapaan'),
  nickname: text('nickname'),
  birth_place: text('birth_place'),
  birth_date: date('birth_date'),
  education_level: text('education_level'),
  education_history: jsonb('education_history'),
  quran_competencies: jsonb('quran_competencies'),
  other_competencies: jsonb('other_competencies'),
  ijazah_sanad: text('ijazah_sanad').array(),
  trainings: jsonb('trainings'),
  amanah_history: jsonb('amanah_history'),
  awards: jsonb('awards'),

  /** Kapan beranda Portal Guru terakhir dibuka — mengendalikan lencana pengumuman (0049). */
  announcements_seen_at: timestamp('announcements_seen_at', { withTimezone: true }),
  linked_user_id: uuid('linked_user_id').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * Karyawan RQ — pegawai yang bukan guru Qur’an.
 *
 * Tabel sendiri, bukan penanda di teachers: karyawan tidak mengampu halaqoh,
 * tidak menyetor hafalan, tidak dinilai KPI, dan tidak punya unit penugasan.
 * Menumpangkannya di teachers berarti setiap kueri guru harus ingat
 * menyaringnya — dan yang lupa tidak akan gagal, hanya diam-diam salah hitung.
 *
 * Kolom profilnya sengaja sebentuk dengan teachers dan users supaya satu
 * komponen form melayani ketiganya. Lihat drizzle/0048.
 */
export const employees = pgTable('employees', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: text('username').notNull(),
  password_hash: text('password_hash').notNull(),
  full_name: text('full_name').notNull(),
  /** Posisi kerja, mis. 'Bendahara'. Bukan amanah pengurus — itu turunan role. */
  jabatan: text('jabatan'),
  nip: text('nip'),
  email: text('email'),
  phone: text('phone'),
  photo_url: text('photo_url'),
  photo_focus: jsonb('photo_focus'),
  is_active: boolean('is_active').default(true),
  can_change_password: boolean('can_change_password').default(true),
  employment_type: teacherEmploymentEnum('employment_type'),
  joined_at: date('joined_at'),
  contract_start: date('contract_start'),
  contract_end: date('contract_end'),
  /** Penanda hapus lunak, sejalan dengan teachers. */
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
  sapaan: text('sapaan'),
  nickname: text('nickname'),
  birth_place: text('birth_place'),
  birth_date: date('birth_date'),
  education_level: text('education_level'),
  education_history: jsonb('education_history'),
  quran_competencies: jsonb('quran_competencies'),
  other_competencies: jsonb('other_competencies'),
  ijazah_sanad: text('ijazah_sanad').array(),
  trainings: jsonb('trainings'),
  amanah_history: jsonb('amanah_history'),
  awards: jsonb('awards'),
  /** Kursi pengurus yang diduduki — sejalan dengan teachers.linked_user_id. */
  linked_user_id: uuid('linked_user_id').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const halaqoh = pgTable('halaqoh', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  jenjang: jenjangEnum('jenjang').notNull(),
  /** Program pemilik kelompok, mis. 'quls'. NULL = reguler — lihat drizzle/0038. */
  program: text('program'),
  /** Semester pemilik halaqoh ini — pengacakan tiap semester membuat baris baru. */
  term_id: uuid('term_id'),
  wali_teacher_id: uuid('wali_teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  /** Sesi belajar 1-3, ditentukan tingkat kelas anggotanya. Jamnya di lib/rq/sesi.ts. */
  sesi: smallint('sesi'),
  /** Ruang/lokasi belajar -- atribut, bukan bagian dari nama halaqoh. */
  tempat: text('tempat').notNull().default(''),
  schedule_note: text('schedule_note'),
  is_active: boolean('is_active').default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const halaqohTeachers = pgTable('halaqoh_teachers', {
  halaqoh_id: uuid('halaqoh_id').notNull().references(() => halaqoh.id, { onDelete: 'cascade' }),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'cascade' }),
  role: text('role').default('pengampu'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (t) => [primaryKey({ columns: [t.halaqoh_id, t.teacher_id] })])

export const tahsinMethods = pgTable('tahsin_methods', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  description: text('description'),
  is_active: boolean('is_active').default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const jilidLevels = pgTable('jilid_levels', {
  id: uuid('id').primaryKey().defaultRandom(),
  method_id: uuid('method_id').notNull().references(() => tahsinMethods.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  order_num: integer('order_num').notNull(),
  total_pages: integer('total_pages'),
  is_quran: boolean('is_quran').default(false),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  is_terminal: boolean('is_terminal').default(false).notNull(),
  /**
   * Tahap ini ikut mencatat bacaan mushaf. Berbeda dari is_quran: Gharib &
   * Tajwid UMMI punya bukunya sendiri (is_quran false) tapi anaknya tetap
   * membaca Al-Qur'an di periode yang sama.
   */
  baca_quran: boolean('baca_quran').default(false).notNull(),
})

export const suratMaster = pgTable('surat_master', {
  id: integer('id').primaryKey(),
  name_arabic: text('name_arabic').notNull(),
  name_latin: text('name_latin').notNull(),
  name_id: text('name_id').notNull(),
  total_ayat: integer('total_ayat').notNull(),
  juz_start: integer('juz_start').notNull(),
  juz_end: integer('juz_end').notNull(),
  is_makkiyah: boolean('is_makkiyah').notNull(),
})

export const students = pgTable('students', {
  id: uuid('id').primaryKey().defaultRandom(),
  nis: text('nis'),
  full_name: text('full_name').notNull(),
  gender: genderEnum('gender'),
  birth_date: date('birth_date'),
  photo_url: text('photo_url'),
  jenjang: jenjangEnum('jenjang').notNull(),
  kelas: text('kelas'),
  program: text('program'),
  /** Titik berangkat anak pada semester berjalan, mis. 'Jilid 1 hal 1'. */
  level_awal: text('level_awal').notNull().default(''),
  halaqoh_id: uuid('halaqoh_id').references(() => halaqoh.id, { onDelete: 'set null' }),
  wali_name: text('wali_name'),
  wali_phone: text('wali_phone'),
  wali_email: text('wali_email'),
  current_method_id: uuid('current_method_id').references(() => tahsinMethods.id, { onDelete: 'set null' }),
  current_jilid_id: uuid('current_jilid_id').references(() => jilidLevels.id, { onDelete: 'set null' }),
  current_jilid_page: integer('current_jilid_page'),
  /**
   * Posisi bacaan mushaf — terpisah dari halaman buku di atas, sebab anak
   * Gharib/Tajwid menjalani keduanya sekaligus (lihat migrasi 0066).
   */
  current_quran_halaman: integer('current_quran_halaman'),
  current_quran_surat_id: integer('current_quran_surat_id').references(() => suratMaster.id, { onDelete: 'set null' }),
  current_quran_ayat: integer('current_quran_ayat'),
  /** Lulusan SD LHI — menentukan rencana target SMPIT internal/eksternal (0070). */
  asal_sd_lhi: boolean('asal_sd_lhi').notNull().default(false),
  is_active: boolean('is_active').default(true),
  enrolled_at: date('enrolled_at').defaultNow(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const tahsinLogs = pgTable('tahsin_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'restrict' }),
  halaqoh_id: uuid('halaqoh_id').references(() => halaqoh.id, { onDelete: 'set null' }),
  setoran_date: date('setoran_date').defaultNow(),
  method_id: uuid('method_id').references(() => tahsinMethods.id, { onDelete: 'set null' }),
  jilid_id: uuid('jilid_id').references(() => jilidLevels.id, { onDelete: 'set null' }),
  /** Halaman BUKU (Jilid/Gharib/Tajwid). Tahap mushaf memakai quran_halaman. */
  halaman: integer('halaman'),
  /** Bacaan mushaf pada setoran ini. */
  quran_halaman: integer('quran_halaman'),
  quran_surat_id: integer('quran_surat_id').references(() => suratMaster.id, { onDelete: 'set null' }),
  quran_ayat_dari: integer('quran_ayat_dari'),
  quran_ayat_ke: integer('quran_ayat_ke'),
  baris_dari: integer('baris_dari'),
  baris_ke: integer('baris_ke'),
  nilai_fashohah: numeric('nilai_fashohah', { precision: 2, scale: 1 }),
  nilai_tajwid: numeric('nilai_tajwid', { precision: 2, scale: 1 }),
  /** Rubrik yang dipakai formulir sekarang -- skala 0-100. */
  nilai_tahsin: numeric('nilai_tahsin', { precision: 5, scale: 2 }),
  nilai_sikap: numeric('nilai_sikap', { precision: 5, scale: 2 }),
  nilai_kelancaran: numeric('nilai_kelancaran', { precision: 2, scale: 1 }),
  status: tahsinStatusEnum('status').default('lulus'),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/**
 * Daftar materi hafalan sebuah buku tahsin — Gharib & Tajwid UMMI (migrasi 0067).
 *
 * Buku ini disetor per MATERI, bukan per halaman: satu halaman memuat beberapa
 * materi dan bisa memakan beberapa pertemuan, jadi nomor halaman saja tidak
 * bisa membedakan pertemuan keempat dari yang pertama.
 */
export const tahsinMateri = pgTable('tahsin_materi', {
  id: uuid('id').primaryKey().defaultRandom(),
  jilid_id: uuid('jilid_id').notNull().references(() => jilidLevels.id, { onDelete: 'cascade' }),
  /** Urutan materi di buku, 1-based. */
  nomor: smallint('nomor').notNull(),
  /** Halaman buku tempat materi ini berada; beberapa materi bisa sehalaman. */
  halaman: smallint('halaman').notNull(),
  /** Teks Arab (Gharib) atau nama kaidah (Tajwid). */
  nama: text('nama').notNull(),
  keterangan: text('keterangan'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

/** Materi yang disetor pada satu setoran, dengan status hafal per materi. */
export const tahsinLogMateri = pgTable('tahsin_log_materi', {
  id: uuid('id').primaryKey().defaultRandom(),
  log_id: uuid('log_id').notNull().references(() => tahsinLogs.id, { onDelete: 'cascade' }),
  /** Didenormalisasi: progres anak dibaca jauh lebih sering daripada isi setoran. */
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  materi_id: uuid('materi_id').notNull().references(() => tahsinMateri.id, { onDelete: 'restrict' }),
  /** Hanya 'lulus' yang menambah progres; dua sisanya menandai materi berjalan. */
  hasil: materiHasilEnum('hasil').notNull().default('lulus'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const tahfidzLogs = pgTable('tahfidz_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'restrict' }),
  halaqoh_id: uuid('halaqoh_id').references(() => halaqoh.id, { onDelete: 'set null' }),
  setoran_date: date('setoran_date').defaultNow(),
  kind: tahfidzKindEnum('kind').default('hafalan_baru').notNull(),
  surat_id: integer('surat_id').notNull().references(() => suratMaster.id, { onDelete: 'restrict' }),
  ayat_dari: integer('ayat_dari'),
  /** Surat akhir muroja'ah lintas surat (0076); null = satu surat. */
  surat_ke_id: integer('surat_ke_id').references(() => suratMaster.id, { onDelete: 'restrict' }),
  ayat_ke: integer('ayat_ke'),
  nilai_fashohah: numeric('nilai_fashohah', { precision: 2, scale: 1 }),
  nilai_tajwid: numeric('nilai_tajwid', { precision: 2, scale: 1 }),
  /** Rubrik yang dipakai formulir sekarang -- skala 0-100. */
  nilai_tahfidz: numeric('nilai_tahfidz', { precision: 5, scale: 2 }),
  nilai_sikap: numeric('nilai_sikap', { precision: 5, scale: 2 }),
  nilai_kelancaran: numeric('nilai_kelancaran', { precision: 2, scale: 1 }),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/** Salinan setoran yang ditimpa setoran lain di hari yang sama (0074). */
export const setoranArsip = pgTable('setoran_arsip', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** 'tahsin' | 'tahfidz' */
  jenis: text('jenis').notNull(),
  log_id: uuid('log_id').notNull(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  setoran_date: date('setoran_date').notNull(),
  kind: text('kind'),
  data: jsonb('data').notNull(),
  materi: jsonb('materi'),
  diganti_oleh: uuid('diganti_oleh'),
  diarsipkan_oleh: uuid('diarsipkan_oleh').references(() => teachers.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const tasmiLogs = pgTable('tasmi_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'restrict' }),
  halaqoh_id: uuid('halaqoh_id').references(() => halaqoh.id, { onDelete: 'set null' }),
  setoran_date: date('setoran_date').defaultNow(),
  scope_juz: smallint('scope_juz').notNull(),
  juz_from: integer('juz_from').notNull(),
  juz_to: integer('juz_to').notNull(),
  nilai_fashohah: numeric('nilai_fashohah', { precision: 2, scale: 1 }),
  nilai_tajwid: numeric('nilai_tajwid', { precision: 2, scale: 1 }),
  nilai_kelancaran: numeric('nilai_kelancaran', { precision: 2, scale: 1 }),
  status: tahsinStatusEnum('status').default('lulus'),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const juzProgress = pgTable('juz_progress', {
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  juz_number: integer('juz_number').notNull(),
  ayat_hafal: integer('ayat_hafal').default(0).notNull(),
  last_setoran_at: timestamp('last_setoran_at', { withTimezone: true }),
  mutqin: boolean('mutqin').default(false).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (t) => [primaryKey({ columns: [t.student_id, t.juz_number] })])

export const jilidPromotions = pgTable('jilid_promotions', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  from_jilid_id: uuid('from_jilid_id').references(() => jilidLevels.id, { onDelete: 'set null' }),
  to_jilid_id: uuid('to_jilid_id').notNull().references(() => jilidLevels.id, { onDelete: 'restrict' }),
  promoted_by: uuid('promoted_by').references(() => teachers.id, { onDelete: 'set null' }),
  promotion_date: date('promotion_date').defaultNow(),
  exam_score: numeric('exam_score'),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const juzPromotions = pgTable('juz_promotions', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  juz_number: integer('juz_number').notNull(),
  promoted_by: uuid('promoted_by').references(() => teachers.id, { onDelete: 'set null' }),
  promotion_date: date('promotion_date').defaultNow(),
  exam_score: numeric('exam_score'),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

// ─── Halaman publik (Program & Tentang RQ) ───────────────────────────────────

/**
 * Program RQ. Dulu daftar hardcode di app/program/_data.ts + tabel
 * program_details untuk isinya; sekarang satu tabel yang bisa di-CRUD Humas.
 *
 * `icon` & `accent` disimpan sebagai kunci ('BookOpen', 'emerald'), bukan kelas
 * Tailwind — Tailwind memangkas kelas yang tidak muncul literal di kode, jadi
 * kelas lengkapnya dipetakan di lib/programs/theme.ts.
 */
export const programs = pgTable('programs', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  /** Ringkasan pendek — dipakai di kartu beranda & daftar program. */
  description: text('description').notNull().default(''),
  /** Foto artikel di beranda. Kosong = jatuh ke gradasi + ikon. */
  photo_url: text('photo_url'),
  icon: text('icon').notNull().default('BookOpen'),
  accent: text('accent').notNull().default('emerald'),
  long_description: text('long_description').notNull().default(''),
  curriculum: text('curriculum').notNull().default(''),
  schedule: text('schedule').notNull().default(''),
  target_audience: text('target_audience').notNull().default(''),
  contact_info: text('contact_info').notNull().default(''),
  display_order: integer('display_order').notNull().default(0),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  updated_by: uuid('updated_by').references(() => users.id),
})

/** @deprecated digantikan tabel `programs`. Dipertahankan sampai datanya dicek. */
export const programDetails = pgTable('program_details', {
  slug: text('slug').primaryKey(),
  long_description: text('long_description').default(''),
  curriculum: text('curriculum').default(''),
  schedule: text('schedule').default(''),
  target_audience: text('target_audience').default(''),
  contact_info: text('contact_info').default(''),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  updated_by: uuid('updated_by').references(() => users.id),
})

export const aboutRq = pgTable('about_rq', {
  id: integer('id').primaryKey().default(1),
  vision: text('vision').default(''),
  mission: text('mission').default(''),
  history: text('history').default(''),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  updated_by: uuid('updated_by').references(() => users.id),
})

/**
 * Identitas situs + konfigurasi tampilan beranda publik. Tabel singleton
 * (selalu id = 1) dengan pola yang sama seperti about_rq.
 *
 * `sections` disimpan sebagai jsonb karena urutan seksi ikut ditentukan oleh
 * urutan array — menyimpannya sebagai kolom terpisah akan memaksa migrasi
 * setiap kali ada seksi baru di beranda.
 */
export const siteSettings = pgTable('site_settings', {
  id: integer('id').primaryKey().default(1),
  header_brand: text('header_brand').default(''),
  header_tagline: text('header_tagline').default(''),
  footer_brand: text('footer_brand').default(''),
  footer_brand_sub: text('footer_brand_sub').default(''),
  footer_tagline: text('footer_tagline').default(''),
  footer_units: jsonb('footer_units').$type<FooterUnit[]>().default([]),
  footer_links: jsonb('footer_links').$type<FooterLink[]>().default([]),
  footer_email: text('footer_email').default(''),
  footer_phone: text('footer_phone').default(''),
  footer_hours: text('footer_hours').default(''),
  footer_copyright: text('footer_copyright').default(''),
  sections: jsonb('sections').$type<HomeSection[]>().default([]),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  updated_by: uuid('updated_by').references(() => users.id),
})

// ─── Keuangan Bendahara ──────────────────────────────────────────────────────
//
// Cerminan drizzle dari drizzle/0019_keuangan_bendahara_PASTE_TO_SUPABASE.sql.
// Dua konsep yang menentukan bentuknya (alasan lengkapnya ada di file SQL):
//   • Basis kas — transaksi punya `period` (bulan tagihan) dan `paid_at`
//     (bulan uang diterima). Laporan menjumlah berdasarkan paid_at.
//   • Alokasi dana sumber — satu pengeluaran bisa dibiayai beberapa pos
//     pemasukan, jadi relasinya lewat tabel financeFunding.

export const financeAccountKindEnum = pgEnum('finance_account_kind', ['pemasukan', 'pengeluaran'])
export const financePaymentStatusEnum = pgEnum('finance_payment_status', ['lunas', 'piutang'])

/** Master pos — baris tabel Pemasukan (1.2) & Pengeluaran (1.3) laporan. */
export const financeAccounts = pgTable('finance_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: financeAccountKindEnum('kind').notNull(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  /** Catatan tetap soal pos ini — muncul sebagai bantuan saat input. */
  hint: text('hint').notNull().default(''),
  display_order: integer('display_order').notNull().default(0),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const financeTransactions = pgTable('finance_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  account_id: uuid('account_id').notNull().references(() => financeAccounts.id, { onDelete: 'restrict' }),
  /** Bulan tagihan ini milik siapa — selalu tanggal 1. */
  period: date('period').notNull(),
  /** Rupiah bulat — RQ tidak pernah mencatat sen. */
  amount: integer('amount').notNull(),
  description: text('description').notNull().default(''),
  status: financePaymentStatusEnum('status').notNull().default('lunas'),
  /** Kapan uangnya benar-benar berpindah. Kosong selama masih piutang. */
  paid_at: date('paid_at'),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/** Matriks "Dana Sumber" tabel 1.5: pengeluaran ini dibiayai pos pemasukan apa. */
export const financeFunding = pgTable('finance_funding', {
  id: uuid('id').primaryKey().defaultRandom(),
  transaction_id: uuid('transaction_id').notNull().references(() => financeTransactions.id, { onDelete: 'cascade' }),
  /** Slug pos pemasukan, bukan FK id — kolom matriks laporan lama tetap utuh
   *  walau pos pemasukannya kelak dinonaktifkan. */
  source_slug: text('source_slug').notNull(),
  amount: integer('amount').notNull(),
})

export const financeBudgets = pgTable('finance_budgets', {
  id: uuid('id').primaryKey().defaultRandom(),
  account_id: uuid('account_id').notNull().references(() => financeAccounts.id, { onDelete: 'cascade' }),
  period: date('period').notNull(),
  amount: integer('amount').notNull().default(0),
  updated_by: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/** Buku dana titipan (bab 1.4). Saldo awal disimpan sekali, bukan per bulan. */
export const financeTrustFunds = pgTable('finance_trust_funds', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  opening_balance: integer('opening_balance').notNull().default(0),
  opening_date: date('opening_date').notNull(),
  display_order: integer('display_order').notNull().default(0),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const financeTrustEntries = pgTable('finance_trust_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  fund_id: uuid('fund_id').notNull().references(() => financeTrustFunds.id, { onDelete: 'cascade' }),
  entry_date: date('entry_date').notNull(),
  description: text('description').notNull(),
  /** Bertanda: positif = dana masuk, negatif = dana diambil. */
  amount: integer('amount').notNull(),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/** Rencana pengeluaran program (bab 2.1). period = bulan yang direncanakan. */
export const financeProgramPlans = pgTable('finance_program_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  period: date('period').notNull(),
  name: text('name').notNull(),
  funding_source: text('funding_source').notNull().default(''),
  amount: integer('amount').notNull().default(0),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/** Bagian laporan yang memang harus ditulis manusia (evaluasi, analisis). */
export const financeReportNotes = pgTable('finance_report_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  period: date('period').notNull(),
  section: text('section').notNull(),
  content: text('content').notNull().default(''),
  updated_by: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

// ─── Tahun ajaran, keanggotaan halaqoh, & sesi mengajar ──────────────────────
//
// Cerminan drizzle dari drizzle/0021_tahun_ajaran_halaqoh_sesi.
//
// Intinya menambahkan dimensi waktu pada sisi PENGELOMPOKAN saja. Setoran
// (tahsin_logs / tahfidz_logs) tidak ikut berubah: ia sudah merekam student_id
// beserta guru dan halaqoh saat itu, dan justru itulah yang membuat capaian
// anak selamat dari pergantian guru maupun pengacakan kelompok tiap semester.

export const academicTerms = pgTable('academic_terms', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Label tahun ajaran, mis. '2025/2026'. */
  year_label: text('year_label').notNull(),
  semester: academicSemesterEnum('semester').notNull(),
  start_date: date('start_date').notNull(),
  end_date: date('end_date').notNull(),
  /** Hanya satu baris boleh bernilai true — dijaga index unik parsial. */
  is_current: boolean('is_current').notNull().default(false),
  /**
   * Penanda kenaikan kelas menuju tahun ajaran ini (0055). Sekali terisi,
   * kenaikan ditolak — dijalankan dua kali, anak kelas 1 mendarat di kelas 3
   * dan tidak ada data tersisa untuk memulihkannya.
   */
  kenaikan_at: timestamp('kenaikan_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/**
 * Keanggotaan santri di sebuah halaqoh.
 *
 * Tidak perlu kolom semester: halaqoh sendiri sudah milik satu semester
 * (halaqoh.term_id), jadi keanggotaannya ikut bersemester dengan sendirinya.
 */
export const halaqohMembers = pgTable('halaqoh_members', {
  halaqoh_id: uuid('halaqoh_id').notNull().references(() => halaqoh.id, { onDelete: 'cascade' }),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  joined_at: date('joined_at').notNull(),
  /** Terisi kalau santri pindah halaqoh di tengah semester. */
  left_at: date('left_at'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (t) => [primaryKey({ columns: [t.halaqoh_id, t.student_id] })])

/**
 * Sesi mengajar — jadwal nyata sebuah halaqoh.
 *
 * Sesi menempel pada halaqoh, bukan pada guru: jadwal kelompok relatif tetap
 * sementara pengampunya bisa berganti. Beban mengajar guru OS ("2 sesi" /
 * "3 sesi") dihitung dari sesi seluruh halaqoh yang diampunya.
 */
export const halaqohSessions = pgTable('halaqoh_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  halaqoh_id: uuid('halaqoh_id').notNull().references(() => halaqoh.id, { onDelete: 'cascade' }),
  /** 1 = Senin … 7 = Ahad, mengikuti ISO-8601. */
  day_of_week: smallint('day_of_week').notNull(),
  start_time: time('start_time').notNull(),
  end_time: time('end_time').notNull(),
  note: text('note').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

// ─── Pembinaan Tahsin & Tahfidz Guru dan Karyawan (Gukar) ────────────────────
//
// Cerminan drizzle dari drizzle/0023_gukar_pembinaan.
//
// Modul terpisah dari santri, bukan menumpang tabel students: capaian gukar
// berupa teks bebas ("Syajaroh 1 hal 32", "Ghorib") dan kehadirannya dicatat
// per pekan lalu ditotal per semester — dua hal yang tidak punya padanan di
// mesin setoran santri. Alasan lengkapnya ada di file SQL-nya.

export const gukarGroups = pgTable('gukar_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  term_id: uuid('term_id').notNull().references(() => academicTerms.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  /** Pengampu kelompok. Boleh kosong sampai ditetapkan. */
  pengampu_id: uuid('pengampu_id').references(() => teachers.id, { onDelete: 'set null' }),
  /** Unit apa adanya dari rekap: 'SDIT LHI', 'SMPIT LHI', 'PAUD', 'BPH', … */
  unit: text('unit').notNull().default(''),
  display_order: integer('display_order').notNull().default(0),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/**
 * Peserta pembinaan — disimpan sebagai nama, bukan tautan ke `teachers`.
 * Sebagian besar dari 161 peserta adalah pegawai SIT LHI yang tidak punya
 * akun di sistem ini, dan membuatkan akun hanya demi menjadi peserta akan
 * menghasilkan ratusan akun yang tidak pernah dipakai login.
 */
export const gukarParticipants = pgTable('gukar_participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  group_id: uuid('group_id').notNull().references(() => gukarGroups.id, { onDelete: 'cascade' }),
  full_name: text('full_name').notNull(),
  unit: text('unit').notNull().default(''),
  kind: gukarKindEnum('kind'),
  level_awal: text('level_awal').notNull().default(''),
  /** Status kepegawaian — dasar tiga kelompok tindak lanjut bab 06 laporan SDM. */
  status_pegawai: gukarStatusPegawaiEnum('status_pegawai'),
  /** Kunci baris STANDAR_PERAN di lib/rq/gukar-standar.ts, mis. 'guru_kelas'. */
  kategori_peran: text('kategori_peran').notNull().default(''),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/** Satu baris per peserta per bulan: capaian akhir bulan + kehadiran pekanan. */
export const gukarMonthly = pgTable('gukar_monthly', {
  id: uuid('id').primaryKey().defaultRandom(),
  participant_id: uuid('participant_id').notNull().references(() => gukarParticipants.id, { onDelete: 'cascade' }),
  period: date('period').notNull(),
  capaian_tahsin: text('capaian_tahsin').notNull().default(''),
  capaian_tahfidz: text('capaian_tahfidz').notNull().default(''),
  // ── Capaian terukur (0029) ──────────────────────────────────
  // Ditambahkan menjawab temuan laporan SDM Juni 2026: capaian free-text
  // tidak bisa dibandingkan otomatis ke standar kepegawaian. Kolom teks di
  // atas tetap ada agar rekap 2026 yang sudah masuk tidak perlu ditulis ulang.
  tahap_tahsin: text('tahap_tahsin').notNull().default(''),
  juz_tuntas: smallint('juz_tuntas'),
  juz_berjalan: smallint('juz_berjalan'),
  nilai_tahfidz: smallint('nilai_tahfidz'),
  surat_pilihan: smallint('surat_pilihan').notNull().default(0),
  hadir_1: boolean('hadir_1').notNull().default(false),
  hadir_2: boolean('hadir_2').notNull().default(false),
  hadir_3: boolean('hadir_3').notNull().default(false),
  hadir_4: boolean('hadir_4').notNull().default(false),
  hadir_5: boolean('hadir_5').notNull().default(false),
  // ── Setor per sesi & kehadiran bulanan (0069) ───────────────
  // Kolom posisi di atas berarti setoran "sedang"; awal_* menyimpan setoran
  // pertama bulan itu. hadir_1..5 digantikan rekap angka jumlah_hadir.
  awal_jilid_id: uuid('awal_jilid_id'),
  awal_halaman: smallint('awal_halaman'),
  awal_tahsin_surat: smallint('awal_tahsin_surat'),
  awal_tahsin_ayat: smallint('awal_tahsin_ayat'),
  awal_tahfidz_surat: smallint('awal_tahfidz_surat'),
  awal_tahfidz_ayat: smallint('awal_tahfidz_ayat'),
  awal_tanggal: date('awal_tanggal'),
  setoran_terakhir: date('setoran_terakhir'),
  jumlah_setoran: smallint('jumlah_setoran').notNull().default(0),
  dikunci_at: timestamp('dikunci_at', { withTimezone: true }),
  jumlah_hadir: smallint('jumlah_hadir'),
  jumlah_siklus: smallint('jumlah_siklus'),
  jumlah_halaman: integer('jumlah_halaman').notNull().default(0),
  catatan: text('catatan').notNull().default(''),
  recorded_by: uuid('recorded_by').references(() => teachers.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * Pekan efektif tiap bulan per tahun ajaran (0070). Target tahfidz bulanan
 * dihitung dari tabel ini + rencana di lib/rq/target-tahfidz.ts, tidak disimpan.
 */
export const kalenderPekanEfektif = pgTable('kalender_pekan_efektif', {
  tahun_ajaran: text('tahun_ajaran').notNull(),
  /** Selalu tanggal 1. */
  bulan: date('bulan').notNull(),
  semester: smallint('semester').notNull(),
  pekan_efektif: numeric('pekan_efektif', { precision: 3, scale: 1 }).notNull().default('0'),
  updated_by: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.tahun_ajaran, t.bulan] })])

/**
 * Capaian awal & akhir tiap bulan per siswa — cerminan lembar "DB Y1–Y6".
 *
 * Bukan turunan dari setoran harian: patokan bulanan tetap harus ada meski
 * bulan itu setorannya bolong, dan itulah yang dipakai menyusun rapor serta
 * rekap semester.
 */
export const studentMonthly = pgTable('student_monthly', {
  id: uuid('id').primaryKey().defaultRandom(),
  student_id: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  period: date('period').notNull(),
  level: text('level').notNull().default(''),
  halaman_awal_tahsin: text('halaman_awal_tahsin').notNull().default(''),
  halaman_akhir_tahsin: text('halaman_akhir_tahsin').notNull().default(''),
  tahfidz_awal: text('tahfidz_awal').notNull().default(''),
  tahfidz_akhir: text('tahfidz_akhir').notNull().default(''),
  capaian_halaman: integer('capaian_halaman').notNull().default(0),
  catatan: text('catatan').notNull().default(''),
  /** Ujian yang terjadi bulan itu (0056), mis. "Tahfidz 1 juz — Mumtaz". */
  ujian_tercatat: text('ujian_tercatat').notNull().default(''),
  /** Capaian hafalan kumulatif seperti tercetak di rapor (0056). */
  total_hafalan: text('total_hafalan').notNull().default(''),
  /**
   * true = dihitung dari setoran harian; false = diketik guru (0056).
   * Menentukan apakah angkanya bisa ditelusuri sampai ke baris setoran.
   */
  dari_setoran: boolean('dari_setoran').notNull().default(false),
  recorded_by: uuid('recorded_by').references(() => teachers.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * KPI bulanan guru Qur'an — satu baris per guru per bulan.
 *
 * Hanya bahan mentah yang disimpan; 11 nilai indikatornya dihitung ulang oleh
 * lib/kpi/hitung.ts saat dibaca. Lihat drizzle/0034 untuk alasannya.
 */
export const kpiMonthly = pgTable('kpi_monthly', {
  id: uuid('id').primaryKey().defaultRandom(),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'cascade' }),
  year: integer('year').notNull(),
  month: integer('month').notNull(),

  late_minutes: numeric('late_minutes').notNull().default('0'),
  db_late_days: numeric('db_late_days').notNull().default('0'),
  hafalan_juz: numeric('hafalan_juz').notNull().default('0'),
  hafalan_pages: numeric('hafalan_pages').notNull().default('0'),
  tuhfatul_bait: numeric('tuhfatul_bait').notNull().default('0'),
  bacaan_score: numeric('bacaan_score').notNull().default('0'),
  buku_pegangan_meetings: numeric('buku_pegangan_meetings').notNull().default('0'),
  izin_wa_cases: numeric('izin_wa_cases').notNull().default('0'),
  pengganti_cases: numeric('pengganti_cases').notNull().default('0'),
  pengganti_found: numeric('pengganti_found').notNull().default('0'),

  seragam_daily: integer('seragam_daily').array(),
  lapor_ortu_daily: integer('lapor_ortu_daily').array(),
  halaqoh_hadir: integer('halaqoh_hadir').array(),
  halaqoh_akhiri: integer('halaqoh_akhiri').array(),

  /** NULL = pakai grid harian; terisi = SDM sengaja melewati rinciannya. */
  seragam_total: numeric('seragam_total'),
  lapor_ortu_total: numeric('lapor_ortu_total'),
  halaqoh_total: numeric('halaqoh_total'),
  /** Nilai akhir yang diketik langsung di tabel isi cepat (0097); NULL = dari rincian. */
  nilai_hadir: numeric('nilai_hadir'),
  nilai_database: numeric('nilai_database'),
  nilai_buku_pegangan: numeric('nilai_buku_pegangan'),
  nilai_perizinan: numeric('nilai_perizinan'),
  nilai_pengganti: numeric('nilai_pengganti'),

  /**
   * Unit guru SAAT dinilai — bukan unit sekarang. Rubrik SD dan SMP berbeda
   * tiga parameter, jadi tanpa ini memindahkan guru akan menghitung ulang
   * seluruh riwayatnya dengan rubrik yang keliru. Lihat drizzle/0035.
   */
  unit: jenjangEnum('unit'),

  /** Butir apresiasi yang ditulis SDM; kosong = rapor pakai kalimat turunan. */
  apresiasi: text('apresiasi').array(),
  /** Butir area pengembangan; kosong = rapor pakai kalimat turunan. */
  pengembangan: text('pengembangan').array(),
  notes: text('notes'),
  created_by: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  updated_by: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),

  // ── Pengesahan & penyerahan (0050) ────────────────────────────
  //
  // Baris berstatus terbit/banding/selesai TERKUNCI: sebuah trigger menolak
  // perubahan angkanya. Modul ini menghitung ulang indikator saat dibaca
  // (0034), jadi tanpa kunci itu membetulkan bahan mentah bulan lalu akan
  // diam-diam mengubah isi rapor yang sudah ditandatangani guru.
  status: kpiRaporStatusEnum('status').notNull().default('draft'),
  selesai_sebab: kpiSelesaiSebabEnum('selesai_sebab'),
  /** Naik tiap rapor terbit ditarik & diterbitkan ulang; dicetak "Revisi ke-N". */
  versi: integer('versi').notNull().default(1),

  diajukan_at: timestamp('diajukan_at', { withTimezone: true }),
  diajukan_by: uuid('diajukan_by').references(() => users.id, { onDelete: 'set null' }),
  /** Alasan koordinator menolak menandatangani — dibaca SDM saat memperbaiki. */
  dikembalikan_alasan: text('dikembalikan_alasan'),

  terbit_at: timestamp('terbit_at', { withTimezone: true }),
  terbit_by: uuid('terbit_by').references(() => users.id, { onDelete: 'set null' }),
  /**
   * SALINAN gambar TTD koordinator saat menandatangani, bukan acuan ke
   * profilnya. Acuan akan mengubah tanda tangan di seluruh rapor lama begitu
   * koordinator mengganti gambarnya.
   */
  koor_ttd_path: text('koor_ttd_path'),
  koor_ttd_focus: jsonb('koor_ttd_focus'),

  /** Kapan guru pertama membuka rapornya — mengendalikan lencana "rapor baru". */
  guru_dibuka_at: timestamp('guru_dibuka_at', { withTimezone: true }),
  guru_ttd_at: timestamp('guru_ttd_at', { withTimezone: true }),
  guru_ttd_path: text('guru_ttd_path'),
  guru_ttd_focus: jsonb('guru_ttd_focus'),

  /** Tenggat guru mengajukan banding — 7 hari kerja sejak terbit. */
  banding_batas: date('banding_batas'),
  direset_at: timestamp('direset_at', { withTimezone: true }),
  direset_by: uuid('direset_by').references(() => users.id, { onDelete: 'set null' }),
}, (t) => [unique('kpi_monthly_guru_periode_unik').on(t.teacher_id, t.year, t.month)])

/**
 * Riwayat satu lembar rapor — sekaligus sumber notifikasinya.
 *
 * Mengikuti prinsip lib/data/notifications.ts: pemberitahuan diturunkan dari
 * riwayat, bukan dari tabel notifikasi tersendiri. Konsekuensinya, alur baru
 * yang mencatat riwayat otomatis muncul di lonceng — tidak ada pemicu terpisah
 * yang bisa lupa dipasang saat alurnya bertambah.
 *
 * Kedua kolom pelaku boleh kosong: yang bertindak bisa pengurus (SDM,
 * koordinator, Kepala RQ) atau guru, dan keduanya hidup di tabel berbeda.
 * Baris 'final_tenggat' tidak punya pelaku sama sekali — yang melakukannya
 * adalah lewatnya waktu.
 */
export const kpiRaporRiwayat = pgTable('kpi_rapor_riwayat', {
  id: uuid('id').primaryKey().defaultRandom(),
  /**
   * Kosong setelah rapornya dihapus (reset oleh Kepala RQ) — SET NULL, bukan
   * CASCADE. Kalau menghapus rapor ikut menghapus riwayatnya, penghapusan
   * justru menjadi satu-satunya tindakan yang tak berjejak (0051).
   */
  kpi_monthly_id: uuid('kpi_monthly_id').references(() => kpiMonthly.id, { onDelete: 'set null' }),
  /** Identitas rapornya, disalin supaya riwayat tetap terbaca setelah dihapus. */
  teacher_id: uuid('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  year: integer('year'),
  month: integer('month'),
  versi: integer('versi').notNull().default(1),
  aksi: kpiRiwayatAksiEnum('aksi').notNull(),
  actor_user_id: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  actor_teacher_id: uuid('actor_teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  catatan: text('catatan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

/**
 * Setoran guru Qur'an yang disimak SDM (0096). Setoran terakhir tiap jenis
 * dalam sebulan menjadi posisi hafalan di kpi_monthly — lihat
 * lib/data/setoran-guru.ts. `nilai` (bintang) hanya catatan mutu.
 */
export const setoranGuru = pgTable('setoran_guru', {
  id: uuid('id').primaryKey().defaultRandom(),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'cascade' }),
  tanggal: date('tanggal').notNull(),
  /** 'tahfidz' | 'tuhfatul' */
  jenis: text('jenis').notNull(),
  surat_id: integer('surat_id').references(() => suratMaster.id),
  ayat_dari: smallint('ayat_dari'),
  ayat_ke: smallint('ayat_ke'),
  /** Juz yang sudah selesai sebelum juz tempat ayat_ke berada. */
  juz_selesai: smallint('juz_selesai'),
  bait_dari: smallint('bait_dari'),
  bait_ke: smallint('bait_ke'),
  nilai: smallint('nilai'),
  catatan: text('catatan').notNull().default(''),
  dicatat_oleh: uuid('dicatat_oleh').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * Banding guru atas rapor KPI bulanannya.
 *
 * `items` wajib menunjuk indikator tertentu — banding bukan keberatan atas
 * rapor secara utuh. "Saya keberatan dengan KPI saya" tidak bisa diperiksa
 * siapa pun; "tercatat 3 kali izin WA, seharusnya 1" bisa dicek terhadap
 * sumbernya dalam lima menit.
 *
 * Dua tingkat, dan yang kedua bukan pengulangan yang pertama:
 *   tingkat 1 — sengketa FAKTA, diputus SDM selaku pemegang datanya
 *   tingkat 2 — sengketa PENILAIAN, diputus Kepala RQ, final
 * Koordinator sengaja bukan pemutus: dialah yang menandatangani rapor itu.
 */
export const kpiBanding = pgTable('kpi_banding', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** SET NULL, sealasan dengan kpi_rapor_riwayat: sanggahan atas penilaian
   *  yang kemudian dihapus justru yang paling perlu tetap tercatat (0051). */
  kpi_monthly_id: uuid('kpi_monthly_id').references(() => kpiMonthly.id, { onDelete: 'set null' }),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'cascade' }),
  /** Periode yang disanggah, disalin supaya tetap terbaca tanpa barisnya. */
  year: integer('year'),
  month: integer('month'),
  /** Versi rapor yang disanggah — rapor yang terbit ulang boleh disanggah lagi. */
  versi_rapor: integer('versi_rapor').notNull().default(1),
  tingkat: smallint('tingkat').notNull().default(1),
  /** Tingkat 2 adalah ESKALASI banding yang sama, bukan banding baru. */
  induk_id: uuid('induk_id'),

  /** [{ indikator, nilaiTercatat, nilaiDiklaim, alasan }] */
  items: jsonb('items').notNull().default([]),
  lampiran_url: text('lampiran_url').array(),
  status: kpiBandingStatusEnum('status').notNull().default('diajukan'),
  diajukan_at: timestamp('diajukan_at', { withTimezone: true }).defaultNow(),
  /** Tenggat pemutus — 5 hari kerja. Yang memutus pun terikat waktu. */
  putusan_batas: date('putusan_batas'),
  putusan_oleh: uuid('putusan_oleh').references(() => users.id, { onDelete: 'set null' }),
  putusan_at: timestamp('putusan_at', { withTimezone: true }),
  /** Wajib saat memutus. Putusan tanpa alasan tidak bisa dipelajari siapa pun. */
  putusan_alasan: text('putusan_alasan'),
  eskalasi_alasan: text('eskalasi_alasan'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (t) => [unique('kpi_banding_sekali_per_versi').on(t.kpi_monthly_id, t.versi_rapor, t.tingkat)])

/** Catatan tiap perpindahan unit seorang guru — SD ↔ SMP dan sebagainya. */
export const teacherUnitMoves = pgTable('teacher_unit_moves', {
  id: uuid('id').primaryKey().defaultRandom(),
  teacher_id: uuid('teacher_id').notNull().references(() => teachers.id, { onDelete: 'cascade' }),
  /** NULL kalau guru sebelumnya memang belum punya unit. */
  from_unit: jenjangEnum('from_unit'),
  to_unit: jenjangEnum('to_unit').notNull(),
  /** Tanggal mutasi berlaku — bukan tanggal pencatatan. */
  effective_date: date('effective_date').notNull(),
  notes: text('notes'),
  moved_by: uuid('moved_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

// ─── Pengajuan ujian tahsin & tahfidz ────────────────────────────────────────
//
// Terpisah dari tahsinLogs/tahfidzLogs: setoran mencatat yang sudah terjadi di
// halaqoh, pengajuan mencatat permintaan yang menunggu dijadwalkan. Lihat
// drizzle/0036 untuk alasan lengkapnya.

/** Daftar nama penguji, dipakai bersama SD & SMP. */
export const ujianPengujis = pgTable('ujian_pengujis', {
  id: uuid('id').primaryKey().defaultRandom(),
  /**
   * Nama yang TERCETAK di rapor ujian. Tetap disimpan sendiri meski sudah ada
   * teacher_id (0054): ujian_tahfidz.penguji & ujian_tahsin.penguji menyimpan
   * teks, dan rapor yang sudah diserahkan harus menyebut nama yang berlaku
   * saat itu — bukan nama yang berubah kemudian.
   */
  nama: text('nama').notNull().unique(),
  /**
   * Guru yang DITUNJUK entri ini (0054). NULL = entri warisan yang belum
   * tertaut; sebelas entri pertama berupa panggilan sehari-hari yang tidak
   * semuanya bisa dicocokkan dengan yakin.
   */
  teacher_id: uuid('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
})

export const ujianTahfidz = pgTable('ujian_tahfidz', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** UjianUnit: 'TPAIT' | 'SD' | 'SD Juara' | 'SMP' | 'SMA' (0100). */
  unit: text('unit').notNull(),
  /** '1_juz' | '3_juz' | '5_juz' */
  tipe: text('tipe').notNull(),
  /** Nomor juz ('7') atau rentangnya ('28-30') — bentuknya tergantung tipe. */
  juz: text('juz').notNull(),
  /** Siswa yang diuji. NULL = catatan lama yang belum dipetakan. */
  student_id: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
  nama_siswa: text('nama_siswa').notNull(),
  /** Nama singkat untuk flyer & broadcast. NULL = pakai nama_siswa. */
  nama_flyer: text('nama_flyer'),
  kelas: text('kelas').notNull(),
  is_quls: boolean('is_quls').notNull().default(false),
  jadwal: timestamp('jadwal', { withTimezone: true }),
  penguji: text('penguji'),
  /** 'mumtaz' | 'jayyid_jiddan' | 'jayyid' | 'maqbul' | 'mengulang' */
  predikat: text('predikat'),
  catatan: text('catatan'),
  /** 'diajukan' | 'dijadwalkan' | 'selesai' */
  status: text('status').notNull().default('diajukan'),
  /** Terisi bila pengaju masuk lewat portal guru. */
  created_by_teacher: uuid('created_by_teacher').references(() => teachers.id, { onDelete: 'set null' }),
  /** Terisi bila pengaju masuk lewat dashboard pengurus. */
  created_by_user: uuid('created_by_user').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

export const ujianTahsin = pgTable('ujian_tahsin', {
  id: uuid('id').primaryKey().defaultRandom(),
  unit: text('unit').notNull(),
  nama_kelompok: text('nama_kelompok').notNull(),
  sesi: text('sesi').notNull(),
  /** Ringkasan level kelompok, mis. "Jilid 3, Al-Qur'an". Level tiap anak ada di siswa. */
  level: text('level').notNull(),
  /** [{ nama, predikat: 'lulus'|'mengulang'|null, level }] */
  siswa: jsonb('siswa').notNull().default([]),
  /** Ada anak QULS di kelompok ini (0105) — bagian antrean SD milik koor QULS SD. */
  is_quls: boolean('is_quls').notNull().default(false),
  jadwal: timestamp('jadwal', { withTimezone: true }),
  penguji: text('penguji'),
  catatan: text('catatan'),
  status: text('status').notNull().default('diajukan'),
  created_by_teacher: uuid('created_by_teacher').references(() => teachers.id, { onDelete: 'set null' }),
  created_by_user: uuid('created_by_user').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow(),
})

/**
 * Laporan bulanan Kurikulum & Pembelajaran Al-Qur'an — Bab 02 Laporan
 * Eksekutif BPH (0092). Angka dikunci per tanggal akhir bulan di `data`;
 * narasi Kumik di `narasi`; disetujui Kepala RQ. Isinya: lib/data/laporan-kurikulum.ts.
 */
export const laporanKurikulum = pgTable('laporan_kurikulum', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Hari pertama bulan laporan. */
  periode: date('periode').notNull().unique(),
  /** 'draf' | 'diajukan' | 'disetujui' */
  status: text('status').notNull().default('draf'),
  data: jsonb('data').notNull(),
  narasi: jsonb('narasi').notNull().default({}),
  dihitung_at: timestamp('dihitung_at', { withTimezone: true }).notNull().defaultNow(),
  dibuat_oleh: uuid('dibuat_oleh').references(() => users.id, { onDelete: 'set null' }),
  diajukan_at: timestamp('diajukan_at', { withTimezone: true }),
  disetujui_oleh: uuid('disetujui_oleh').references(() => users.id, { onDelete: 'set null' }),
  disetujui_at: timestamp('disetujui_at', { withTimezone: true }),
  catatan_kepala: text('catatan_kepala').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

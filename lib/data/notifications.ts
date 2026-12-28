import { createServerClient } from '@/lib/supabase/server'
import { isManagement } from '@/lib/auth/permissions'
import { tanggalWIB } from '@/lib/rq/ujian'
import { addDays } from '@/lib/tasks/gantt'
import { HARI_SEBELUM, STATUS_DITAGIH, susunPengingat, type PengingatTenggat } from '@/lib/tasks/pengingat'
import type { Task, TaskStatus, TaskHistoryAction, UserRole } from '@/types'

/**
 * Notifikasi diturunkan dari task_history, bukan tabel tersendiri.
 *
 * task_history mencatat peristiwa yang dibutuhkan:
 *   • tugas dibuat/diberikan → old_status IS NULL
 *   • status tugas diubah    → old_status IS NOT NULL
 *   • disunting/dihapus/dipulihkan → kolom action (migrasi 0018)
 *
 * Konsekuensinya: tidak ada pemicu terpisah yang bisa lupa dipasang saat ada
 * alur baru yang mengubah status, dan riwayat lama ikut tampil sejak awal.
 *
 * Inilah alasan penghapusan tugas dibuat lunak. FK task_history ON DELETE
 * CASCADE — hard delete akan menghapus baris riwayat "tugas dihapus" pada saat
 * yang sama ia dibuat, sehingga notifikasinya mustahil sampai ke siapa pun.
 */

/**
 * 'ditunggu'    tugas saya dicatat sedang ditunggu tugas lain (0071)
 * 'bisa_lanjut' tugas yang ditunggu tugas saya baru saja selesai (0071)
 */
export type NotificationKind = 'assigned' | 'status' | 'edited' | 'deleted' | 'restored' | 'ditunggu' | 'bisa_lanjut'

export interface NotificationItem {
  /** id baris task_history — dipakai sebagai id notifikasi. */
  id: string
  taskId: string
  taskTitle: string
  kind: NotificationKind
  oldStatus: TaskStatus | null
  newStatus: TaskStatus
  /** Nama orang yang melakukan perubahan. */
  actorName: string
  createdAt: string
  /** Sudah diklik? Mengendalikan titik biru per baris. */
  read: boolean
  /**
   * Keterangan tambahan: untuk 'ditunggu' tugas yang menunggu, untuk
   * 'bisa_lanjut' judul tugas yang baru selesai.
   */
  detail?: string | null
}

export interface NotificationFeed {
  items: NotificationItem[]
  /** Jumlah yang lebih baru dari notifications_seen_at — angka di lonceng. */
  unseenCount: number
  /** Tugas saya yang tenggatnya dekat atau lewat — tampil sampai diserahkan. */
  tenggat: PengingatTenggat[]
}

/** Ambil lebih banyak dari yang ditampilkan, karena disaring lagi di aplikasi. */
const SCAN_LIMIT = 150
const SHOW_LIMIT = 15

interface HistoryRow {
  id: string
  task_id: string
  changed_by: string | null
  old_status: TaskStatus | null
  new_status: TaskStatus
  action: TaskHistoryAction | null
  notes: string | null
  created_at: string
  actor: { display_name: string } | null
  task: {
    id: string
    title: string
    assigned_to: string | null
    assigned_by: string | null
    deleted_at: string | null
  } | null
}

/** Peristiwa tata kelola — yang membuat manajemen ikut diberi tahu. */
const AUDIT_ACTIONS: TaskHistoryAction[] = ['edited', 'deleted', 'restored']

export async function getNotifications(userId: string, role: UserRole): Promise<NotificationFeed> {
  const supabase = createServerClient()
  const hariIni = tanggalWIB(new Date())

  const [historyRes, seenRes, readsRes, tenggatRes] = await Promise.all([
    supabase
      .from('task_history')
      .select(
        'id, task_id, changed_by, old_status, new_status, action, notes, created_at,' +
        ' actor:users!changed_by(display_name),' +
        ' task:tasks!task_id(id, title, assigned_to, assigned_by, deleted_at)',
      )
      .order('created_at', { ascending: false })
      .limit(SCAN_LIMIT),
    supabase.from('users').select('notifications_seen_at').eq('id', userId).maybeSingle(),
    supabase.from('notification_reads').select('history_id').eq('user_id', userId),
    supabase
      .from('tasks')
      .select('id, title, status, due_date')
      .eq('assigned_to', userId)
      .is('deleted_at', null)
      .in('status', STATUS_DITAGIH)
      .lte('due_date', addDays(hariIni, HARI_SEBELUM)),
  ])

  // Kolom/tabel belum ada (migrasi belum dijalankan) → jangan sampai header
  // ikut gagal render; cukup tampilkan tanpa status baca.
  const seenAt = (seenRes.data?.notifications_seen_at as string | null | undefined) ?? null
  const readIds = new Set((readsRes.data ?? []).map(r => r.history_id as string))

  const rows = (historyRes.data ?? []) as unknown as HistoryRow[]

  const viewerIsManagement = isManagement(role)
  const menungguPerPenghambat = await tugasSayaYangMenunggu(userId, rows)

  const items: NotificationItem[] = []
  for (const r of rows) {
    if (!r.task) continue
    // Perubahan yang dilakukan sendiri bukan notifikasi.
    if (r.changed_by === userId) continue

    const isAssignee = r.task.assigned_to === userId
    const isAssigner = r.task.assigned_by === userId
    const action = r.action ?? 'status'
    const isAudit = AUDIT_ACTIONS.includes(action)

    // Relasi "menunggu" (0071). Pelepasan relasi cukup tercatat di riwayat —
    // memberi tahu "tugasmu tidak lagi ditunggu" hanya menambah bising.
    if (action === 'dependency_removed') continue
    if (action === 'dependency_added') {
      if ((!isAssignee && !isAssigner) || r.task.deleted_at) continue
      items.push({
        id: r.id, taskId: r.task.id, taskTitle: r.task.title, kind: 'ditunggu',
        oldStatus: r.old_status, newStatus: r.new_status,
        actorName: r.actor?.display_name ?? 'Seseorang', createdAt: r.created_at,
        read: readIds.has(r.id), detail: r.notes,
      })
      if (items.length >= SHOW_LIMIT) break
      continue
    }

    // Tugas yang saya tunggu baru selesai — diturunkan dari riwayat tugas
    // ITU, bukan baris baru, jadi tidak ada pemicu yang bisa lupa dipasang.
    const tunggu = action === 'status' && r.new_status === 'done' && !isAssignee && !isAssigner && !r.task.deleted_at
      ? menungguPerPenghambat.get(r.task.id)
      : undefined
    if (tunggu && tunggu.length > 0) {
      items.push({
        id: r.id, taskId: tunggu[0].id,
        taskTitle: tunggu.length > 1 ? `${tunggu[0].title} & ${tunggu.length - 1} tugas lain` : tunggu[0].title,
        kind: 'bisa_lanjut', oldStatus: r.old_status, newStatus: r.new_status,
        actorName: r.actor?.display_name ?? 'Seseorang', createdAt: r.created_at,
        read: readIds.has(r.id), detail: r.task.title,
      })
      if (items.length >= SHOW_LIMIT) break
      continue
    }

    if (isAudit) {
      /**
       * Manajemen ikut menerima peristiwa sunting/hapus/pulih.
       *
       * Tanpa aturan ini, tugas untuk diri sendiri tidak terpantau siapa pun:
       * pemberi dan penerimanya orang yang sama, dan aksinya sendiri sudah
       * disaring oleh pemeriksaan changed_by di atas — sehingga tidak ada
       * seorang pun yang tersisa untuk diberi tahu.
       */
      if (!isAssignee && !isAssigner && !viewerIsManagement) continue
    } else {
      if (!isAssignee && !isAssigner) continue
      // Riwayat status pada tugas yang sudah dihapus tidak lagi bisa
      // ditindaklanjuti — hanya peristiwa hapus/pulihnya yang relevan.
      if (r.task.deleted_at) continue

      // "Dapat tugas" hanya relevan bagi penerimanya.
      if (r.old_status === null && !isAssignee) continue
    }

    const kind: NotificationKind = isAudit
      ? (action as NotificationKind)
      : r.old_status === null ? 'assigned' : 'status'

    items.push({
      id: r.id,
      taskId: r.task.id,
      taskTitle: r.task.title,
      kind,
      oldStatus: r.old_status,
      newStatus: r.new_status,
      actorName: r.actor?.display_name ?? 'Seseorang',
      createdAt: r.created_at,
      read: readIds.has(r.id),
    })

    if (items.length >= SHOW_LIMIT) break
  }

  const pengingat = susunPengingat(
    (tenggatRes.data ?? []) as Pick<Task, 'id' | 'title' | 'status' | 'due_date'>[], hariIni, seenAt,
  )
  const riwayatBaru = seenAt
    ? items.filter(i => i.createdAt > seenAt).length
    : items.length

  return { items, unseenCount: riwayatBaru + pengingat.baru, tenggat: pengingat.daftar }
}

/**
 * Tugas milik pemirsa (masih berjalan) yang menunggu salah satu tugas di
 * `rows` — dikelompokkan per tugas yang ditunggu.
 *
 * Hanya tugas yang di riwayat ini baru berpindah ke 'done' yang diperiksa,
 * jadi query-nya tetap sekecil jumlah penyelesaian dalam jendela pindaian.
 * Tabel belum ada (0071 belum dijalankan) → peta kosong, lonceng tetap hidup.
 */
async function tugasSayaYangMenunggu(
  userId: string,
  rows: HistoryRow[],
): Promise<Map<string, { id: string; title: string }[]>> {
  const peta = new Map<string, { id: string; title: string }[]>()
  const selesai = [...new Set(
    rows.filter(r => (r.action ?? 'status') === 'status' && r.new_status === 'done' && r.changed_by !== userId).map(r => r.task_id),
  )]
  if (selesai.length === 0) return peta

  const supabase = createServerClient()
  const { data, error } = await supabase
    .from('task_dependencies')
    .select('depends_on_id, tugas:tasks!task_dependencies_task_id_fkey(id, title, status, assigned_to, deleted_at)')
    .in('depends_on_id', selesai)
  if (error || !data) return peta

  for (const d of data as unknown as {
    depends_on_id: string
    tugas: { id: string; title: string; status: TaskStatus; assigned_to: string | null; deleted_at: string | null } | null
  }[]) {
    const t = d.tugas
    if (!t || t.assigned_to !== userId || t.deleted_at || t.status === 'done') continue
    const daftar = peta.get(d.depends_on_id) ?? []
    daftar.push({ id: t.id, title: t.title })
    peta.set(d.depends_on_id, daftar)
  }
  return peta
}

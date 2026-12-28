import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth/session'
import {
  canChangeTaskStatus, canEditTask, canDeleteTask, canManageSubtasks, isManagement,
  ROLE_LABELS, TASK_PRIORITY_LABELS, TASK_PROBLEM_LABELS, TASK_WEIGHT_LABELS, canViewTasks,
} from '@/lib/auth/permissions'
import { createServerClient } from '@/lib/supabase/server'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { TaskStatusBadge } from '@/components/tasks/TaskStatusBadge'
import { TitikJenis } from '@/components/tasks/JenisTugas'
import { BilahLangkah, LangkahTugas } from '@/components/tasks/LangkahTugas'
import { PanelHasil } from '@/components/tasks/HasilTugas'
import { UbahJenis } from '@/components/tasks/UbahJenis'
import { TaskComments } from '@/components/tasks/TaskComments'
import { SubtaskPanel } from '@/components/tasks/SubtaskPanel'
import { GanttChart, GanttLegend } from '@/components/tasks/GanttChart'
import { getSubtasks } from '@/lib/data/gantt'
import { dependensiUntukGantt, getPetaDependensi } from '@/lib/data/dependensi'
import { DependensiPanel, type RelasiTampil } from '@/components/tasks/DependensiPanel'
import { taskRange, taskProgress, parseScale, GANTT_SCALES } from '@/lib/tasks/gantt'
import { TaskRowActions } from '@/components/tasks/TaskRowActions'
import { labelJenis } from '@/lib/tasks/jenis'
import { KELAS_TENGGAT, teksTenggat } from '@/lib/tasks/tenggat'
import { LABEL_STATUS_TUGAS } from '@/lib/rapat/papan'
import { cn } from '@/lib/utils'
import type { Task, TaskHistory, TaskStatus, TaskComment } from '@/types'

function formatDateTime(dateStr: string) {
  return new Date(dateStr).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

const STATUS_FLOW: Record<TaskStatus, TaskStatus[]> = {
  todo: ['in_progress', 'problem'],
  in_progress: ['submitted', 'problem'],
  problem: ['in_progress', 'submitted'],
  submitted: ['done', 'returned'],
  done: [],
  returned: ['in_progress', 'problem'],
}

export default async function TaskDetailPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ skala?: string }>
}) {
  const { id } = await params
  const { skala } = await searchParams
  const session = await getSession()
  if (!session) redirect('/login')
  // Amanah BPA & BPI tidak melewati modul tugas; tanpa baris ini alamatnya
  // tetap terbuka walau menunya sudah disembunyikan.
  if (!canViewTasks(session.role)) redirect('/rapat')

  const supabase = createServerClient()
  const { data: taskData } = await supabase
    .from('tasks')
    .select(`
      *,
      assignee:users!assigned_to(id, display_name, role),
      assigner:users!assigned_by(id, display_name, role)
    `)
    .eq('id', id)
    .single()

  if (!taskData) notFound()
  const task = taskData as Task

  const isAssignee = task.assigned_to === session.userId
  const isAssigner = task.assigned_by === session.userId
  if (!isAssignee && !isAssigner && session.role !== 'kepala_rq') redirect('/tasks')

  // Tugas terhapus hanya terbuka bagi manajemen — merekalah yang bisa
  // memulihkannya. Bagi orang lain tugas itu memang sudah tidak ada.
  const isDeleted = !!task.deleted_at
  if (isDeleted && !isManagement(session.role)) notFound()

  const mayEdit = !isDeleted && canEditTask(session.role, isAssignee, isAssigner)
  const mayDelete = !isDeleted && canDeleteTask(session.role, isAssignee, isAssigner)

  const { data: historyData } = await supabase
    .from('task_history')
    .select('*, changer:users!changed_by(id, display_name)')
    .eq('task_id', id)
    .order('created_at', { ascending: false })

  const history = (historyData ?? []) as TaskHistory[]

  const { data: commentData } = await supabase
    .from('task_comments')
    .select('*, author:users!task_comments_author_id_fkey(id, display_name, role)')
    .eq('task_id', id)
    .order('created_at', { ascending: true })
  const comments = (commentData ?? []) as TaskComment[]

  // Rincian tugas — sumber batang anak pada mini-Gantt di bawah.
  const [subtasks, dependensi] = await Promise.all([getSubtasks(id), getPetaDependensi([id], session)])
  const keTampil = (relasiId: string, keadaan: RelasiTampil['keadaan'], tugasId: string): RelasiTampil[] => {
    const tugas = dependensi.tugas[tugasId]
    return tugas ? [{ relasiId, keadaan, tugas }] : []
  }
  const menunggu = dependensi.relasi.filter(r => r.menungguId === id).flatMap(r => keTampil(r.id, r.keadaan, r.ditungguId))
  const ditunggu = dependensi.relasi.filter(r => r.ditungguId === id).flatMap(r => keTampil(r.id, r.keadaan, r.menungguId))
  const ganttDependensi = dependensiUntukGantt(dependensi, new Set([id]), r => ROLE_LABELS[r])
  const mayManageSubtasks = !isDeleted && canManageSubtasks(session.role, isAssignee, isAssigner)
  const ganttScale = parseScale(skala)
  const range = taskRange(task, subtasks)
  const progress = taskProgress(task, subtasks)

  // Peserta untuk quick-mention (assignee + assigner, tanpa duplikat)
  const participants = [task.assigner, task.assignee]
    .filter((u): u is NonNullable<typeof u> => !!u)
    .filter((u, i, arr) => arr.findIndex(x => x.id === u.id) === i)
    .map(u => ({ id: u.id, name: u.display_name }))

  // Tugas terhapus tidak bisa digerakkan lagi — memindahkannya antar kolom
  // hanya akan membingungkan, karena kartunya sendiri tidak ada di papan.
  const allowedNextStatuses = isDeleted
    ? []
    : STATUS_FLOW[task.status].filter(next =>
        canChangeTaskStatus(session.role, task.status, next, isAssignee, isAssigner)
      )

  const tenggat = teksTenggat(task)
  const barisTenggat = task.due_date && (
    <span className={tenggat ? KELAS_TENGGAT[tenggat.tone] : undefined}>
      {tenggat && tenggat.tone !== 'muted' ? `${tenggat.text}, ` : ''}{formatDate(task.due_date)}
    </span>
  )
  const status = (
    <span className="flex flex-wrap items-center gap-x-2">
      <TaskStatusBadge status={task.status} />
      {task.status === 'problem' && task.problem_type && <span>{TASK_PROBLEM_LABELS[task.problem_type]}</span>}
    </span>
  )

  return (
    <div className="flex min-h-full flex-col">
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title={task.title}
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: task.title }]}
        showBack
        ownH1
      />
      {/* Ruang bawah di HP: bilah aksinya melayang di sana. */}
      <div className={cn('mx-auto w-full max-w-6xl space-y-5 p-4 md:p-8', allowedNextStatuses.length > 0 && 'max-md:pb-24')}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 max-w-3xl">
            <h1 className="text-balance break-words font-heading text-3xl leading-tight">{task.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {task.assigned_by === task.assigned_to
                ? <>Tugas pribadi {task.assignee?.display_name}</>
                : <>Dari {task.assigner?.display_name}{task.assigner && ` (${ROLE_LABELS[task.assigner.role]})`} untuk {task.assignee?.display_name}{task.assignee && ` (${ROLE_LABELS[task.assignee.role]})`}</>}
            </p>
          </div>
          <TaskRowActions
            taskId={id}
            title={task.title}
            canEdit={mayEdit}
            canDelete={mayDelete}
            isDeleted={isDeleted}
            canRestore={isManagement(session.role)}
          />
        </div>

        {isDeleted && (
          <div className="rounded-2xl bg-destructive-wash p-4">
            <p className="text-sm font-semibold text-destructive">Tugas ini sudah dihapus.</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Hanya manajemen yang masih bisa membukanya. Riwayat dan diskusinya utuh,
              dan tugas dapat dikembalikan ke daftar lewat tombol Pulihkan.
            </p>
          </div>
        )}

        {task.return_notes && task.status === 'returned' && (
          <div className="rounded-2xl bg-warning-wash p-4">
            <p className="text-[13px] font-semibold text-warning">Yang perlu diperbaiki</p>
            <p className="mt-1 whitespace-pre-line text-sm">{task.return_notes}</p>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            {/* Di HP kolom kanan turun ke bawah, jadi yang paling dicari diulang di sini. */}
            <Kotak className="lg:hidden">
              <Keterangan isi={[['Status', status], ['Tenggat', barisTenggat || 'Tanpa tenggat'], ['Prioritas', TASK_PRIORITY_LABELS[task.priority]]]} />
            </Kotak>

            {task.description && (
              <Kotak><p className="max-w-[68ch] whitespace-pre-line break-words text-[15px] leading-relaxed">{task.description}</p></Kotak>
            )}

            <PanelHasil
              task={task}
              bolehUbah={!isDeleted && task.status !== 'done' && (isAssignee || session.role === 'kepala_rq')}
            />

            <SubtaskPanel taskId={id} subtasks={subtasks} canManage={mayManageSubtasks} />

            {/* Tepat di bawah rincian: di sanalah tanggal baru saja diketik, dan
                akibatnya harus terlihat tanpa berpindah halaman. */}
            <section className="rounded-2xl border bg-card">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-4">
                <h2 className="font-heading text-xl font-medium">Garis waktu</h2>
                <div className="ml-auto flex items-center gap-3">
                  <div className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label="Skala garis waktu">
                    {GANTT_SCALES.map(sc => (
                      <Link
                        key={sc.key}
                        href={sc.key === 'hari' ? `/tasks/${id}` : `/tasks/${id}?skala=${sc.key}`}
                        scroll={false}
                        aria-current={ganttScale === sc.key ? 'true' : undefined}
                        className={cn('rounded-md px-2.5 py-1 text-xs font-medium transition-colors max-md:py-2',
                          ganttScale === sc.key ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                      >
                        {sc.label}
                      </Link>
                    ))}
                  </div>
                  <Link href="/tasks/gantt" className="text-[13px] font-semibold text-primary hover:underline">Buka Gantt</Link>
                </div>
              </div>
          <div className="p-5 pt-3">
            <GanttChart
              rows={[{ task, subtasks, range, progress }]}
              scale={ganttScale}
              linkTasks={false}
              warna="status"
              emptyLabel="Tugas ini belum punya tanggal apa pun."
              dependensi={ganttDependensi}
            />
            <div className="mt-3">
              <GanttLegend
                warna="status"
                hasOverdue={!!task.due_date && task.status !== 'done'}
                hasDependensi={ganttDependensi.sisi.length > 0}
                hasBentrok={ganttDependensi.sisi.some(s => s.bentrok)}
              />
            </div>
          </div>
            </section>

            {!isDeleted && (
              <DependensiPanel
                taskId={id}
                menunggu={menunggu}
                ditunggu={ditunggu}
                bisaAtur={mayManageSubtasks}
                bisaGeser={mayEdit}
                tabelAda={dependensi.tabelAda}
              />
            )}

            <Kotak>
              <TaskComments
                taskId={id}
                taskTitle={task.title}
                comments={comments}
                currentUserId={session.userId}
                isModerator={session.role === 'kepala_rq'}
                participants={participants}
              />
            </Kotak>
          </div>

          <aside className="min-w-0 space-y-5">
            {allowedNextStatuses.length > 0 && (
              <Kotak judul="Langkah berikutnya" className="border-primary/60 max-lg:hidden">
                <div className="mb-3">{status}</div>
                <LangkahTugas key={task.status} task={task} pilihan={allowedNextStatuses} />
              </Kotak>
            )}

            <Kotak judul="Keterangan">
              <Keterangan isi={[
                ...(allowedNextStatuses.length === 0 ? [['Status', status] as [string, React.ReactNode]] : []),
                ['Tenggat', barisTenggat || 'Tanpa tenggat'],
                ...(task.start_date ? [['Mulai', formatDate(task.start_date)] as [string, React.ReactNode]] : []),
                ['Jenis', mayEdit || (isAssigner && !isDeleted)
                  ? <UbahJenis key="jenis" taskId={id} jenis={task.jenis ?? null} />
                  : <span key="jenis" className="inline-flex items-center gap-1.5"><TitikJenis jenis={task.jenis} />{labelJenis(task.jenis)}</span>],
                ['Prioritas', TASK_PRIORITY_LABELS[task.priority]],
                ['Bobot', TASK_WEIGHT_LABELS[task.weight]],
              ]} />
            </Kotak>

            <Kotak judul="Riwayat">
              {history.length === 0 && <p className="text-sm text-muted-foreground">Belum ada perubahan tercatat.</p>}
              <ol className="space-y-3.5">
                {history.map(h => (
                  <li key={h.id}>
                    <p className="text-sm leading-snug"><span className="font-medium">{h.changer?.display_name}</span> <HistoryVerb entry={h} /></p>
                    {h.notes && <p className="mt-0.5 whitespace-pre-line break-words text-[13px] text-muted-foreground">{h.notes}</p>}
                    <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(h.created_at)}</p>
                  </li>
                ))}
              </ol>
            </Kotak>
          </aside>
        </div>
      </div>
      {allowedNextStatuses.length > 0 && <BilahLangkah key={`hp-${task.status}`} task={task} pilihan={allowedNextStatuses} />}
    </div>
  )
}

function Kotak({ judul, className, children }: { judul?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-2xl border bg-card p-5', className)}>
      {judul && <h2 className="mb-3 font-heading text-xl font-medium leading-tight">{judul}</h2>}
      {children}
    </section>
  )
}

function Keterangan({ isi }: { isi: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[88px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2.5 text-sm">
      {isi.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Kalimat riwayat sesuai jenis peristiwanya.
 *
 * Sejak migrasi 0018 tidak semua baris riwayat adalah perpindahan status:
 * sunting/hapus/pulih menyimpan new_status yang sama dengan old_status, jadi
 * membacanya sebagai perubahan status akan menghasilkan "dari todo ke todo".
 * Baris lama (sebelum migrasi) tidak punya kolom action — diperlakukan
 * sebagai 'status', sesuai artinya selama ini.
 */
function HistoryVerb({ entry }: { entry: TaskHistory }) {
  switch (entry.action ?? 'status') {
    case 'edited':
      return <>menyunting isi tugas</>
    case 'deleted':
      return <>menghapus tugas</>
    case 'restored':
      return <>memulihkan tugas</>
    case 'dependency_added':
      return <>mencatat tugas lain yang menunggu tugas ini</>
    case 'dependency_removed':
      return <>melepas tugas lain yang menunggu tugas ini</>
    default:
      if (!entry.old_status) return <>membuat tugas</>
      return <>mengubah status dari {LABEL_STATUS_TUGAS[entry.old_status].toLowerCase()} ke {LABEL_STATUS_TUGAS[entry.new_status].toLowerCase()}</>
  }
}

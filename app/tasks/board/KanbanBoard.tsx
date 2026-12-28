'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { FileCheck2, ListChecks, MessageSquare, Trash2 } from 'lucide-react'
import { updateTaskStatusAction, updateTaskProblemAction, deleteTaskFromBoardAction } from '@/app/actions/tasks'
import {
  ROLE_LABELS, TASK_PRIORITY_LABELS, TASK_WEIGHT_LABELS, TASK_PROBLEM_LABELS,
  canMoveTaskOnBoard, canDeleteTask,
} from '@/lib/auth/permissions'
import { labelJenis } from '@/lib/tasks/jenis'
import { FormHasil } from '@/components/tasks/HasilTugas'
import { adaHasil } from '@/lib/tasks/hasil'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TitikJenis } from '@/components/tasks/JenisTugas'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/confirm-dialog'
import type { Task, TaskStatus, TaskProblemType, UserRole } from '@/types'
import type { BoardColumn, BoardColumnKey } from '@/lib/data/board'
import type { RingkasDependensi } from '@/lib/data/dependensi'
import type { RingkasKartu } from '@/lib/data/ringkas-kartu'

const COLUMN_ACCENT: Record<BoardColumnKey, string> = {
  todo: 'var(--muted-foreground)',
  in_progress: 'var(--info)',
  problem: 'var(--destructive)',
  submitted: 'var(--warning)',
  done: 'var(--success)',
}

const PRIORITY_STYLE: Record<string, { bg: string; color: string }> = {
  high:   { bg: 'var(--destructive-wash)', color: 'var(--destructive)' },
  middle: { bg: 'var(--info-wash)',        color: 'var(--info)' },
  low:    { bg: 'var(--muted)',            color: 'var(--muted-foreground)' },
}

// Bobot sengaja tidak memakai warna yang sama dengan prioritas: keduanya
// sumbu berbeda dan tidak boleh tertukar. Ungu 'hard' belum punya token brand
// (palet RQ cuma menyediakan teal & oranye), jadi masih hex — lihat
// references/palet-chart.md, bagian "Kalau butuh seri ketiga".
const WEIGHT_STYLE: Record<string, { bg: string; color: string }> = {
  hard:   { bg: '#ede9fe', color: '#6d28d9' },
  medium: { bg: 'var(--muted)',        color: 'var(--muted-foreground)' },
  easy:   { bg: 'var(--success-wash)', color: 'var(--success)' },
}

/**
 * Warna kartu di kolom Problem dibedakan per jenis hambatan, supaya Kepala RQ
 * bisa memindai jenis masalah tanpa membuka satu per satu.
 */
// Dicampur dengan var(--card), bukan transparent, supaya kartu tetap solid di
// atas kolom yang bertint — dan tetap ikut tema terang/gelap.
const PROBLEM_STYLE: Record<TaskProblemType, { border: string; bg: string; dot: string }> = {
  bottleneck: { border: 'var(--warning)',          bg: 'color-mix(in srgb, var(--warning) 12%, var(--card))',          dot: 'var(--warning)' },
  blocked:    { border: 'var(--destructive)',      bg: 'color-mix(in srgb, var(--destructive) 12%, var(--card))',      dot: 'var(--destructive)' },
  // Ungu belum punya token brand; lihat catatan pada WEIGHT_STYLE di atas.
  wip_limit:  { border: '#7c3aed',                 bg: 'color-mix(in srgb, #7c3aed 12%, var(--card))',                 dot: '#7c3aed' },
  others:     { border: 'var(--muted-foreground)', bg: 'color-mix(in srgb, var(--muted-foreground) 12%, var(--card))', dot: 'var(--muted-foreground)' },
}

const PROBLEM_ORDER: TaskProblemType[] = ['bottleneck', 'blocked', 'wip_limit', 'others']

/** Status target ketika kartu dijatuhkan di sebuah kolom. */
function columnToStatus(target: BoardColumnKey, current: TaskStatus): TaskStatus {
  if (target === 'todo') return current === 'submitted' ? 'returned' : 'todo'
  if (target === 'in_progress') return 'in_progress'
  if (target === 'problem') return 'problem'
  if (target === 'submitted') return 'submitted'
  return 'done'
}

function initials(name?: string) {
  if (!name) return '?'
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()
}

interface Props {
  columns: BoardColumn[]
  currentUserId: string
  currentRole: UserRole
  /** Ringkasan relasi "menunggu" per tugas — lihat lib/data/dependensi.ts. */
  dependensi?: Record<string, RingkasDependensi>
  /** Progres rincian & jumlah komentar per tugas — lihat lib/data/ringkas-kartu.ts. */
  ringkas?: Record<string, RingkasKartu>
}

export function KanbanBoard({ columns: initialColumns, currentUserId, currentRole, dependensi = {}, ringkas = {} }: Props) {
  const router = useRouter()
  const [columns, setColumns] = useState(initialColumns)
  const confirm = useConfirm()
  const [dragId, setDragId] = useState<string | null>(null)
  const [overCol, setOverCol] = useState<BoardColumnKey | null>(null)
  /** Kartu yang dijatuhkan ke Diserahkan: hasilnya diisi dulu, baru berpindah. */
  const [diserahkan, setDiserahkan] = useState<Task | null>(null)
  const didDragRef = useRef(false)

  // Kolom dari server berubah (ganti tab divisi / router.refresh) → buang state
  // optimistis dan ikut data terbaru. Disesuaikan saat render, bukan di effect:
  // setState di dalam useEffect memicu render berantai.
  const [syncedFrom, setSyncedFrom] = useState(initialColumns)
  if (syncedFrom !== initialColumns) {
    setSyncedFrom(initialColumns)
    setColumns(initialColumns)
  }

  /** Boleh digeser oleh orang ini? Pelaksana, pemberi tugas, atau Kepala RQ. */
  function canMove(task: Task): boolean {
    return canMoveTaskOnBoard(
      currentRole,
      task.assigned_to === currentUserId,
      task.assigned_by === currentUserId,
    )
  }

  /**
   * Boleh dihapus oleh orang ini? Aturannya sama persis dengan halaman detail:
   * pemberi tugas atau Kepala RQ. Pelaksana yang menerima delegasi orang lain
   * tidak bisa menghilangkan tugas yang dibebankan kepadanya.
   */
  function canRemove(task: Task): boolean {
    return canDeleteTask(
      currentRole,
      task.assigned_to === currentUserId,
      task.assigned_by === currentUserId,
    )
  }

  async function handleDelete(task: Task) {
    const ok = await confirm({
      title: `Hapus tugas "${task.title}"?`,
      description:
        'Tugas disembunyikan dari daftar & papan, tapi riwayat dan diskusinya tetap ' +
        'tersimpan dan masih bisa dipulihkan oleh manajemen. Manajemen akan menerima ' +
        'notifikasi penghapusan ini.',
      confirmText: 'Hapus tugas',
    })
    if (!ok) return

    // Kartu dilepas duluan supaya papan terasa langsung menanggapi; kalau server
    // menolak, router.refresh() di bawah mengembalikannya apa adanya.
    setColumns(cols => cols.map(c => ({ ...c, tasks: c.tasks.filter(t => t.id !== task.id) })))

    const res = await deleteTaskFromBoardAction(task.id)
    if (res?.error) toast.error(res.error)
    else toast.success('Tugas dihapus')
    router.refresh()
  }

  function findTask(id: string): { task: Task; col: BoardColumnKey } | null {
    for (const c of columns) {
      const t = c.tasks.find(t => t.id === id)
      if (t) return { task: t, col: c.key }
    }
    return null
  }

  async function handleDrop(targetCol: BoardColumnKey) {
    setOverCol(null)
    const id = dragId
    setDragId(null)
    if (!id) return

    const found = findTask(id)
    if (!found) return
    if (found.col === targetCol) return

    if (!canMove(found.task)) {
      toast.error('Hanya pelaksana, pemberi tugas, atau Kepala RQ yang bisa memindahkan kartu ini.')
      return
    }

    const newStatus = columnToStatus(targetCol, found.task.status)

    if (newStatus === 'submitted') {
      setDiserahkan(found.task)
      return
    }

    // Optimistic move — kartu yang masuk Problem tanpa jenis diberi 'others'.
    const prev = columns
    setColumns(cols => {
      const moved: Task = {
        ...found.task,
        status: newStatus,
        problem_type: newStatus === 'problem' ? (found.task.problem_type ?? 'others') : null,
      }
      return cols.map(c => {
        if (c.key === found.col) return { ...c, tasks: c.tasks.filter(t => t.id !== id) }
        if (c.key === targetCol) return { ...c, tasks: [moved, ...c.tasks] }
        return c
      })
    })

    const res = await updateTaskStatusAction(id, newStatus)
    if (res?.error) {
      setColumns(prev) // revert
      toast.error(res.error)
      return
    }

    const label =
      newStatus === 'returned' ? 'dikembalikan'
      : newStatus === 'done' ? 'ditandai selesai'
      : newStatus === 'problem' ? 'ditandai bermasalah'
      : newStatus === 'in_progress' ? 'mulai dikerjakan'
      : 'dipindahkan'
    toast.success(`Task ${label}`)
    router.refresh()
  }

  async function handleProblemType(taskId: string, type: TaskProblemType) {
    const prev = columns
    setColumns(cols => cols.map(c => ({
      ...c,
      tasks: c.tasks.map(t => (t.id === taskId ? { ...t, problem_type: type } : t)),
    })))
    const res = await updateTaskProblemAction(taskId, type)
    if (res?.error) {
      setColumns(prev)
      toast.error(res.error)
    } else {
      router.refresh()
    }
  }

  function openTask(id: string) {
    if (didDragRef.current) return
    router.push(`/tasks/${id}`)
  }

  return (
    <>
    <div className="grid gap-3 items-start md:grid-cols-2 xl:grid-cols-5">
      {columns.map(col => (
        <div
          key={col.key}
          onDragOver={e => { e.preventDefault(); setOverCol(col.key) }}
          onDragLeave={() => setOverCol(c => (c === col.key ? null : c))}
          onDrop={() => handleDrop(col.key)}
          // Kolom = baki bertint; kartu di dalamnya bg-card (putih) agar terlihat
          // terpisah. Tanpa ini kolom dan kartu sama-sama putih di mode terang.
          className="rounded-2xl bg-muted/70 dark:bg-muted/20 p-3 min-h-[300px] transition-colors"
          style={overCol === col.key ? { borderColor: COLUMN_ACCENT[col.key], background: 'color-mix(in srgb, ' + COLUMN_ACCENT[col.key] + ' 6%, transparent)' } : undefined}
        >
          <div className="flex items-center justify-between px-1 pb-2.5 mb-1">
            <div className="flex items-center gap-2 text-sm font-bold">
              <span className="w-2 h-2 rounded-full" style={{ background: COLUMN_ACCENT[col.key] }} />
              {col.label}
            </div>
            <span className="text-xs font-semibold text-muted-foreground bg-card px-2 py-0.5 rounded-md tabular-nums">{col.tasks.length}</span>
          </div>

          <div className="space-y-2">
            {col.tasks.length === 0 && (
              <p className="text-xs text-muted-foreground/60 text-center py-6">Kosong</p>
            )}
            {col.tasks.map(task => {
              const movable = canMove(task)
              const pr = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.middle
              const wt = WEIGHT_STYLE[task.weight] ?? WEIGHT_STYLE.medium
              const problem = col.key === 'problem'
                ? PROBLEM_STYLE[task.problem_type ?? 'others']
                : null
              // Kartu di kolom Review yang menunggu review orang ini.
              const needsMyReview =
                col.key === 'submitted' &&
                (task.assigned_by === currentUserId || currentRole === 'kepala_rq')
              const overdue = task.due_date && task.status !== 'done' && new Date(task.due_date) < new Date(new Date().toDateString())
              const rk = ringkas[task.id]

              return (
                <div
                  key={task.id}
                  draggable={movable}
                  onDragStart={() => { if (!movable) return; setDragId(task.id); didDragRef.current = false }}
                  onDrag={() => { didDragRef.current = true }}
                  onDragEnd={() => { setDragId(null); setOverCol(null); setTimeout(() => { didDragRef.current = false }, 50) }}
                  onClick={() => openTask(task.id)}
                  title={movable ? undefined : 'Hanya pelaksana, pemberi tugas, atau Kepala RQ yang bisa memindahkan kartu ini'}
                  className={cn(
                    'rounded-xl border p-3.5 shadow-[0_1px_2px_rgb(23_33_31/0.05)] transition hover:shadow-md',
                    movable ? 'cursor-grab active:cursor-grabbing hover:border-foreground/30' : 'cursor-pointer',
                    !problem && 'bg-card',
                  )}
                  style={{
                    ...(problem ? { borderColor: problem.border, background: problem.bg } : {}),
                    ...(dragId === task.id ? { opacity: 0.5 } : {}),
                    ...(needsMyReview ? { boxShadow: `inset 3px 0 0 ${COLUMN_ACCENT.submitted}` } : {}),
                  }}
                >
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {task.jenis && (
                      <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold">
                        <TitikJenis jenis={task.jenis} />{labelJenis(task.jenis)}
                      </span>
                    )}
                    {task.assignee?.role && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: 'var(--accent-warm-wash)', color: 'var(--warning)' }}>
                        {ROLE_LABELS[task.assignee.role]}
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: pr.bg, color: pr.color }}>
                      {TASK_PRIORITY_LABELS[task.priority] ?? task.priority}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: wt.bg, color: wt.color }}>
                      {TASK_WEIGHT_LABELS[task.weight] ?? task.weight}
                    </span>
                    {task.status === 'returned' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: 'var(--destructive-wash)', color: 'var(--destructive)' }}>Dikembalikan</span>
                    )}
                    {needsMyReview && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: 'var(--warning-wash)', color: 'var(--warning)' }}>
                        Perlu kamu review
                      </span>
                    )}
                  </div>

                  <p className={`text-sm font-semibold leading-snug ${task.status === 'done' ? 'line-through text-muted-foreground' : ''}`}>
                    {task.title}
                  </p>

                  {/* Relasi menunggu — ditampilkan hanya selama tugasnya belum
                      selesai; kartu Done yang "menunggu" hanya menambah bising. */}
                  {task.status !== 'done' && dependensi[task.id] && (dependensi[task.id].menunggu > 0 || dependensi[task.id].ditunggu > 0) && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {dependensi[task.id].menunggu > 0 && (
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                          style={dependensi[task.id].bentrok
                            ? { background: 'var(--destructive-wash)', color: 'var(--destructive)' }
                            : { background: 'var(--muted)', color: 'var(--muted-foreground)' }}
                        >
                          ⏳ Menunggu {dependensi[task.id].menunggu} tugas{dependensi[task.id].bentrok ? ' · bentrok' : ''}
                        </span>
                      )}
                      {dependensi[task.id].ditunggu > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: 'var(--warning-wash)', color: 'var(--warning)' }}>
                          Ditunggu {dependensi[task.id].ditunggu} tugas
                        </span>
                      )}
                    </div>
                  )}

                  {/* Jenis hambatan — hanya di kolom Problem, bisa diubah langsung */}
                  {problem && (
                    <div className="mt-2" onClick={e => e.stopPropagation()}>
                      {movable ? (
                        <select
                          value={task.problem_type ?? 'others'}
                          onChange={e => handleProblemType(task.id, e.target.value as TaskProblemType)}
                          aria-label={`Jenis hambatan untuk ${task.title}`}
                          className="w-full rounded-md border bg-background px-2 py-1 text-[11px] font-medium"
                          style={{ borderColor: problem.border, color: problem.dot }}
                        >
                          {PROBLEM_ORDER.map(p => (
                            <option key={p} value={p}>{TASK_PROBLEM_LABELS[p]}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: problem.dot }}>
                          <span className="h-2 w-2 rounded-full" style={{ background: problem.dot }} aria-hidden />
                          {TASK_PROBLEM_LABELS[task.problem_type ?? 'others']}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Progres rincian — batang tipis, hanya bila tugasnya punya rincian. */}
                  {rk && rk.subTotal > 0 && (
                    <div
                      className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label="Progres rincian"
                      aria-valuemin={0}
                      aria-valuemax={rk.subTotal}
                      aria-valuenow={rk.subSelesai}
                    >
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{
                          width: `${Math.round((rk.subSelesai / rk.subTotal) * 100)}%`,
                          background: rk.subSelesai === rk.subTotal ? 'var(--success)' : 'var(--primary)',
                        }}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-muted-foreground">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      {task.due_date && (
                        <span className={overdue ? 'text-destructive font-medium' : ''}>
                          {(overdue ? '⚠ ' : '') + new Date(task.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                      {rk && rk.subTotal > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums" title={`${rk.subSelesai} dari ${rk.subTotal} rincian selesai`}>
                          <ListChecks className="h-3 w-3" aria-hidden />{rk.subSelesai}/{rk.subTotal}
                        </span>
                      )}
                      {adaHasil(task) && (
                        <span className="inline-flex items-center gap-1" title="Hasil sudah diisi">
                          <FileCheck2 className="h-3 w-3" aria-hidden />Hasil
                        </span>
                      )}
                      {rk && rk.komentar > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums" title={`${rk.komentar} komentar`}>
                          <MessageSquare className="h-3 w-3" aria-hidden />{rk.komentar}
                        </span>
                      )}
                    </span>
                    {task.assignee && (
                      canRemove(task) ? (
                        /*
                          Avatar merangkap tombol hapus: inisial berganti jadi
                          ikon sampah saat ditunjuk. Bertukar di tempat, bukan
                          memunculkan tombol baru di sebelahnya — kartu papan
                          sudah padat, dan tombol yang menyembul akan menggeser
                          isi kartu tepat saat kursor mendekat.

                          onClick menghentikan rambatan supaya kartu di
                          belakangnya tidak ikut terbuka, dan draggable={false}
                          supaya menekan tombolnya tidak malah memulai seretan.

                          Di peranti sentuh tidak ada "menunjuk", jadi ikonnya
                          ditampilkan sejak awal — tanpa itu tombolnya tidak akan
                          pernah bisa ditemukan di HP.
                        */
                        <button
                          type="button"
                          draggable={false}
                          onClick={e => { e.stopPropagation(); handleDelete(task) }}
                          title={`Hapus tugas — ditugaskan ke ${task.assignee.display_name}`}
                          aria-label={`Hapus tugas ${task.title}`}
                          className="group/av relative w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/50"
                        >
                          <span className="group-hover/av:opacity-0 group-focus-visible/av:opacity-0 [@media(hover:none)]:opacity-0">
                            {initials(task.assignee.display_name)}
                          </span>
                          <Trash2 className="absolute h-3.5 w-3.5 opacity-0 group-hover/av:opacity-100 group-focus-visible/av:opacity-100 [@media(hover:none)]:opacity-100" />
                        </button>
                      ) : (
                        <span
                          className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium"
                          title={task.assignee.display_name}
                        >
                          {initials(task.assignee.display_name)}
                        </span>
                      )
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>

    <Dialog open={diserahkan !== null} onOpenChange={buka => { if (!buka) setDiserahkan(null) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Serahkan tugas</DialogTitle>
          <DialogDescription>{diserahkan?.title}</DialogDescription>
        </DialogHeader>
        {diserahkan && (
          <FormHasil
            key={diserahkan.id}
            task={diserahkan}
            serahkan
            onSelesai={() => setDiserahkan(null)}
            onBatal={() => setDiserahkan(null)}
          />
        )}
      </DialogContent>
    </Dialog>
    </>
  )
}

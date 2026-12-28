'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Calendar, Clock, FileCheck2, Link2, ListChecks, MessageSquare, MoreHorizontal, Trash2 } from 'lucide-react'
import { updateTaskStatusAction, updateTaskProblemAction, deleteTaskFromBoardAction } from '@/app/actions/tasks'
import {
  ROLE_LABELS, TASK_PRIORITY_LABELS, TASK_PROBLEM_LABELS,
  canMoveTaskOnBoard, canDeleteTask,
} from '@/lib/auth/permissions'
import { labelJenis } from '@/lib/tasks/jenis'
import { FormHasil } from '@/components/tasks/HasilTugas'
import { adaHasil } from '@/lib/tasks/hasil'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TitikJenis } from '@/components/tasks/JenisTugas'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { KELAS_TENGGAT, teksTenggat } from '@/lib/tasks/tenggat'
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

const PROBLEM_ORDER: TaskProblemType[] = ['bottleneck', 'blocked', 'wip_limit', 'others']

/** Status target ketika kartu dijatuhkan di sebuah kolom. */
function columnToStatus(target: BoardColumnKey, current: TaskStatus): TaskStatus {
  if (target === 'todo') return current === 'submitted' ? 'returned' : 'todo'
  if (target === 'in_progress') return 'in_progress'
  if (target === 'problem') return 'problem'
  if (target === 'submitted') return 'submitted'
  return 'done'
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
  const [kolomHp, setKolomHp] = useState<BoardColumnKey>('todo')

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

  function handleDrop(targetCol: BoardColumnKey) {
    setOverCol(null)
    const id = dragId
    setDragId(null)
    if (id) pindahkan(id, targetCol)
  }

  /** Dipakai seretan maupun menu kartu; aturan izinnya satu. */
  async function pindahkan(id: string, targetCol: BoardColumnKey) {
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

    // Optimistic move — kartu yang masuk Terhambat tanpa jenis diberi 'others'.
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
      : newStatus === 'problem' ? 'ditandai terhambat'
      : newStatus === 'in_progress' ? 'mulai dikerjakan'
      : 'dipindahkan'
    toast.success(`Tugas ${label}`)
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
    {/* HP: satu status sekali lihat. Lima kolom bertumpuk memaksa menggulir jauh. */}
    <div role="group" aria-label="Pilih status" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      {columns.map(col => (
        <button
          key={col.key}
          type="button"
          aria-pressed={kolomHp === col.key}
          onClick={() => setKolomHp(col.key)}
          className={cn(
            'inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] border px-3.5 text-[13px] font-semibold',
            kolomHp === col.key ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
          )}
        >
          {col.label}<span className="tabular-nums">{col.tasks.length}</span>
        </button>
      ))}
    </div>

    <div className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {columns.map(col => (
        <section
          key={col.key}
          aria-label={col.label}
          onDragOver={e => { e.preventDefault(); setOverCol(col.key) }}
          onDragLeave={() => setOverCol(c => (c === col.key ? null : c))}
          onDrop={() => handleDrop(col.key)}
          // Kolom = baki bertint; kartu di dalamnya bg-card supaya terlihat terpisah.
          className={cn('min-w-0 rounded-2xl transition-colors md:min-h-40 md:bg-muted md:p-3 md:dark:bg-muted/30', kolomHp !== col.key && 'max-md:hidden')}
          style={overCol === col.key ? { background: `color-mix(in srgb, ${COLUMN_ACCENT[col.key]} 10%, var(--muted))` } : undefined}
        >
          <div className="mb-2.5 flex items-center gap-2 px-1 py-0.5 text-sm max-md:hidden">
            <span className="h-2 w-2 rounded-full" style={{ background: COLUMN_ACCENT[col.key] }} aria-hidden />
            <h2 className="font-sans text-sm font-semibold">{col.label}</h2>
            <span className="ml-auto text-[13px] tabular-nums text-muted-foreground">{col.tasks.length}</span>
          </div>

          <div className="space-y-2.5">
            {col.tasks.length === 0 && (
              <p className="py-6 text-center text-[13px] text-muted-foreground max-md:rounded-xl max-md:border max-md:border-dashed">Tidak ada tugas</p>
            )}
            {col.tasks.map(task => {
              const movable = canMove(task)
              return (
                <Kartu
                  key={task.id}
                  task={task}
                  movable={movable}
                  diseret={dragId === task.id}
                  perluPeriksa={col.key === 'submitted' && (task.assigned_by === currentUserId || currentRole === 'kepala_rq')}
                  relasi={dependensi[task.id]}
                  ringkas={ringkas[task.id]}
                  onDragStart={() => { setDragId(task.id); didDragRef.current = false }}
                  onDrag={() => { didDragRef.current = true }}
                  onDragEnd={() => { setDragId(null); setOverCol(null); setTimeout(() => { didDragRef.current = false }, 50) }}
                  onBuka={() => openTask(task.id)}
                  onHambatan={type => handleProblemType(task.id, type)}
                  tujuan={movable ? columns.filter(c => c.key !== col.key).map(c => ({ key: c.key, label: c.label })) : []}
                  onPindah={target => pindahkan(task.id, target)}
                  onHapus={canRemove(task) ? () => handleDelete(task) : undefined}
                />
              )
            })}
          </div>
        </section>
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

/**
 * Satu kartu. Urutannya: jenis dan SATU tanda penting, judul, hal yang
 * menahan, lalu tenggat dan pemegang. Nilai biasa (prioritas & bobot sedang)
 * tidak ditulis di sini; lengkapnya ada di halaman rincian.
 */
function Kartu({
  task, movable, diseret, perluPeriksa, relasi, ringkas: rk, tujuan,
  onDragStart, onDrag, onDragEnd, onBuka, onHambatan, onPindah, onHapus,
}: {
  task: Task
  movable: boolean
  diseret: boolean
  perluPeriksa: boolean
  relasi?: RingkasDependensi
  ringkas?: RingkasKartu
  tujuan: { key: BoardColumnKey; label: string }[]
  onDragStart: () => void
  onDrag: () => void
  onDragEnd: () => void
  onBuka: () => void
  onHambatan: (type: TaskProblemType) => void
  onPindah: (target: BoardColumnKey) => void
  onHapus?: () => void
}) {
  const selesai = task.status === 'done'
  const tenggat = teksTenggat(task)
  const tanda = perluPeriksa ? { teks: 'Periksa', kelas: 'bg-warning-wash text-warning' }
    : task.status === 'returned' ? { teks: 'Dikembalikan', kelas: 'bg-warning-wash text-warning' }
    : task.priority === 'high' && !selesai ? { teks: TASK_PRIORITY_LABELS.high, kelas: 'bg-destructive-wash text-destructive' }
    : null
  const pemegang = task.assignee ? ROLE_LABELS[task.assignee.role] ?? task.assignee.display_name : 'Belum ada pemegang'
  const hambatan = task.problem_type ?? 'others'

  return (
    <article
      draggable={movable}
      onDragStart={() => { if (movable) onDragStart() }}
      onDrag={onDrag}
      onDragEnd={onDragEnd}
      onClick={onBuka}
      title={movable ? undefined : 'Hanya pelaksana, pemberi tugas, atau Kepala RQ yang bisa memindahkan kartu ini'}
      className={cn(
        'flex flex-col gap-2 rounded-xl border bg-card px-3.5 pb-1.5 pt-3 transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-sm',
        movable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
        diseret && 'opacity-50',
      )}
    >
      {(task.jenis || tanda) && (
        <div className="flex min-h-[22px] items-center gap-2">
          {task.jenis && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <TitikJenis jenis={task.jenis} />{labelJenis(task.jenis)}
            </span>
          )}
          {tanda && <span className={cn('ml-auto whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold', tanda.kelas)}>{tanda.teks}</span>}
        </div>
      )}

      <h3 className="text-pretty break-words font-sans text-sm font-semibold leading-snug">
        <Link href={`/tasks/${task.id}`} draggable={false} onClick={e => e.stopPropagation()} className={cn('rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', selesai && 'text-muted-foreground')}>
          {task.title}
        </Link>
      </h3>

      {!selesai && relasi && relasi.menunggu > 0 && (
        <p className={cn('flex items-center gap-1.5 text-xs font-medium', relasi.bentrok ? 'text-destructive' : 'text-warning')}>
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />Menunggu {relasi.menunggu} tugas lain{relasi.bentrok && ', jadwalnya bentrok'}
        </p>
      )}
      {!selesai && relasi && relasi.ditunggu > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden />Ditunggu {relasi.ditunggu} tugas lain
        </p>
      )}

      {task.status === 'problem' && (movable ? (
        <select
          value={hambatan}
          onClick={e => e.stopPropagation()}
          onChange={e => onHambatan(e.target.value as TaskProblemType)}
          aria-label={`Jenis hambatan untuk ${task.title}`}
          className="h-8 w-full rounded-lg border border-input bg-card px-2 text-xs font-medium text-destructive max-md:h-11 max-md:text-base [&>option]:text-foreground"
        >
          {PROBLEM_ORDER.map(p => <option key={p} value={p}>{TASK_PROBLEM_LABELS[p]}</option>)}
        </select>
      ) : <p className="text-xs font-medium text-destructive">{TASK_PROBLEM_LABELS[hambatan]}</p>)}

      {rk && rk.subTotal > 0 && (
        <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Progres rincian" aria-valuemin={0} aria-valuemax={rk.subTotal} aria-valuenow={rk.subSelesai}>
          <div className="h-full rounded-full" style={{ width: `${Math.round((rk.subSelesai / rk.subTotal) * 100)}%`, background: rk.subSelesai === rk.subTotal ? 'var(--success)' : 'var(--primary)' }} />
        </div>
      )}

      {(tenggat || adaHasil(task) || (rk && (rk.subTotal > 0 || rk.komentar > 0))) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {tenggat && <span className={cn('inline-flex items-center gap-1', KELAS_TENGGAT[tenggat.tone])}><Calendar className="h-3.5 w-3.5" aria-hidden />{tenggat.text}</span>}
          {rk && rk.subTotal > 0 && <span className="inline-flex items-center gap-1 tabular-nums" title={`${rk.subSelesai} dari ${rk.subTotal} rincian selesai`}><ListChecks className="h-3.5 w-3.5" aria-hidden />{rk.subSelesai}/{rk.subTotal}</span>}
          {adaHasil(task) && <span className="inline-flex items-center gap-1" title="Hasil sudah diisi"><FileCheck2 className="h-3.5 w-3.5" aria-hidden />Hasil</span>}
          {rk && rk.komentar > 0 && <span className="inline-flex items-center gap-1 tabular-nums" title={`${rk.komentar} komentar`}><MessageSquare className="h-3.5 w-3.5" aria-hidden />{rk.komentar}</span>}
        </div>
      )}

      <div className="flex min-h-8 items-center gap-2 border-t pt-1 text-[13px] font-medium">
        <span className="min-w-0 flex-1 truncate" title={task.assignee?.display_name}>{pemegang}</span>
        {(tujuan.length > 0 || onHapus) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Pilihan untuk ${task.title}`}
              draggable={false}
              onClick={e => e.stopPropagation()}
              className="-mr-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11 max-md:w-11"
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            {/* Peristiwa React merambat lewat portal; tanpa ini memilih menu ikut membuka kartunya. */}
            <DropdownMenuContent align="end" className="w-52" onClick={e => e.stopPropagation()}>
              {tujuan.length > 0 && <DropdownMenuLabel>Pindahkan ke</DropdownMenuLabel>}
              {tujuan.map(t => (
                <DropdownMenuItem key={t.key} className="gap-2 py-1.5 max-md:min-h-11" onSelect={() => onPindah(t.key)}>
                  <span className="h-2 w-2 rounded-full" style={{ background: COLUMN_ACCENT[t.key] }} aria-hidden />{t.label}
                </DropdownMenuItem>
              ))}
              {tujuan.length > 0 && onHapus && <DropdownMenuSeparator />}
              {onHapus && <DropdownMenuItem variant="destructive" className="gap-2 py-1.5 max-md:min-h-11" onSelect={onHapus}><Trash2 />Hapus tugas</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </article>
  )
}

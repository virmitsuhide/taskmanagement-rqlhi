import Link from 'next/link'
import { TaskStatusBadge, TaskPriorityBadge } from '@/components/tasks/TaskStatusBadge'
import { TitikJenis } from '@/components/tasks/JenisTugas'
import { labelJenis } from '@/lib/tasks/jenis'
import { KELAS_TENGGAT, teksTenggat } from '@/lib/tasks/tenggat'
import { cn } from '@/lib/utils'
import type { Task } from '@/types'

interface Props {
  task: Task
  /** Baris keterangan asal/penerima tugas di bawah judul. */
  sourceLine?: string
}

/**
 * Satu baris tugas; seluruh baris menaut ke rincian. Lencana hanya untuk hal
 * yang tidak biasa, supaya judul dan tenggatnya yang terbaca lebih dulu.
 */
export function TaskRow({ task, sourceLine }: Props) {
  const due = teksTenggat(task)
  const done = task.status === 'done'
  const returned = task.status === 'returned' && task.return_notes
  return (
    <Link
      href={`/tasks/${task.id}`}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-t py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_auto_104px]"
    >
      <span className="min-w-0">
        <span className={cn('block text-pretty text-sm font-semibold leading-snug', done && 'text-muted-foreground')}>{task.title}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {task.jenis && <span className="inline-flex shrink-0 items-center gap-1.5 font-medium"><TitikJenis jenis={task.jenis} />{labelJenis(task.jenis)}</span>}
          {task.jenis && sourceLine && <span aria-hidden>·</span>}
          <span className="truncate">
            {sourceLine}
            {returned && <>{sourceLine ? ' · ' : ''}dikembalikan: &ldquo;{task.return_notes}&rdquo;</>}
          </span>
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5 max-sm:empty:hidden max-sm:col-span-2 max-sm:row-start-2 sm:justify-end">
        {task.priority === 'high' && !done && <TaskPriorityBadge priority="high" />}
        {!done && task.status !== 'todo' && <TaskStatusBadge status={task.status} />}
      </span>
      <span className={cn('text-right text-[13px] max-sm:col-start-2 max-sm:row-start-1', due ? KELAS_TENGGAT[due.tone] : 'text-muted-foreground')}>
        {due?.text ?? 'Tanpa tenggat'}
      </span>
    </Link>
  )
}

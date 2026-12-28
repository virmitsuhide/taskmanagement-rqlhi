import { tanggalWIB } from '@/lib/rq/ujian'
import type { Task } from '@/types'

/** Selisih hari (kalender WIB) dari hari ini ke tenggat; negatif = lewat. */
export function daysUntil(dueDate: string | null): number | null {
  if (!dueDate) return null
  return Math.round((Date.parse(dueDate.slice(0, 10)) - Date.parse(tanggalWIB(new Date()))) / 86_400_000)
}

export interface TeksTenggat { text: string; tone: 'danger' | 'strong' | 'muted' }

/** Tenggat dalam kata yang langsung terbaca: "Lewat 8 hari", "Besok", "10 Jan". */
export function teksTenggat(task: Pick<Task, 'due_date' | 'status'>): TeksTenggat | null {
  const days = daysUntil(task.due_date)
  if (days === null || !task.due_date) return null
  const tgl = (o: Intl.DateTimeFormatOptions) =>
    new Date(`${task.due_date!.slice(0, 10)}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC', ...o })
  if (task.status === 'done') return { text: tgl({}), tone: 'muted' }
  if (days < 0) return { text: `Lewat ${-days} hari`, tone: 'danger' }
  if (days === 0) return { text: 'Hari ini', tone: 'strong' }
  if (days === 1) return { text: 'Besok', tone: 'strong' }
  if (days <= 7) return { text: tgl({ weekday: 'short' }), tone: 'muted' }
  return { text: tgl(days > 180 ? { year: 'numeric' } : {}), tone: 'muted' }
}

export const KELAS_TENGGAT: Record<TeksTenggat['tone'], string> = {
  danger: 'font-semibold text-destructive',
  strong: 'font-semibold text-foreground',
  muted: 'text-muted-foreground',
}

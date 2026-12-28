'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ExternalLink, FileCheck2, Loader2, Pencil } from 'lucide-react'
import { simpanHasilAction, updateTaskStatusAction } from '@/app/actions/tasks'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { adaHasil, MAKS_HASIL, wajibHasil, type IsianHasil } from '@/lib/tasks/hasil'
import type { Task } from '@/types'

type TugasHasil = Pick<Task, 'id' | 'status' | 'jenis' | 'hasil' | 'hasil_tautan'>

function pendek(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

/** Isi hasil: tulisan lalu daftar tautannya. */
export function IsiHasil({ task }: { task: Pick<Task, 'hasil' | 'hasil_tautan'> }) {
  return (
    <div className="space-y-2">
      {task.hasil && <p className="whitespace-pre-line break-words text-sm">{task.hasil}</p>}
      {!!task.hasil_tautan?.length && (
        <ul className="space-y-1">
          {task.hasil_tautan.map(t => (
            <li key={t}>
              <a href={t} target="_blank" rel="noopener noreferrer" title={t}
                className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{pendek(t)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Form hasil. `serahkan` = sekaligus memindahkan tugas ke Diserahkan. */
export function FormHasil({ task, serahkan, onSelesai, onBatal }: {
  task: TugasHasil
  serahkan: boolean
  onSelesai?: () => void
  onBatal?: () => void
}) {
  const router = useRouter()
  const [isian, setIsian] = useState<IsianHasil>({ hasil: task.hasil ?? '', tautan: (task.hasil_tautan ?? []).join('\n') })
  const [error, setError] = useState<string | null>(null)
  const [pending, mulai] = useTransition()
  const wajib = wajibHasil(task)

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        setError(null)
        mulai(async () => {
          const r = serahkan
            ? await updateTaskStatusAction(task.id, 'submitted', undefined, isian)
            : await simpanHasilAction(task.id, isian)
          if (r.error) { setError(r.error); return }
          toast.success(serahkan ? 'Tugas diserahkan' : 'Hasil disimpan')
          onSelesai?.()
          router.refresh()
        })
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`hasil-${task.id}`}>Hasil {wajib ? '' : '(opsional)'}</Label>
        <Textarea id={`hasil-${task.id}`} rows={3} maxLength={MAKS_HASIL} value={isian.hasil}
          onChange={e => setIsian({ ...isian, hasil: e.target.value })}
          placeholder="Apa yang sudah dikerjakan dan bagaimana hasilnya" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`tautan-${task.id}`}>Tautan bukti (opsional)</Label>
        <Textarea id={`tautan-${task.id}`} rows={2} value={isian.tautan} inputMode="url"
          onChange={e => setIsian({ ...isian, tautan: e.target.value })}
          placeholder="https://drive.google.com/..." />
        <p className="text-xs text-muted-foreground">
          Satu tautan per baris. Pastikan pemeriksa punya izin membukanya.
          {wajib && ' Assignment perlu diisi hasil atau tautannya.'}
        </p>
      </div>
      {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
          {serahkan ? 'Serahkan untuk diperiksa' : 'Simpan hasil'}
        </Button>
        {onBatal && <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={onBatal}>Batal</Button>}
      </div>
    </form>
  )
}

/** Kartu hasil di halaman tugas: dibaca pemeriksa, bisa diperbaiki pelaksana. */
export function PanelHasil({ task, bolehUbah }: { task: TugasHasil; bolehUbah: boolean }) {
  const [ubah, setUbah] = useState(false)
  const ada = adaHasil(task)
  if (!ada && task.status !== 'submitted') return null
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b bg-muted/40 px-5 py-3">
        <FileCheck2 className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-heading text-lg font-medium">Hasil</h2>
        {bolehUbah && !ubah && (
          <Button type="button" size="sm" variant="ghost" className="ml-auto h-7" onClick={() => setUbah(true)}>
            <Pencil className="mr-1 h-3.5 w-3.5" />{ada ? 'Ubah' : 'Isi hasil'}
          </Button>
        )}
      </div>
      <div className="p-5">
        {ubah
          ? <FormHasil task={task} serahkan={false} onSelesai={() => setUbah(false)} onBatal={() => setUbah(false)} />
          : ada ? <IsiHasil task={task} /> : <p className="text-sm text-muted-foreground">Diserahkan tanpa keterangan hasil.</p>}
      </div>
    </section>
  )
}

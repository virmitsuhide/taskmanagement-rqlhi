'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { updateTaskStatusAction } from '@/app/actions/tasks'
import { FormHasil } from '@/components/tasks/HasilTugas'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { Task, TaskStatus } from '@/types'

type TugasLangkah = Pick<Task, 'id' | 'title' | 'status' | 'jenis' | 'hasil' | 'hasil_tautan'>

/** Bunyi tombol; `pendek` untuk bilah bawah di HP. */
function bunyi(dari: TaskStatus, ke: TaskStatus): { penuh: string; pendek: string } {
  switch (ke) {
    case 'in_progress': return dari === 'todo' ? { penuh: 'Mulai kerjakan', pendek: 'Mulai' } : { penuh: 'Kerjakan lagi', pendek: 'Kerjakan lagi' }
    case 'problem': return { penuh: 'Tandai terhambat', pendek: 'Terhambat' }
    case 'submitted': return { penuh: 'Serahkan untuk diperiksa', pendek: 'Serahkan' }
    case 'done': return { penuh: 'Nyatakan selesai', pendek: 'Selesai' }
    case 'returned': return { penuh: 'Kembalikan untuk diperbaiki', pendek: 'Kembalikan' }
    default: return { penuh: 'Kembali ke belum mulai', pendek: 'Belum mulai' }
  }
}

/** Langkah yang paling wajar berikutnya; hanya satu yang dibuat menonjol. */
function utama(status: TaskStatus, pilihan: TaskStatus[]): TaskStatus | undefined {
  const urut: TaskStatus[] = status === 'problem' ? ['in_progress'] : ['submitted', 'done', 'in_progress']
  return urut.find(s => pilihan.includes(s))
}

function useUbahStatus(task: TugasLangkah) {
  const router = useRouter()
  const [pending, mulai] = useTransition()
  const ubah = (ke: TaskStatus, catatan?: string, selesai?: () => void) => mulai(async () => {
    const r = await updateTaskStatusAction(task.id, ke, catatan)
    if (r?.error) { toast.error(r.error); return }
    toast.success('Status tugas diperbarui')
    selesai?.()
    router.refresh()
  })
  return { pending, ubah }
}

function FormKembalikan({ pending, onKirim, onBatal }: { pending: boolean; onKirim: (catatan: string) => void; onBatal: () => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={e => { e.preventDefault(); onKirim(String(new FormData(e.currentTarget).get('notes') ?? '').trim()) }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="catatan-kembali">Apa yang perlu diperbaiki?</Label>
        <Textarea id="catatan-kembali" name="notes" rows={3} required autoFocus />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>{pending ? 'Mengirim…' : 'Kembalikan tugas'}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={onBatal}>Batal</Button>
      </div>
    </form>
  )
}

/** Isi kartu "Langkah berikutnya" di kolom kanan (layar lebar). */
export function LangkahTugas({ task, pilihan }: { task: TugasLangkah; pilihan: TaskStatus[] }) {
  const { pending, ubah } = useUbahStatus(task)
  const [mengembalikan, setMengembalikan] = useState(false)
  const menonjol = utama(task.status, pilihan)
  // Yang menonjol lebih dulu, sisanya di bawahnya.
  const urut = [...pilihan].sort((a, b) => Number(b === menonjol) - Number(a === menonjol))
  return (
    <div className="space-y-2.5">
      {urut.map(ke => {
        if (ke === 'submitted') return <FormHasil key={ke} task={task} serahkan utama={ke === menonjol} />
        if (ke === 'returned' && mengembalikan) {
          return <FormKembalikan key={ke} pending={pending} onBatal={() => setMengembalikan(false)} onKirim={c => ubah(ke, c, () => setMengembalikan(false))} />
        }
        return (
          <Button key={ke} type="button" variant={ke === menonjol ? 'default' : 'outline'} disabled={pending} className="h-11 w-full"
            onClick={() => (ke === 'returned' ? setMengembalikan(true) : ubah(ke))}>
            {bunyi(task.status, ke).penuh}
          </Button>
        )
      })}
    </div>
  )
}

/** Bilah aksi di HP, menempel tepat di atas navigasi bawah (h-16). */
export function BilahLangkah({ task, pilihan }: { task: TugasLangkah; pilihan: TaskStatus[] }) {
  const { pending, ubah } = useUbahStatus(task)
  const [dialog, setDialog] = useState<'submitted' | 'returned' | null>(null)
  const menonjol = utama(task.status, pilihan)
  const urut = [...pilihan].sort((a, b) => Number(a === menonjol) - Number(b === menonjol))
  return (
    <>
      <div className="fixed inset-x-0 bottom-16 z-20 flex gap-2 border-t bg-card p-3 md:sticky md:bottom-0 md:justify-end md:px-8 lg:hidden print:hidden">
        {urut.map(ke => (
          <Button key={ke} type="button" variant={ke === menonjol ? 'default' : 'outline'} disabled={pending} className="h-12 flex-1 md:max-w-56"
            onClick={() => (ke === 'submitted' || ke === 'returned' ? setDialog(ke) : ubah(ke))}>
            {bunyi(task.status, ke).pendek}
          </Button>
        ))}
      </div>
      <Dialog open={dialog !== null} onOpenChange={b => { if (!b) setDialog(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialog === 'returned' ? 'Kembalikan tugas' : 'Serahkan tugas'}</DialogTitle>
            <DialogDescription>{task.title}</DialogDescription>
          </DialogHeader>
          {dialog === 'submitted' && <FormHasil task={task} serahkan onSelesai={() => setDialog(null)} onBatal={() => setDialog(null)} />}
          {dialog === 'returned' && <FormKembalikan pending={pending} onBatal={() => setDialog(null)} onKirim={c => ubah('returned', c, () => setDialog(null))} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

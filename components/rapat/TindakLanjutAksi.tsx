'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Loader2, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { simpanTindakLanjutAction, tandaiSelesaiAction } from '@/app/actions/papan-rapat'

/** Centang satu butir. `alasan` terisi = tidak bisa dicentang, dan kenapa. */
export function CentangButir({ id, label, selesai, alasan }: { id: string; label: string; selesai: boolean; alasan?: string }) {
  const [pending, mulai] = useTransition()
  return (
    <label className={cn('flex items-start gap-2 text-[13px] leading-snug', alasan ? 'cursor-default' : 'cursor-pointer')} title={alasan}>
      <input
        type="checkbox"
        checked={selesai}
        disabled={pending || Boolean(alasan)}
        className="mt-px h-[18px] w-[18px] shrink-0 accent-[var(--primary)]"
        onChange={e => {
          const nilai = e.target.checked
          mulai(async () => {
            const r = await tandaiSelesaiAction(id, nilai)
            if (r.error) toast.error(r.error)
          })
        }}
      />
      <span className={selesai ? 'font-medium text-success' : 'text-muted-foreground'}>{label}</span>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </label>
  )
}

/** Isi PIC, tenggat, dan catatan hasil langsung dari tabel. */
export function UbahTindakLanjut({ id, pic, tenggat, catatan, saranId }: {
  id: string; pic: string | null; tenggat: string | null; catatan: string | null; saranId: string
}) {
  const [buka, setBuka] = useState(false)
  const [pending, mulai] = useTransition()
  if (!buka) {
    return (
      <button type="button" onClick={() => setBuka(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline print:hidden">
        <Pencil className="h-3 w-3" />{catatan ? 'Ubah' : 'Isi catatan'}
      </button>
    )
  }
  return (
    <form
      className="space-y-1.5"
      onSubmit={e => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        mulai(async () => {
          const r = await simpanTindakLanjutAction(id, {
            pic: String(f.get('pic') ?? ''), tenggat: String(f.get('tenggat') ?? ''), catatan: String(f.get('catatan') ?? ''),
          })
          if (r.error) toast.error(r.error)
          else setBuka(false)
        })
      }}
    >
      <Input name="pic" list={saranId} defaultValue={pic ?? ''} maxLength={120} placeholder="PIC" aria-label="PIC" className="h-8 text-xs" />
      <Input name="tenggat" type="date" defaultValue={tenggat ?? ''} aria-label="Tenggat" className="h-8 text-xs" />
      <Textarea name="catatan" rows={2} defaultValue={catatan ?? ''} placeholder="Hasil tindak lanjut" aria-label="Catatan hasil" className="text-xs" />
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={pending} className="h-7 px-2.5 text-xs">
          {pending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}Simpan
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setBuka(false)} className="h-7 px-2.5 text-xs">Batal</Button>
      </div>
    </form>
  )
}

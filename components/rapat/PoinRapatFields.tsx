'use client'

import { useId } from 'react'
import { Plus, SplitSquareVertical, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { cn } from '@/lib/utils'
import { AGENDA_TAG_LABELS } from '@/lib/auth/permissions'
import { agendaTagStyle } from '@/lib/rapat/agenda-tags'
import { perluTindakan, TAG_BERTUGAS } from '@/lib/rapat/papan'
import { bisaDipecah } from '@/lib/rapat/pecah'
import type { ButirDraft, usePoinRapat } from '@/hooks/useMeetings'
import type { AgendaTag } from '@/types'

// Placeholder isi disesuaikan sifat — approval butuh detail objek yang disetujui.
const PLACEHOLDER: Record<AgendaTag, string> = {
  keputusan:     'Keputusan yang diambil...',
  informasi:     'Informasi yang disampaikan...',
  perlu_diskusi: 'Yang belum tuntas dan perlu dibahas lagi...',
  tindak_lanjut: 'Apa yang perlu ditindaklanjuti...',
  tugas:         'Tugas yang harus dikerjakan...',
  approval:      'Yang dimintakan persetujuan: sebutkan nominal dan pihaknya...',
  informasi_bph: 'Informasi yang diterima dari BPH...',
  bahas_bph:     'Bahan yang akan disampaikan di rapat BPH...',
}

interface Props {
  form: ReturnType<typeof usePoinRapat>
  sifatBoleh: AgendaTag[]
  /** Saran nama PIC; nama lain tetap boleh diketik. */
  saranPic: string[]
}

export function PoinRapatFields({ form, sifatBoleh, saranPic }: Props) {
  const idSaran = useId()
  const { poin } = form
  const jumlahButir = poin.reduce((n, p) => n + p.butir.length, 0)
  // Server membaca satu daftar datar; nomor butir dihitung melintasi poin.
  const awalan = poin.map((_, p) => poin.slice(0, p).reduce((n, x) => n + x.butir.length, 0))

  return (
    <Card className="gap-0 border py-0 shadow-sm ring-0">
      <input type="hidden" name="agenda_count" value={jumlahButir} />
      <datalist id={idSaran}>{saranPic.map(n => <option key={n} value={n} />)}</datalist>
      <CardHeader className="border-b bg-muted/40 py-3.5">
        <CardTitle>Poin Rapat</CardTitle>
        <CardDescription>
          Satu poin untuk satu pembahasan, misalnya Wisuda. Isinya butir-butir, dan tiap butir punya sifat sendiri.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 py-5">
        {poin.map((p, pi) => (
          <section key={pi} aria-label={`Poin ${pi + 1}`} className="overflow-hidden rounded-xl border bg-background">
            <div className="flex items-center gap-2 border-b bg-muted/40 p-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-foreground/10 text-xs font-semibold tabular-nums">
                {pi + 1}
              </span>
              <Input
                value={p.judul}
                onChange={e => form.ubahJudul(pi, e.target.value)}
                // Tanpa judul, butir-butirnya tidak bisa disatukan lagi saat notulen dibuka ulang.
                required={p.butir.length > 1}
                maxLength={120}
                aria-label={`Judul poin ${pi + 1}`}
                placeholder="Poin rapat, mis. Wisuda Akbar"
                className="bg-card font-semibold"
              />
              {poin.length > 1 && (
                <TombolHapus label={`Hapus poin ${pi + 1}`} onClick={() => {
                  const terisi = p.butir.some(b => b.discussion.trim())
                  if (!terisi || confirm(`Hapus poin ${p.judul || pi + 1} beserta ${p.butir.length} butirnya?`)) form.hapusPoin(pi)
                }} />
              )}
            </div>

            <div className="divide-y">
              {p.butir.map((b, bi) => (
                <Butir
                  key={bi}
                  n={awalan[pi] + bi}
                  butir={b}
                  judul={p.judul}
                  sifatBoleh={sifatBoleh}
                  idSaran={idSaran}
                  ubah={u => form.ubahButir(pi, bi, u)}
                  hapus={p.butir.length > 1 ? () => form.hapusButir(pi, bi) : undefined}
                  pecah={() => form.pecah(pi, bi)}
                />
              ))}
            </div>
            <div className="border-t p-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => form.tambahButir(pi)}>
                <Plus className="mr-1 h-3.5 w-3.5" />Tambah butir
              </Button>
            </div>
          </section>
        ))}
        <Button type="button" variant="outline" className="w-full" onClick={form.tambahPoin}>
          <Plus className="mr-1 h-4 w-4" />Tambah poin rapat
        </Button>
      </CardContent>
    </Card>
  )
}

function Butir({ n, butir, judul, sifatBoleh, idSaran, ubah, hapus, pecah }: {
  n: number
  butir: ButirDraft
  judul: string
  sifatBoleh: AgendaTag[]
  idSaran: string
  ubah: (u: Partial<ButirDraft>) => void
  hapus?: () => void
  pecah: () => void
}) {
  const tag = butir.tag as AgendaTag
  const hanyaCatatan = !perluTindakan({ tag })
  return (
    <div className="relative space-y-2.5 py-3.5 pl-5 pr-3">
      <span className={cn('absolute inset-y-0 left-0 w-1', agendaTagStyle(tag).bar)} aria-hidden />
      {/* Id lama dikirim balik: server memperbarui baris itu alih-alih membuat
          baru, supaya status di Papan Rapat tidak hilang saat disunting. */}
      {butir.id && <input type="hidden" name={`agenda_${n}_id`} value={butir.id} />}
      <input type="hidden" name={`agenda_${n}_tag`} value={tag} />
      <input type="hidden" name={`agenda_${n}_poin`} value={judul} />

      <div className="flex items-center gap-2">
        <Select value={tag} onValueChange={v => ubah({ tag: v })}>
          <SelectTrigger className="w-full sm:w-56" aria-label="Sifat butir"><SelectValue /></SelectTrigger>
          <SelectContent>
            {sifatBoleh.map(t => (
              <SelectItem key={t} value={t}>
                <span className="flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full', agendaTagStyle(t).bar)} aria-hidden />
                  {AGENDA_TAG_LABELS[t]}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hapus && <span className="ml-auto"><TombolHapus label="Hapus butir" onClick={hapus} /></span>}
      </div>

      <RichTextEditor
        value={butir.discussion}
        onChange={v => ubah({ discussion: v })}
        name={`agenda_${n}_discussion`}
        rows={2}
        placeholder={PLACEHOLDER[tag] ?? 'Isi butir...'}
        required
      />
      {bisaDipecah(butir.discussion) && (
        <button type="button" onClick={pecah} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
          <SplitSquareVertical className="h-3.5 w-3.5" />Pecah jadi butir per baris
        </button>
      )}

      {/* Kolom lama; hanya muncul bila sudah pernah diisi. Butir baru cukup satu kalimat. */}
      {TAG_BERTUGAS.includes(tag) && butir.follow_up && (
        <div className="space-y-1.5">
          <Label htmlFor={`fu-${n}`}>Tindak lanjut</Label>
          <Input id={`fu-${n}`} value={butir.follow_up} onChange={e => ubah({ follow_up: e.target.value })} name={`agenda_${n}_follow_up`} />
        </div>
      )}

      {tag !== 'approval' && (
        <div className="grid gap-2 sm:grid-cols-[1fr_11rem]">
          <Input
            list={idSaran}
            name={`agenda_${n}_pic`}
            value={butir.pic ?? ''}
            onChange={e => ubah({ pic: e.target.value })}
            maxLength={120}
            aria-label="Penanggung jawab"
            placeholder={hanyaCatatan ? 'PIC, bila perlu diteruskan (opsional)' : 'PIC, boleh di luar sistem'}
          />
          <Input type="date" name={`agenda_${n}_tenggat`} value={butir.tenggat ?? ''} onChange={e => ubah({ tenggat: e.target.value })} aria-label="Tenggat" />
        </div>
      )}

      {tag === 'approval' && (
        <label className="flex items-start gap-2.5 rounded-md border bg-muted/30 p-3 text-sm">
          <input
            type="checkbox"
            name={`agenda_${n}_butuh_biaya`}
            checked={butir.butuh_biaya ?? false}
            onChange={e => ubah({ butuh_biaya: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
          />
          <span>
            <span className="font-medium">Butuh biaya</span>
            <span className="block text-xs text-muted-foreground">
              Bila disetujui, bendahara wajib mengisi nominalnya di Papan Rapat.
            </span>
          </span>
        </label>
      )}
    </div>
  )
}

function TombolHapus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" size="sm" variant="ghost" onClick={onClick} aria-label={label}
      className="h-8 w-8 shrink-0 p-0 text-muted-foreground hover:text-destructive">
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  )
}

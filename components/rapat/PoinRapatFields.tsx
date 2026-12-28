'use client'

import { useId } from 'react'
import { Plus, SplitSquareVertical, Trash2, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
    <section aria-labelledby="judul-poin-rapat" className="space-y-4">
      <input type="hidden" name="agenda_count" value={jumlahButir} />
      <datalist id={idSaran}>{saranPic.map(n => <option key={n} value={n} />)}</datalist>
      <div>
        <h2 id="judul-poin-rapat" className="font-heading text-xl font-medium">Poin rapat</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Satu poin untuk satu pembahasan, misalnya Wisuda. Isinya butir-butir, dan tiap butir punya sifat sendiri.
        </p>
      </div>

      {poin.map((p, pi) => (
        <section key={pi} aria-label={`Poin ${pi + 1}`} className="rounded-2xl border bg-card">
          <div className="flex items-center gap-3 px-4 pb-2 pt-3 md:px-5">
            <span className="w-6 shrink-0 font-heading text-2xl leading-none tabular-nums text-accent-warm">{pi + 1}</span>
            <input
              value={p.judul}
              onChange={e => form.ubahJudul(pi, e.target.value)}
              // Tanpa judul, butir-butirnya tidak bisa disatukan lagi saat notulen dibuka ulang.
              required={p.butir.length > 1}
              maxLength={120}
              aria-label={`Judul poin ${pi + 1}`}
              placeholder="Judul poin, mis. Wisuda Akbar"
              className="h-11 min-w-0 flex-1 rounded-md border-b border-transparent bg-transparent font-heading text-xl font-medium outline-none transition-colors placeholder:text-muted-foreground hover:border-input focus-visible:border-primary"
            />
            {poin.length > 1 && (
              <TombolHapus label={`Hapus poin ${pi + 1}`} onClick={() => {
                const terisi = p.butir.some(b => b.discussion.trim())
                if (!terisi || confirm(`Hapus poin ${p.judul || pi + 1} beserta ${p.butir.length} butirnya?`)) form.hapusPoin(pi)
              }} />
            )}
          </div>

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
          <div className="border-t px-2 py-1.5 md:px-3">
            <Button type="button" variant="ghost" onClick={() => form.tambahButir(pi)} className="text-primary max-md:h-11">
              <Plus className="mr-1 h-4 w-4" />Tambah butir
            </Button>
          </div>
        </section>
      ))}
      <Button type="button" variant="outline" className="h-11 w-full" onClick={form.tambahPoin}>
        <Plus className="mr-1 h-4 w-4" />Tambah poin rapat
      </Button>
    </section>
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
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2.5 border-t px-4 py-4 md:grid-cols-[160px_minmax(0,1fr)_auto] md:px-5">
      {/* Id lama dikirim balik: server memperbarui baris itu alih-alih membuat
          baru, supaya status di Papan Rapat tidak hilang saat disunting. */}
      {butir.id && <input type="hidden" name={`agenda_${n}_id`} value={butir.id} />}
      <input type="hidden" name={`agenda_${n}_tag`} value={tag} />
      <input type="hidden" name={`agenda_${n}_poin`} value={judul} />

      <Select value={tag} onValueChange={v => ubah({ tag: v })}>
        <SelectTrigger
          aria-label="Sifat butir"
          className={cn('w-full font-semibold max-md:data-[size=default]:h-11 [&_svg]:text-current', agendaTagStyle(tag).badge)}
        >
          <span className="truncate">{AGENDA_TAG_LABELS[tag] ?? <SelectValue />}</span>
        </SelectTrigger>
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

      <div className="min-w-0 space-y-2.5 max-md:col-span-2 max-md:row-start-2">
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
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <span className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              list={idSaran}
              name={`agenda_${n}_pic`}
              value={butir.pic ?? ''}
              onChange={e => ubah({ pic: e.target.value })}
              maxLength={120}
              aria-label="Penanggung jawab"
              placeholder={hanyaCatatan ? 'PIC, bila perlu diteruskan' : 'PIC, boleh di luar sistem'}
              className="pl-9 max-md:h-11"
            />
          </span>
          <span className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground" aria-hidden>Tenggat</span>
            <Input type="date" name={`agenda_${n}_tenggat`} value={butir.tenggat ?? ''} onChange={e => ubah({ tenggat: e.target.value })} aria-label="Tenggat" className="min-w-0 max-md:h-11" />
          </span>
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

      <span className="max-md:col-start-2 max-md:row-start-1">{hapus && <TombolHapus label="Hapus butir" onClick={hapus} />}</span>
    </div>
  )
}

function TombolHapus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" size="sm" variant="ghost" onClick={onClick} aria-label={label}
      className="h-8 w-8 shrink-0 p-0 max-md:h-11 max-md:w-11 text-muted-foreground hover:text-destructive">
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  )
}

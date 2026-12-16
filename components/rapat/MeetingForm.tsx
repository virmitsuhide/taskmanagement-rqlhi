'use client'

import { useActionState, useCallback, useState } from 'react'
import { useAgendaItems, type AgendaItemDraft } from '@/hooks/useMeetings'
import { TawaranDraf, useDraf } from '@/components/formulir/useDraf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MEETING_TYPE_LABELS, AGENDA_TAG_LABELS, tagNotulenUntuk } from '@/lib/auth/permissions'
import { agendaTagStyle } from '@/lib/rapat/agenda-tags'
import type { MeetingType, AgendaTag, Meeting, AgendaItem } from '@/types'

// Tag yang memunculkan kolom "Tindak Lanjut" — isinya bisa dijadikan task
// lewat tombol "Buat Task" di halaman detail rapat.
const TAGS_WITH_FOLLOW_UP: AgendaTag[] = ['tindak_lanjut']

// Placeholder isi diskusi disesuaikan tag — approval butuh detail objek yang disetujui.
const DISCUSSION_PLACEHOLDER: Record<AgendaTag, string> = {
  keputusan:     'Keputusan yang diambil dalam rapat...',
  informasi:     'Informasi yang disampaikan...',
  perlu_diskusi: 'Poin yang belum tuntas dan perlu dibahas di rapat berikutnya...',
  tindak_lanjut: 'Latar belakang tindak lanjut...',
  approval:      'Approval penggunaan anggaran / alokasi SDM / request pengurus — sebutkan nominal, pihak, dan hasil persetujuan...',
  informasi_bph: 'Informasi dari/untuk BPH yang perlu diketahui peserta rapat...',
  bahas_bph:     'Poin yang perlu dibawa dan dibahas di rapat BPH...',
}

/** Kelompok field bertajuk, dipisah garis dari kelompok di atasnya. */
function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  )
}

/** Isian Detail Rapat. Dikendalikan state (bukan defaultValue) supaya ikut
 *  tersimpan di draf dan tidak dikosongkan React saat server menolak simpanan. */
interface DetailRapat {
  subject: string
  date: string
  location: string
  start_time: string
  end_time: string
  mc: string
  notulis: string
  participants: string
  peserta_izin: string
}

interface DrafRapat {
  jenis: MeetingType
  detail: DetailRapat
  items: AgendaItemDraft[]
}

interface Props {
  allowedTypes: MeetingType[]
  action: (prev: unknown, formData: FormData) => Promise<{ error?: string } | undefined>
  defaultValues?: Meeting & { agenda_items?: AgendaItem[] }
  submitLabel?: string
}

export function MeetingForm({ allowedTypes, action, defaultValues, submitLabel = 'Simpan Rapat' }: Props) {
  const [state, formAction, isPending] = useActionState(action, null)
  // Jenis rapat dilacak di sini karena kategori BPH hanya berlaku di Rapat
  // Manajemen & rapat Koor — daftar kategori ikut berubah saat jenisnya diganti.
  const [jenis, setJenis] = useState<MeetingType>(defaultValues?.type ?? allowedTypes[0])
  const tagBoleh = tagNotulenUntuk(jenis)
  const { items, add, remove, update, ganti } = useAgendaItems(
    defaultValues?.agenda_items?.map(a => ({
      id: a.id,
      tag: a.tag,
      discussion: a.discussion,
      follow_up: a.follow_up ?? '',
      butuh_biaya: a.butuh_biaya ?? false,
    }))
  )
  const [detail, setDetail] = useState<DetailRapat>(() => ({
    subject: defaultValues?.subject ?? '',
    date: defaultValues?.date ?? '',
    location: defaultValues?.location ?? '',
    start_time: defaultValues?.start_time ?? '',
    end_time: defaultValues?.end_time ?? '',
    mc: defaultValues?.mc ?? '',
    notulis: defaultValues?.notulis ?? '',
    participants: defaultValues?.participants?.join('\n') ?? '',
    peserta_izin: defaultValues?.peserta_izin?.join('\n') ?? '',
  }))
  const isi = (k: keyof DetailRapat) => ({
    value: detail[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const v = e.target.value
      setDetail(d => ({ ...d, [k]: v }))
    },
  })

  // Draf di perangkat: rapat baru punya satu draf, rapat yang disunting punya
  // draf sendiri per id. "Kosong" = belum ada yang berbeda dari isian awal, jadi
  // membuka halaman sunting lalu menutupnya tidak meninggalkan draf.
  const [awal] = useState(() => JSON.stringify({ jenis, detail, items }))
  const drafKosong = useCallback((d: DrafRapat) => JSON.stringify(d) === awal, [awal])
  const draf = useDraf<DrafRapat>(
    defaultValues?.id ? `rapat:${defaultValues.id}` : 'rapat:baru',
    { jenis, detail, items },
    { kosong: drafKosong, galat: state?.error },
  )
  function pulihkanDraf() {
    const d = draf.pulihkan()
    if (!d) return
    if (allowedTypes.includes(d.jenis)) setJenis(d.jenis)
    setDetail(d.detail)
    ganti(d.items)
  }

  return (
    <form action={formAction} onSubmit={draf.tandaiTerkirim} className="space-y-5">
      {draf.draf && <TawaranDraf waktu={draf.draf.waktu} onPulihkan={pulihkanDraf} onBuang={draf.buang} />}
      {defaultValues?.id && (
        <input type="hidden" name="meeting_id" value={defaultValues.id} />
      )}
      <input type="hidden" name="agenda_count" value={items.length} />
      {items.map((item, i) => (
        <input key={`tag-${i}`} type="hidden" name={`agenda_${i}_tag`} value={item.tag} />
      ))}
      {/* Id poin lama dikirim balik: server memperbarui baris itu alih-alih
          membuat baru, supaya status di Papan Rapat tidak hilang saat disunting. */}
      {items.map((item, i) => item.id && (
        <input key={`id-${i}`} type="hidden" name={`agenda_${i}_id`} value={item.id} />
      ))}

      {/* ── Detail rapat ─────────────────────────────────────────────────── */}
      <Card className="gap-0 border py-0 shadow-sm ring-0">
        <CardHeader className="border-b bg-muted/40 py-3.5">
          <CardTitle>Detail Rapat</CardTitle>
          <CardDescription>Waktu, tempat, dan siapa saja yang hadir.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 py-5">
          <FieldGroup title="Identitas">
            {/* Satu pilihan bukan pilihan — jenisnya cukup dititipkan diam-diam
                supaya form tidak memamerkan dropdown yang tak bisa diapa-apakan. */}
            {allowedTypes.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="type">Jenis Rapat</Label>
                <Select
                  name="type"
                  value={jenis}
                  onValueChange={v => {
                    const baru = v as MeetingType
                    setJenis(baru)
                    // Poin berkategori BPH tidak sah di jenis rapat yang baru — kembalikan ke Informasi.
                    const boleh = tagNotulenUntuk(baru)
                    items.forEach((it, i) => { if (!boleh.includes(it.tag as AgendaTag)) update(i, 'tag', 'informasi') })
                  }}
                  required
                >
                  <SelectTrigger id="type" className="w-full">
                    <SelectValue placeholder="Pilih jenis rapat" />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedTypes.map(t => (
                      <SelectItem key={t} value={t}>{MEETING_TYPE_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {defaultValues && (
                  <p className="text-xs text-muted-foreground">
                    Mengubahnya memindahkan rapat ini beserta notulennya, dan bisa
                    mengubah siapa saja yang berhak membacanya.
                  </p>
                )}
              </div>
            ) : (
              <input type="hidden" name="type" value={allowedTypes[0]} />
            )}

            <div className="space-y-1.5">
              <Label htmlFor="subject">Subjek / Topik</Label>
              <Input id="subject" name="subject" {...isi('subject')} required placeholder="Rapat bulanan divisi..." />
            </div>
          </FieldGroup>

          <FieldGroup title="Waktu & Tempat">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="date">Tanggal</Label>
                <Input id="date" name="date" type="date" {...isi('date')} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location">Tempat</Label>
                <Input id="location" name="location" {...isi('location')} placeholder="Ruang rapat..." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="start_time">Jam Mulai</Label>
                <Input id="start_time" name="start_time" type="time" {...isi('start_time')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end_time">Jam Selesai</Label>
                <Input id="end_time" name="end_time" type="time" {...isi('end_time')} />
              </div>
            </div>
          </FieldGroup>

          <FieldGroup title="Peran & Peserta">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mc">MC</Label>
                <Input id="mc" name="mc" {...isi('mc')} placeholder="Nama pembawa acara..." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notulis">Notulis</Label>
                <Input id="notulis" name="notulis" {...isi('notulis')} placeholder="Nama pencatat..." />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="participants">Peserta hadir</Label>
                <Textarea
                  id="participants"
                  name="participants"
                  rows={4}
                  {...isi('participants')}
                  placeholder="Nama peserta&#10;Nama peserta lain..."
                />
                <p className="text-xs text-muted-foreground">Tulis satu nama per baris.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="peserta_izin">Peserta izin</Label>
                <Textarea
                  id="peserta_izin"
                  name="peserta_izin"
                  rows={4}
                  {...isi('peserta_izin')}
                  placeholder="Nama yang izin (opsional)"
                />
                <p className="text-xs text-muted-foreground">Yang berhalangan hadir. Satu nama per baris.</p>
              </div>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      {/* ── Poin notulen ─────────────────────────────────────────────────── */}
      <Card className="gap-0 border py-0 shadow-sm ring-0">
        <CardHeader className="border-b bg-muted/40 py-3.5">
          <CardTitle>Poin Notulen</CardTitle>
          <CardDescription>
            {items.length} poin — warna di tepi kartu mengikuti tagnya.
          </CardDescription>
          <CardAction>
            <Button type="button" size="sm" variant="outline" onClick={add}>
              <Plus className="mr-1 h-3 w-3" />Tambah Poin
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="space-y-3 py-5">
          {items.map((item, i) => {
            const style = agendaTagStyle(item.tag)
            return (
              <div key={i} className="relative overflow-hidden rounded-lg border bg-background">
                <span className={cn('absolute inset-y-0 left-0 w-1', style.bar)} aria-hidden />

                <div className="flex items-center justify-between gap-2 border-b bg-muted/40 py-2 pl-4 pr-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-foreground/10 text-[11px] font-semibold tabular-nums">
                      {i + 1}
                    </span>
                    Poin {i + 1}
                  </span>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => remove(i)}
                      aria-label={`Hapus poin ${i + 1}`}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="space-y-3 p-4">
                  <div className="space-y-1.5">
                    <Label>Tag</Label>
                    <Select value={item.tag} onValueChange={v => update(i, 'tag', v)}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.entries(AGENDA_TAG_LABELS) as [AgendaTag, string][]).filter(([val]) => tagBoleh.includes(val)).map(([val, label]) => (
                          <SelectItem key={val} value={val}>
                            <span className="flex items-center gap-2">
                              <span className={cn('h-2 w-2 rounded-full', agendaTagStyle(val).bar)} aria-hidden />
                              {label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Diskusi / Isi</Label>
                    <RichTextEditor
                      value={item.discussion}
                      onChange={v => update(i, 'discussion', v)}
                      name={`agenda_${i}_discussion`}
                      rows={3}
                      placeholder={`${DISCUSSION_PLACEHOLDER[item.tag as AgendaTag] ?? 'Isi diskusi, keputusan, atau catatan...'} Gunakan **tebal**, *miring*, atau emoji 😊`}
                      required
                    />
                  </div>

                  {TAGS_WITH_FOLLOW_UP.includes(item.tag as AgendaTag) && (
                    <div className="space-y-1.5">
                      <Label>Tindak Lanjut</Label>
                      <Input
                        value={item.follow_up}
                        onChange={e => update(i, 'follow_up', e.target.value)}
                        name={`agenda_${i}_follow_up`}
                        placeholder="Apa yang perlu dilakukan?"
                      />
                    </div>
                  )}

                  {item.tag === 'approval' && (
                    <label className="flex items-start gap-2.5 rounded-md border bg-muted/30 p-3 text-sm">
                      <input
                        type="checkbox"
                        name={`agenda_${i}_butuh_biaya`}
                        checked={item.butuh_biaya ?? false}
                        onChange={e => update(i, 'butuh_biaya', e.target.checked)}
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
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* ── Aksi ─────────────────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {state?.error && (
          <p className="border-b bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
            {state.error}
          </p>
        )}
        <div className="p-4">
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? 'Menyimpan...' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}

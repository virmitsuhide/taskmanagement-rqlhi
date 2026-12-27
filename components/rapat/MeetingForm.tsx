'use client'

import { useActionState, useCallback, useState } from 'react'
import { drafKePoin, usePoinRapat, type ButirDraft, type PoinDraft } from '@/hooks/useMeetings'
import { PoinRapatFields } from '@/components/rapat/PoinRapatFields'
import { TawaranDraf, useDraf } from '@/components/formulir/useDraf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MEETING_TYPE_LABELS, tagNotulenUntuk } from '@/lib/auth/permissions'
import { kelompokkanPoin } from '@/lib/rapat/papan'
import type { MeetingType, Meeting, AgendaItem } from '@/types'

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
  poin: PoinDraft[]
  /** Bentuk draf sebelum 0139 — masih mungkin tersisa di perangkat. */
  items?: ButirDraft[]
}

interface Props {
  allowedTypes: MeetingType[]
  action: (prev: unknown, formData: FormData) => Promise<{ error?: string } | undefined>
  defaultValues?: Meeting & { agenda_items?: AgendaItem[] }
  submitLabel?: string
  /** Nama pengguna sistem, saran untuk isian PIC. */
  saranPic?: string[]
}

export function MeetingForm({ allowedTypes, action, defaultValues, submitLabel = 'Simpan Rapat', saranPic = [] }: Props) {
  const [state, formAction, isPending] = useActionState(action, null)
  // Jenis rapat dilacak di sini karena kategori BPH hanya berlaku di Rapat
  // Manajemen & rapat Koor — daftar kategori ikut berubah saat jenisnya diganti.
  const [jenis, setJenis] = useState<MeetingType>(defaultValues?.type ?? allowedTypes[0])
  const tagBoleh = tagNotulenUntuk(jenis)
  const form = usePoinRapat(
    kelompokkanPoin(defaultValues?.agenda_items ?? []).map(k => ({
      judul: k.judul ?? '',
      butir: k.butir.map(a => ({
        id: a.id,
        tag: a.tag,
        discussion: a.discussion,
        follow_up: a.follow_up ?? '',
        butuh_biaya: a.butuh_biaya ?? false,
        pic: a.pic ?? '',
        tenggat: a.tenggat ?? '',
      })),
    })),
  )
  const { poin } = form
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
  const [awal] = useState(() => JSON.stringify({ jenis, detail, poin }))
  const drafKosong = useCallback((d: DrafRapat) => JSON.stringify(d) === awal, [awal])
  const draf = useDraf<DrafRapat>(
    defaultValues?.id ? `rapat:${defaultValues.id}` : 'rapat:baru',
    { jenis, detail, poin },
    { kosong: drafKosong, galat: state?.error },
  )
  function pulihkanDraf() {
    const d = draf.pulihkan()
    if (!d) return
    if (allowedTypes.includes(d.jenis)) setJenis(d.jenis)
    setDetail(d.detail)
    form.ganti(drafKePoin(d))
  }

  return (
    <form action={formAction} onSubmit={draf.tandaiTerkirim} className="space-y-5">
      {draf.draf && <TawaranDraf waktu={draf.draf.waktu} onPulihkan={pulihkanDraf} onBuang={draf.buang} />}
      {defaultValues?.id && (
        <input type="hidden" name="meeting_id" value={defaultValues.id} />
      )}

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
                    form.batasiSifat(tagNotulenUntuk(baru))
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

      <PoinRapatFields form={form} sifatBoleh={tagBoleh} saranPic={saranPic} />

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

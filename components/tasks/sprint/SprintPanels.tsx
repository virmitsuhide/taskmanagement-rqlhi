'use client'

import { useId, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Lock, X } from 'lucide-react'
import {
  lepasTugasSprintAction, sahkanSprintGoalAction, sanggupiTugasAction, simpanReviewSprintAction,
  simpanSprintGoalAction, tutupSprintAction, type IsiReview,
} from '@/app/actions/sprint'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { TaskStatusBadge } from '@/components/tasks/TaskStatusBadge'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { shortDate } from '@/lib/tasks/gantt'
import type { AlasanSaran, GoalJabatan, ItemSprint, SaranTugas } from '@/lib/data/sprint'
import type { RingkasDependensi } from '@/lib/data/dependensi'
import type { UserRole } from '@/types'

type Hasil = { error?: string }

function useJalankan() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const jalankan = (fn: () => Promise<Hasil>, sukses: string, sesudah?: () => void) =>
    startTransition(async () => {
      const r = await fn()
      if (r.error) {
        toast.error(r.error)
        return
      }
      toast.success(sukses)
      sesudah?.()
      router.refresh()
    })
  return { pending, jalankan }
}

// ─── Goal ──────────────────────────────────────────────────────────────

export function KartuGoal({ periode, jabatan, labelJabatan, goal, bisaUbah, productOwner, terkunci }: {
  periode: string
  jabatan: UserRole
  labelJabatan: string
  goal: GoalJabatan | null
  bisaUbah: boolean
  productOwner: boolean
  terkunci: boolean
}) {
  const { pending, jalankan } = useJalankan()
  const [teks, setTeks] = useState(goal?.goal ?? '')
  const [menyunting, setMenyunting] = useState(!goal?.goal && bisaUbah && !terkunci)
  const disahkan = !!goal?.disahkanAt

  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-heading text-xl font-medium">Goal {labelJabatan}</h2>
        {goal?.goal && (
          disahkan ? (
            <span className="rounded-md bg-success-wash px-2 py-0.5 text-xs font-semibold text-success">Disahkan Kepala RQ</span>
          ) : (
            <span className="rounded-md bg-warning-wash px-2 py-0.5 text-xs font-semibold text-warning">Menunggu pengesahan</span>
          )
        )}
      </div>

      {menyunting ? (
        <div className="space-y-2">
          <Textarea
            value={teks} onChange={e => setTeks(e.target.value)} rows={3} maxLength={1000}
            placeholder="Apa yang ingin dicapai bulan ini, dalam 1 sampai 3 kalimat. Misalnya: &quot;Seluruh halaqoh SD punya rekap capaian Agustus sebelum rapat BPH.&quot;"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{disahkan ? 'Mengubah goal yang sudah disahkan akan melepas pengesahannya.' : 'Setelah disimpan, Kepala RQ mengesahkannya.'}</p>
            <div className="flex gap-2">
              {goal?.goal && <Button size="sm" variant="ghost" onClick={() => { setTeks(goal.goal); setMenyunting(false) }}>Batal</Button>}
              <Button size="sm" disabled={pending} onClick={() => jalankan(() => simpanSprintGoalAction(periode, jabatan, teks), 'Goal disimpan', () => setMenyunting(false))}>
                Simpan goal
              </Button>
            </div>
          </div>
        </div>
      ) : goal?.goal ? (
        <p className="max-w-[68ch] whitespace-pre-line text-[15px] leading-relaxed">{goal.goal}</p>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada Goal untuk bulan ini.</p>
      )}

      {!menyunting && !terkunci && (
        <div className="mt-3 flex flex-wrap gap-2">
          {bisaUbah && <Button size="sm" variant="outline" onClick={() => setMenyunting(true)}>{goal?.goal ? 'Ubah goal' : 'Tulis goal'}</Button>}
          {productOwner && goal?.goal && (
            <Button
              size="sm" variant={disahkan ? 'ghost' : 'default'} disabled={pending}
              onClick={() => jalankan(() => sahkanSprintGoalAction(periode, jabatan, !disahkan), disahkan ? 'Pengesahan dicabut' : 'Goal disahkan')}
            >
              {disahkan ? 'Cabut pengesahan' : 'Sahkan goal'}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

// ─── Komitmen ─────────────────────────────────────────────────────────────────

function KetDependensi({ d }: { d?: RingkasDependensi }) {
  if (!d) return null
  return (
    <>
      {d.menunggu > 0 && (
        <span className={d.bentrok ? 'font-medium text-destructive' : 'font-medium text-warning'}>
          Menunggu {d.menunggu} tugas lain{d.bentrok && ', jadwalnya bentrok'}
        </span>
      )}
      {d.ditunggu > 0 && <span>Ditunggu {d.ditunggu} tugas lain</span>}
    </>
  )
}

export function DaftarKomitmen({ items, dependensi, bisaUbah, terkunci }: {
  items: ItemSprint[]
  dependensi: Record<string, RingkasDependensi>
  bisaUbah: boolean
  terkunci: boolean
}) {
  const { pending, jalankan } = useJalankan()
  const confirm = useConfirm()

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada tugas yang disanggupi.{bisaUbah && !terkunci ? ' Pilih dari saran di bawah.' : ''}</p>
  }
  return (
    <ul className="divide-y border-t">
      {items.map(i => (
        <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <Link href={`/tasks/${i.task.id}`} className={`text-sm font-semibold leading-snug hover:underline ${i.status === 'done' ? 'text-muted-foreground' : ''}`}>
              {i.task.title}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span className={i.lewatSprint && i.status !== 'done' ? 'font-medium text-destructive' : undefined}>
                {i.task.due_date ? `Tenggat ${shortDate(i.task.due_date)}` : 'Tanpa tenggat'}{i.lewatSprint && i.status !== 'done' && ', lewat akhir bulan'}
              </span>
              <span>{i.poin} poin</span>
              {i.terbawa > 0 && <span className="font-medium text-warning">Terbawa {i.terbawa} bulan</span>}
              {i.tengahSprint && <span>Disanggupi di tengah bulan</span>}
              <KetDependensi d={dependensi[i.task.id]} />
            </div>
          </div>
          <TaskStatusBadge status={i.status} />
          {bisaUbah && !terkunci && (
            <button
              type="button" disabled={pending} aria-label={`Lepas ${i.task.title} dari sprint`}
              className="-mr-1.5 grid h-8 max-sm:ml-auto w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11 max-md:w-11"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Lepas dari sprint?',
                  description: `"${i.task.title}" dilepas dari bulan ini. Tugasnya sendiri tidak berubah.`,
                  confirmText: 'Lepas',
                })
                if (ok) jalankan(() => lepasTugasSprintAction(i.id), 'Tugas dilepas dari sprint')
              }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

// ─── Saran dari Gantt ─────────────────────────────────────────────────────────

const LABEL_ALASAN: Record<AlasanSaran, { judul: string; keterangan: string }> = {
  terbawa:         { judul: 'Terbawa dari bulan lalu', keterangan: 'Sudah disanggupi bulan lalu tetapi belum selesai.' },
  lewat_tenggat:   { judul: 'Sudah lewat tenggat', keterangan: 'Tenggatnya jatuh sebelum bulan ini.' },
  jatuh_bulan_ini: { judul: 'Dijadwalkan bulan ini', keterangan: 'Tanggalnya di Gantt masuk bulan ini.' },
  lainnya:         { judul: 'Tugas terbuka lainnya', keterangan: 'Di luar bulan ini atau belum bertanggal.' },
}

export function DaftarSaran({ periode, saran, dependensi, komitmenPoin, rataSelesai }: {
  periode: string
  saran: SaranTugas[]
  dependensi: Record<string, RingkasDependensi>
  komitmenPoin: number
  /** Rata-rata poin selesai sprint tertutup sebelumnya; null bila belum ada riwayat. */
  rataSelesai: number | null
}) {
  const { pending, jalankan } = useJalankan()
  const [semua, setSemua] = useState(false)
  const kelompok = (['terbawa', 'lewat_tenggat', 'jatuh_bulan_ini', 'lainnya'] as AlasanSaran[])
    .map(a => ({ alasan: a, isi: saran.filter(s => s.alasan === a) }))
    .filter(k => k.isi.length > 0 && (semua || k.alasan !== 'lainnya'))
  const jumlahLainnya = saran.filter(s => s.alasan === 'lainnya').length

  return (
    <div className="mt-1 space-y-5">
      <p className="text-[13px] text-muted-foreground">
        Sudah disanggupi <strong className="font-semibold tabular-nums text-foreground">{komitmenPoin} poin</strong>.{' '}
        {rataSelesai !== null
          ? <>Rata-rata yang selesai di 3 sprint terakhir <strong className="font-semibold tabular-nums text-foreground">{rataSelesai.toLocaleString('id-ID', { maximumFractionDigits: 1 })} poin</strong>.{komitmenPoin > rataSelesai * 1.3 && <span className="font-medium text-warning"> Yang disanggupi jauh di atas kebiasaan.</span>}</>
          : 'Patokan kemampuan muncul setelah ada sprint yang ditutup.'}
        {' '}Bobot ringan 1 poin, sedang 2, berat 3.
      </p>

      {saran.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada tugas terbuka lain untuk jabatan ini.</p>}

      {kelompok.map(k => {
        const meta = LABEL_ALASAN[k.alasan]
        return (
          <div key={k.alasan}>
            <h3 className="font-sans text-sm font-semibold">{meta.judul} <span className="font-normal tabular-nums text-muted-foreground">{k.isi.length}</span></h3>
            <p className="mb-2 text-[13px] text-muted-foreground">{meta.keterangan}</p>
            <ul className="divide-y border-t">
              {k.isi.map(s => (
                <li key={s.task.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3">
                  <div className="min-w-0 flex-1 max-sm:basis-full">
                    <Link href={`/tasks/${s.task.id}`} className="text-sm font-semibold leading-snug hover:underline">{s.task.title}</Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{s.task.due_date ? `Tenggat ${shortDate(s.task.due_date)}` : 'Tanpa tenggat'}</span>
                      <span>{s.poin} poin</span>
                      {s.task.horizon === 'panjang' && <span>Jangka panjang</span>}
                      {s.terbawa > 0 && <span className="font-medium text-warning">Terbawa {s.terbawa} bulan</span>}
                      <KetDependensi d={dependensi[s.task.id]} />
                    </div>
                  </div>
                  {s.task.status !== 'todo' && <TaskStatusBadge status={s.task.status} />}
                  <Button size="sm" variant="outline" className="max-md:h-11 max-md:px-4 max-sm:ml-auto" disabled={pending}
                    onClick={() => jalankan(() => sanggupiTugasAction(periode, s.task.id), `"${s.task.title}" disanggupi`)}>
                    Sanggupi
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}

      {!semua && jumlahLainnya > 0 && (
        <Button size="sm" variant="ghost" onClick={() => setSemua(true)}>Tampilkan {jumlahLainnya} tugas terbuka lainnya</Button>
      )}
    </div>
  )
}

// ─── Review & retrospektif ────────────────────────────────────────────────────

export function FormReview({ periode, jabatan, goal, bisaUbah, terkunci }: {
  periode: string
  jabatan: UserRole
  goal: GoalJabatan | null
  bisaUbah: boolean
  terkunci: boolean
}) {
  const { pending, jalankan } = useJalankan()
  const [isi, setIsi] = useState<IsiReview>({
    hasil: goal?.hasil ?? '', catatanReview: goal?.catatanReview ?? '',
    retroBaik: goal?.retroBaik ?? '', retroHambatan: goal?.retroHambatan ?? '', retroUbah: goal?.retroUbah ?? '',
  })
  const boleh = bisaUbah && !terkunci
  const ubah = (k: keyof IsiReview) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setIsi(v => ({ ...v, [k]: e.target.value }))

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium" id="label-hasil-goal">Apakah goal bulan ini tercapai?</p>
        <div role="group" aria-labelledby="label-hasil-goal" className="mt-2 flex flex-wrap gap-2">
          {([['tercapai', 'Tercapai', 'var(--success)'], ['sebagian', 'Sebagian', 'var(--warning)'], ['tidak', 'Tidak tercapai', 'var(--destructive)']] as const).map(([k, label, warna]) => (
            <button
              key={k} type="button" disabled={!boleh} aria-pressed={isi.hasil === k}
              onClick={() => setIsi(v => ({ ...v, hasil: v.hasil === k ? '' : k }))}
              className="h-9 rounded-[10px] border border-input px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-default max-md:h-11"
              style={isi.hasil === k ? { background: warna, borderColor: warna, color: 'var(--background)' } : undefined}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <Isian label="Apa yang dihasilkan bulan ini" value={isi.catatanReview} onChange={ubah('catatanReview')} disabled={!boleh} />
      <div className="grid gap-3 md:grid-cols-3">
        <Isian label="Yang berjalan baik" value={isi.retroBaik} onChange={ubah('retroBaik')} disabled={!boleh} />
        <Isian label="Yang menghambat" value={isi.retroHambatan} onChange={ubah('retroHambatan')} disabled={!boleh} />
        <Isian label="Yang diubah bulan depan" value={isi.retroUbah} onChange={ubah('retroUbah')} disabled={!boleh} />
      </div>
      {boleh && (
        <div className="flex justify-end">
          <Button size="sm" disabled={pending} onClick={() => jalankan(() => simpanReviewSprintAction(periode, jabatan, isi), 'Review disimpan')}>
            Simpan review
          </Button>
        </div>
      )}
    </div>
  )
}

function Isian({ label, value, onChange, disabled }: { label: string; value: string; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void; disabled: boolean }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} value={value} onChange={onChange} disabled={disabled} rows={3} maxLength={2000} />
    </div>
  )
}

// ─── Tutup sprint ─────────────────────────────────────────────────────────────

export function TombolTutupSprint({ periode, label }: { periode: string; label: string }) {
  const { pending, jalankan } = useJalankan()
  const confirm = useConfirm()
  return (
    <Button
      size="sm" disabled={pending}
      onClick={async () => {
        const ok = await confirm({
          title: `Tutup sprint ${label}?`,
          description: 'Status setiap tugas yang disanggupi dipotret apa adanya dan sprint dikunci. Laporan bulan ini tidak akan berubah lagi walau tugasnya selesai kemudian.',
          confirmText: 'Tutup sprint',
          tone: 'default',
        })
        if (ok) jalankan(() => tutupSprintAction(periode), `Sprint ${label} ditutup`)
      }}
    >
      <Lock className="mr-1 h-3.5 w-3.5" />Tutup sprint
    </Button>
  )
}

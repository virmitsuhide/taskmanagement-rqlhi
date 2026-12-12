'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { hapusPeriodeAction, resetIsianPeriodeAction, simpanJadwalAction, ubahStatusPeriodeAction } from '@/app/actions/pkg'
import { LABEL_STATUS, URUTAN_STATUS, type PkgPeriode, type StatusPeriode } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const AKIBAT: Record<StatusPeriode, string> = {
  draft: 'Kepala RQ menyiapkan peserta, penugasan, dan data. Pegawai belum melihat menu PKG.',
  isi: 'Menu PKG tampil bagi pegawai. Penilai yang ditugaskan mengisi formulirnya.',
  kalibrasi: 'Pengisian ditutup. Kepala RQ meninjau hasil dan menyelaraskan nilai.',
  final: 'Hasil terkunci. Rapor dapat dibagikan kepada pegawai.',
}

const JADWAL = [
  ['buka_isi', 'Pengisian dibuka'],
  ['tutup_isi', "Self, mutaba'ah & peer ditutup"],
  ['tutup_ko', 'KO & Kepala RQ ditutup'],
  ['cutoff_data', 'Batas data (cut-off)'],
] as const

/**
 * Tahap periode + jadwal. Tahap hanya bergeser satu langkah dan `final` tidak
 * bisa dibatalkan, jadi tombolnya meminta konfirmasi dengan akibatnya.
 */
export function PanelPeriode({ periode, hambatan }: {
  periode: PkgPeriode
  /** Hal yang perlu diketahui sebelum pindah tahap — ditampilkan, bukan disembunyikan. */
  hambatan: string[]
}) {
  const router = useRouter()
  const konfirmasi = useConfirm()
  const [proses, setProses] = useState(false)
  const [jadwal, setJadwal] = useState({
    buka_isi: periode.buka_isi ?? '', tutup_isi: periode.tutup_isi ?? '',
    tutup_ko: periode.tutup_ko ?? '', cutoff_data: periode.cutoff_data ?? '',
  })
  const idx = URUTAN_STATUS.indexOf(periode.status)
  const kunci = periode.status === 'final'

  async function pindah(ke: StatusPeriode) {
    const maju = URUTAN_STATUS.indexOf(ke) > idx
    const ok = await konfirmasi({
      title: `${maju ? 'Lanjut' : 'Kembali'} ke tahap "${LABEL_STATUS[ke]}"?`,
      description: `${AKIBAT[ke]}${ke === 'final' ? ' Tindakan ini tidak dapat dibatalkan.' : ''}`,
      confirmText: maju ? `Ya, ${LABEL_STATUS[ke].toLowerCase()}` : 'Ya, kembali',
      tone: ke === 'final' ? 'danger' : 'default',
    })
    if (!ok) return
    setProses(true)
    try {
      const h = await ubahStatusPeriodeAction(periode.id, ke)
      if ('error' in h) { toast.error(h.error); return }
      toast.success(`Periode kini berstatus ${LABEL_STATUS[ke].toLowerCase()}.`)
      router.refresh()
    } finally { setProses(false) }
  }

  async function simpanJadwal() {
    setProses(true)
    try {
      const h = await simpanJadwalAction(periode.id, {
        buka_isi: jadwal.buka_isi || null, tutup_isi: jadwal.tutup_isi || null,
        tutup_ko: jadwal.tutup_ko || null, cutoff_data: jadwal.cutoff_data || null,
      })
      if ('error' in h) { toast.error(h.error); return }
      toast.success('Jadwal disimpan.')
      router.refresh()
    } finally { setProses(false) }
  }

  async function resetIsian() {
    const ketik = window.prompt(
      `Reset SEMUA isian ${periode.nama}?\n\nJawaban penilai, refleksi, input Kepala RQ, penyesuaian, dan catatan kalibrasi akan dihapus. ` +
      `Peserta, penilai, soal, jadwal, dan tahap periode tetap.\n\nKetik nama periode persis untuk melanjutkan:\n${periode.nama}`,
    )
    if (ketik === null) return
    setProses(true)
    try {
      const h = await resetIsianPeriodeAction(periode.id, ketik)
      if ('error' in h) { toast.error(h.error); return }
      toast.success('Semua isian dikosongkan.')
      router.refresh()
    } finally { setProses(false) }
  }

  async function hapusPeriode() {
    const ketik = window.prompt(
      `HAPUS ${periode.nama} SELURUHNYA?\n\nPeserta, penugasan, jawaban, input Kepala RQ, dan ` +
      `${kunci ? 'rapor yang sudah dikunci/dibagikan ' : 'hasilnya '}ikut terhapus. Tidak bisa dibatalkan.\n\n` +
      `Ketik nama periode persis untuk melanjutkan:\n${periode.nama}`,
    )
    if (ketik === null) return
    setProses(true)
    try {
      const h = await hapusPeriodeAction(periode.id, ketik)
      if ('error' in h) { toast.error(h.error); return }
      toast.success(`${periode.nama} dihapus.`)
      router.push('/pkg')
      router.refresh()
    } finally { setProses(false) }
  }

  const berikut = URUTAN_STATUS[idx + 1]
  const sebelum = periode.status === 'kalibrasi' ? 'isi' : null

  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Tahap periode">
        {URUTAN_STATUS.map((s, i) => (
          <li key={s} aria-current={i === idx ? 'step' : undefined}
            className={cn('rounded-xl border p-3', i === idx && 'border-primary bg-primary-wash', i < idx && 'bg-muted/40')}>
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              {i < idx ? <Check className="size-4 text-success" aria-hidden /> : <span className="tabular-nums text-muted-foreground">{i + 1}.</span>}
              {LABEL_STATUS[s]}
            </p>
            <p className="mt-1 text-xs leading-snug text-muted-foreground">{AKIBAT[s]}</p>
          </li>
        ))}
      </ol>

      {!kunci && (
        <div className="space-y-2">
          {hambatan.length > 0 && (
            <div className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
              <p className="font-semibold">{periode.status === 'draft' ? 'Sebelum membuka pengisian:' : periode.status === 'isi' ? 'Sebelum menutup pengisian:' : 'Sebelum memfinalkan:'}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {hambatan.map(h => <li key={h}>{h}</li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {sebelum && <Button variant="outline" disabled={proses} onClick={() => pindah(sebelum)}>Kembali ke {LABEL_STATUS[sebelum].toLowerCase()}</Button>}
            {berikut && (
              <Button disabled={proses} variant={berikut === 'final' ? 'destructive' : 'default'} onClick={() => pindah(berikut)}>
                {berikut === 'isi' ? 'Buka pengisian' : berikut === 'kalibrasi' ? 'Tutup pengisian → kalibrasi' : 'Finalkan & kunci'}
              </Button>
            )}
            <Button variant="outline" disabled={proses} onClick={resetIsian} className="text-destructive">Reset isian</Button>
          </div>
        </div>
      )}

      <fieldset disabled={kunci || proses} className="space-y-3">
        <legend className="text-sm font-semibold">Jadwal (informasi bagi pegawai)</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {JADWAL.map(([k, label]) => (
            <div key={k} className="space-y-1">
              <Label htmlFor={`jadwal-${k}`} className="text-xs">{label}</Label>
              <Input id={`jadwal-${k}`} type="date" value={jadwal[k]} onChange={e => setJadwal(j => ({ ...j, [k]: e.target.value }))} />
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={simpanJadwal}>Simpan jadwal</Button>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <p className="text-xs text-muted-foreground">Menghapus periode ini beserta seluruh isinya. Periode tahun lain tidak terpengaruh.</p>
        <Button variant="outline" size="sm" disabled={proses} onClick={hapusPeriode} className="text-destructive">Hapus periode {periode.tahun}</Button>
      </div>
    </div>
  )
}

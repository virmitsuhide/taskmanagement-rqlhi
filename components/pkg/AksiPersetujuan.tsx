'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check, MessageSquareWarning } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { ajukanKeberatanAction, bagikanRaporAction, simpanCatatanKalibrasiAction, tandatanganRaporAction, tanggapiKeberatanAction } from '@/app/actions/pkg-hasil'
import type { Portal } from '@/lib/data/pkg-saya'
import type { PkgPersetujuan } from '@/lib/pkg/types'

const waktu = (iso: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(new Date(iso))

/** Blok keberatan + tanggapan yang sama bagi pegawai dan Kepala RQ. */
function BlokKeberatan({ p }: { p: PkgPersetujuan }) {
  if (!p.keberatan) return null
  return (
    <div className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-4 text-sm print:border-black">
      <p className="flex items-center gap-1.5 font-semibold"><MessageSquareWarning className="size-4" /> Keberatan diajukan {p.keberatan_at && waktu(p.keberatan_at)}</p>
      <p className="whitespace-pre-line leading-snug">{p.keberatan}</p>
      {p.tanggapan ? (
        <div className="rounded-lg bg-card p-3">
          <p className="text-xs font-semibold text-muted-foreground">Tanggapan Kepala RQ{p.tanggapan_at && ` · ${waktu(p.tanggapan_at)}`}</p>
          <p className="whitespace-pre-line leading-snug">{p.tanggapan}</p>
        </div>
      ) : <p className="text-xs text-muted-foreground">Menunggu tanggapan Kepala RQ.</p>}
    </div>
  )
}

/** Pegawai: tanda tangan dan keberatan atas rapornya sendiri. */
export function AksiPegawai({ portal, persetujuan }: { portal: Portal; persetujuan: PkgPersetujuan }) {
  const router = useRouter()
  const konfirmasi = useConfirm()
  const [proses, setProses] = useState(false)
  const [teks, setTeks] = useState('')
  const [buka, setBuka] = useState(false)

  async function jalankan(fn: () => Promise<{ error: string } | { success: true }>, sukses: string) {
    setProses(true)
    try {
      const h = await fn()
      if ('error' in h) { toast.error(h.error); return }
      toast.success(sukses)
      setBuka(false)
      router.refresh()
    } finally { setProses(false) }
  }

  async function tandatangani() {
    const ok = await konfirmasi({
      title: 'Tandatangani rapor ini?',
      description: 'Anda menyatakan telah menerima dan membaca hasil penilaian ini. Keberatan tetap bisa diajukan sesudahnya.',
      confirmText: 'Ya, tandatangani', tone: 'default',
    })
    if (ok) await jalankan(() => tandatanganRaporAction(portal), 'Rapor ditandatangani.')
  }

  return (
    <section aria-label="Persetujuan" className="space-y-3 border-t pt-5">
      {persetujuan.ttd_at ? (
        <p className="flex items-center gap-1.5 text-sm"><Check className="size-4 text-success" /> Ditandatangani {persetujuan.ttd_oleh} · {waktu(persetujuan.ttd_at)}</p>
      ) : (
        <div className="space-y-1 print:hidden">
          <p className="text-sm text-muted-foreground">Bacalah rapor di atas, lalu tandatangani sebagai tanda telah menerimanya.</p>
          <Button disabled={proses} onClick={tandatangani}>Tandatangani rapor</Button>
        </div>
      )}

      <BlokKeberatan p={persetujuan} />

      {!persetujuan.keberatan && (
        <div className="print:hidden">
          {!buka ? (
            <Button variant="outline" size="sm" onClick={() => setBuka(true)}>Ajukan keberatan</Button>
          ) : (
            <div className="space-y-2">
              <label htmlFor="keberatan" className="text-sm font-semibold">Keberatan atas hasil penilaian</label>
              <Textarea id="keberatan" rows={4} maxLength={2000} value={teks} onChange={e => setTeks(e.target.value)}
                placeholder="Sebutkan butir atau kelompok yang Anda keberatan, beserta alasan atau buktinya." />
              <p className="text-xs text-muted-foreground">Keberatan hanya bisa diajukan satu kali. Kepala RQ akan menanggapinya di rapor ini.</p>
              <div className="flex gap-2">
                <Button disabled={proses} onClick={() => jalankan(() => ajukanKeberatanAction(portal, teks), 'Keberatan diajukan.')}>Kirim keberatan</Button>
                <Button variant="ghost" onClick={() => setBuka(false)}>Batal</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/** Kepala RQ: pembagian rapor, status tanda tangan, dan tanggapan keberatan. */
export function AksiKepalaRapor({ periodeId, pesertaId, final, persetujuan }: {
  periodeId: string
  pesertaId: string
  final: boolean
  persetujuan: PkgPersetujuan | null
}) {
  const router = useRouter()
  const [proses, setProses] = useState(false)
  const [tanggapan, setTanggapan] = useState('')

  async function jalankan(fn: () => Promise<{ error: string } | { success: true }>, sukses: string) {
    setProses(true)
    try {
      const h = await fn()
      if ('error' in h) { toast.error(h.error); return }
      toast.success(sukses)
      router.refresh()
    } finally { setProses(false) }
  }

  return (
    <section aria-label="Pembagian dan persetujuan" className="space-y-3 border-t pt-5 print:hidden">
      <h3 className="font-heading text-lg font-medium">Pembagian &amp; persetujuan</h3>
      {!final ? (
        <p className="text-sm text-muted-foreground">Rapor baru bisa dibagikan setelah periode difinalkan.</p>
      ) : !persetujuan?.dibagikan_at ? (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Belum dibagikan — pegawai belum melihat rapor ini.</p>
          <Button disabled={proses} onClick={() => jalankan(() => bagikanRaporAction(periodeId, [pesertaId]), 'Rapor dibagikan.')}>Bagikan rapor ke pegawai</Button>
        </div>
      ) : (
        <ul className="space-y-1 text-sm">
          <li className="flex items-center gap-1.5"><Check className="size-4 text-success" /> Dibagikan {waktu(persetujuan.dibagikan_at)}</li>
          <li className="flex items-center gap-1.5">
            {persetujuan.ttd_at ? <><Check className="size-4 text-success" /> Ditandatangani pegawai {waktu(persetujuan.ttd_at)}</>
              : <span className="text-muted-foreground">Belum ditandatangani pegawai.</span>}
          </li>
        </ul>
      )}
      {persetujuan && <BlokKeberatan p={persetujuan} />}
      {persetujuan?.keberatan && !persetujuan.tanggapan && (
        <div className="space-y-2">
          <label htmlFor="tanggapan" className="text-sm font-semibold">Tanggapan Kepala RQ</label>
          <Textarea id="tanggapan" rows={3} maxLength={2000} value={tanggapan} onChange={e => setTanggapan(e.target.value)} />
          <Button disabled={proses} onClick={() => jalankan(() => tanggapiKeberatanAction(pesertaId, tanggapan), 'Tanggapan terkirim.')}>Kirim tanggapan</Button>
        </div>
      )}
    </section>
  )
}

/** Catatan kalibrasi satu pegawai — hanya terlihat Kepala RQ. */
export function CatatanKalibrasi({ pesertaId, awal, terkunci }: { pesertaId: string; awal: string; terkunci: boolean }) {
  const router = useRouter()
  const [teks, setTeks] = useState(awal)
  const [proses, setProses] = useState(false)
  return (
    <div className="space-y-1.5">
      <label htmlFor={`kal-${pesertaId}`} className="text-xs font-semibold text-muted-foreground">Catatan kalibrasi (hanya Kepala RQ)</label>
      <Textarea id={`kal-${pesertaId}`} rows={2} maxLength={2000} value={teks} disabled={terkunci} onChange={e => setTeks(e.target.value)}
        placeholder="mis. KO terlalu longgar — nilai Kepala RQ dipakai sebagai acuan" />
      {!terkunci && teks !== awal && (
        <Button size="sm" variant="outline" disabled={proses} onClick={async () => {
          setProses(true)
          try {
            const h = await simpanCatatanKalibrasiAction(pesertaId, teks)
            if ('error' in h) toast.error(h.error)
            else { toast.success('Catatan disimpan.'); router.refresh() }
          } finally { setProses(false) }
        }}>Simpan catatan</Button>
      )}
    </div>
  )
}

/** Kepala RQ: membagikan semua rapor yang belum dibagikan sekaligus. */
export function BagikanSemua({ periodeId, belum }: { periodeId: string; belum: number }) {
  const router = useRouter()
  const konfirmasi = useConfirm()
  const [proses, setProses] = useState(false)
  if (belum === 0) return <p className="text-sm text-muted-foreground">Semua rapor sudah dibagikan.</p>
  return (
    <Button disabled={proses} onClick={async () => {
      const ok = await konfirmasi({
        title: `Bagikan ${belum} rapor sekarang?`,
        description: 'Pegawai langsung melihat nilai akhirnya dan diminta menandatangani. Pastikan kalibrasi sudah selesai.',
        confirmText: 'Ya, bagikan', tone: 'default',
      })
      if (!ok) return
      setProses(true)
      try {
        const h = await bagikanRaporAction(periodeId, [])
        if ('error' in h) toast.error(h.error)
        else { toast.success(`${h.jumlah ?? belum} rapor dibagikan.`); router.refresh() }
      } finally { setProses(false) }
    }}>Bagikan {belum} rapor</Button>
  )
}

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { simpanNarasiRaporAction } from '@/app/actions/pkg-hasil'
import { KATEGORI, type KompilasiKomentar as Kompilasi, type KomentarTerkompilasi } from '@/lib/pkg/kompilasi'
import { LABEL_KATEGORI, type KategoriKomentar, type NarasiRapor } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const WARNA: Record<KategoriKomentar, string> = {
  kelebihan: 'border-success/40 bg-success/5',
  kekurangan: 'border-warning/40 bg-warning/5',
  masukan: 'border-info/40 bg-info-wash',
}

function Daftar({ xs }: { xs: KomentarTerkompilasi[] }) {
  if (xs.length === 0) return <p className="text-xs text-muted-foreground">Belum ada.</p>
  return (
    <ul className="space-y-1.5">
      {xs.map((x, n) => (
        <li key={n} className="rounded-lg bg-card px-3 py-2 text-sm">
          <span className="block text-xs font-semibold text-muted-foreground">{x.dari}</span>
          <span className="whitespace-pre-line leading-snug">{x.teks}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Kompilasi komentar (Kelebihan / Perlu diperbaiki / Masukan) dan formulir
 * narasi rapor bagi Kepala RQ. Narasi tersimpan sebagai draf sampai final.
 */
export function KompilasiKomentar({ pesertaId, kompilasi, narasi, terkunci }: {
  pesertaId: string
  kompilasi: Kompilasi
  narasi: NarasiRapor
  terkunci: boolean
}) {
  const router = useRouter()
  const [capaian, setCapaian] = useState(narasi.capaian ?? '')
  const [target, setTarget] = useState(narasi.target ?? '')
  const [proses, setProses] = useState(false)
  const berubah = capaian !== (narasi.capaian ?? '') || target !== (narasi.target ?? '')

  async function simpan() {
    setProses(true)
    try {
      const h = await simpanNarasiRaporAction(pesertaId, capaian, target)
      if ('error' in h) { toast.error(h.error); return }
      toast.success('Draf narasi tersimpan.')
      router.refresh()
    } finally { setProses(false) }
  }

  return (
    <section aria-labelledby="judul-kompilasi" className="space-y-4 rounded-2xl border bg-card p-4 md:p-5 print:hidden">
      <div>
        <h2 id="judul-kompilasi" className="font-heading text-lg font-medium">Kompilasi komentar</h2>
        <p className="text-xs text-muted-foreground">
          Dari {kompilasi.penulis} penilai yang sudah mengirim formulir. Rekan tampil tanpa nama; nomornya tetap untuk orang yang sama.
          Hanya Kepala RQ yang melihat bagian ini.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {KATEGORI.map(k => (
          <div key={k} className={cn('space-y-2 rounded-xl border p-3', WARNA[k])}>
            <h3 className="text-sm font-semibold">{LABEL_KATEGORI[k]} <span className="font-normal text-muted-foreground">({kompilasi[k].length})</span></h3>
            <Daftar xs={kompilasi[k]} />
          </div>
        ))}
      </div>

      {kompilasi.lainnya.length > 0 && (
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer text-sm font-semibold">Komentar lain &amp; refleksi diri ({kompilasi.lainnya.reduce((a, l) => a + l.jawaban.length, 0)})</summary>
          <div className="mt-3 space-y-3">
            {kompilasi.lainnya.map(l => (
              <div key={l.kode} className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">{l.pertanyaan}</p>
                <Daftar xs={l.jawaban} />
              </div>
            ))}
          </div>
        </details>
      )}

      <form onSubmit={e => { e.preventDefault(); simpan() }} className="space-y-3 border-t pt-4">
        <h3 className="font-heading text-base font-medium">Isian rapor</h3>
        <fieldset disabled={terkunci || proses} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor={`cap-${pesertaId}`} className="text-sm font-semibold">Serangkaian target yang telah diraih dan saran</label>
            <Textarea id={`cap-${pesertaId}`} rows={6} maxLength={4000} value={capaian} onChange={e => setCapaian(e.target.value)}
              placeholder="Rangkum kelebihan, hal yang perlu diperbaiki, dan saran dari kompilasi di atas." />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`tgt-${pesertaId}`} className="text-sm font-semibold">Target yang akan dicapai pada penilaian yang akan datang</label>
            <Textarea id={`tgt-${pesertaId}`} rows={3} maxLength={4000} value={target} onChange={e => setTarget(e.target.value)}
              placeholder="Mis. lebih inisiatif, lebih disiplin waktu, …" />
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{terkunci ? 'Periode sudah final — narasi terkunci.' : 'Tersimpan sebagai draf dan masih bisa diubah sampai periode difinalkan.'}</p>
          {!terkunci && <Button type="submit" disabled={proses || !berubah}>{proses ? 'Menyimpan…' : 'Simpan draf'}</Button>}
        </div>
      </form>
    </section>
  )
}

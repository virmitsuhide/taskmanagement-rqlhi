'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { PencilLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ubahCapaianLuarAction } from '@/app/actions/ekstra'
import type { MetodeLuar, PosisiLuar, PosisiTahfidzLuar } from '@/lib/data/ekstra-luar'
import type { SuratLuar } from '@/components/ekstra/SetorLuarEkstra'

/**
 * Koordinator menetapkan capaian peserta non-LHI (0133): posisi tahsin
 * (metode, jilid, halaman) dan/atau posisi hafalan (surat, ayat). Tersimpan
 * sebagai koreksi, bukan setoran — guru melanjutkan dari posisi baru ini.
 */
export function UbahCapaianLuar({ bookingId, nama, posisi, tahfidz, metode, surat, tampilTahsin, tampilTahfidz }: {
  bookingId: string
  nama: string
  posisi: PosisiLuar
  tahfidz: PosisiTahfidzLuar | null
  metode: MetodeLuar[]
  surat: SuratLuar[]
  /** Bidang halaqoh: bagian mana yang ditampilkan. */
  tampilTahsin: boolean
  tampilTahfidz: boolean
}) {
  const router = useRouter()
  const [pending, mulai] = useTransition()
  const [buka, setBuka] = useState(false)

  const [metodeId, setMetodeId] = useState(posisi.method_id ?? metode[0]?.id ?? '')
  const [jilidId, setJilidId] = useState(posisi.jilid_id ?? '')
  const [halaman, setHalaman] = useState(posisi.halaman ? String(posisi.halaman) : '')
  const [suratId, setSuratId] = useState(tahfidz ? String(tahfidz.surat_id) : '')
  const [dari, setDari] = useState(tahfidz ? String(tahfidz.ayat_dari) : '')
  const [ke, setKe] = useState(tahfidz ? String(tahfidz.ayat_ke) : '')

  const daftarJilid = metode.find(m => m.id === metodeId)?.jilid ?? []
  const jilid = daftarJilid.find(j => j.id === jilidId)
  const pilihSurat = surat.find(s => String(s.id) === suratId)

  // Hanya bagian yang berubah dari posisi sekarang yang dikirim — supaya
  // mengoreksi tahsin saja tidak ikut "mengunci" hafalan, dan sebaliknya.
  const tahsinBerubah = tampilTahsin && !!jilidId &&
    (jilidId !== posisi.jilid_id || (halaman ? Number(halaman) : null) !== posisi.halaman)
  const tahfidzBerubah = tampilTahfidz && !!suratId && !!dari &&
    (!tahfidz || Number(suratId) !== tahfidz.surat_id || Number(dari) !== tahfidz.ayat_dari || Number(ke || dari) !== tahfidz.ayat_ke)

  const simpan = () => mulai(async () => {
    const r = await ubahCapaianLuarAction(bookingId, {
      tahsin: tahsinBerubah ? { jilid_id: jilidId, halaman: halaman ? Number(halaman) : null } : null,
      tahfidz: tahfidzBerubah ? { surat_id: Number(suratId), ayat_dari: Number(dari), ayat_ke: Number(ke || dari) } : null,
    })
    if (r.error) { toast.error(r.error); return }
    toast.success(`Capaian ${nama} diperbarui.`)
    setBuka(false)
    router.refresh()
  })

  if (!buka) {
    return (
      <Button size="sm" variant="outline" onClick={() => setBuka(true)} title="Tetapkan posisi tahsin / hafalan peserta ini">
        <PencilLine className="mr-1 h-3.5 w-3.5" />Ubah capaian
      </Button>
    )
  }

  return (
    <div className="w-full space-y-3 rounded-xl border bg-muted/30 p-3">
      {tampilTahsin && (
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold">Posisi tahsin <span className="font-normal text-muted-foreground">· halaman yang dibaca pertemuan berikutnya</span></legend>
          <div className="grid gap-2 sm:grid-cols-3">
            <select value={metodeId} onChange={e => { setMetodeId(e.target.value); setJilidId('') }} aria-label="Metode"
              className="h-9 rounded-md border bg-background px-2 text-sm">
              {metode.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select value={jilidId} onChange={e => setJilidId(e.target.value)} aria-label="Jilid / tahap"
              className="h-9 rounded-md border bg-background px-2 text-sm">
              <option value="">— Jilid / tahap —</option>
              {daftarJilid.map(j => <option key={j.id} value={j.id}>{j.label}</option>)}
            </select>
            <Input value={halaman} onChange={e => setHalaman(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
              placeholder={jilid && !jilid.total_pages ? 'Hal. mushaf (opsional)' : `Halaman${jilid?.total_pages ? ` 1–${jilid.total_pages}` : ''}`}
              aria-label="Halaman" className="h-9" />
          </div>
        </fieldset>
      )}
      {tampilTahfidz && (
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold">Hafalan terakhir <span className="font-normal text-muted-foreground">· surat &amp; ayat yang sudah dihafal</span></legend>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_80px_80px]">
            <select value={suratId} onChange={e => setSuratId(e.target.value)} aria-label="Surat" className="h-9 rounded-md border bg-background px-2 text-sm">
              <option value="">— Surat —</option>
              {surat.map(s => <option key={s.id} value={s.id}>{s.id}. {s.nama}</option>)}
            </select>
            <Input value={dari} onChange={e => setDari(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="ayat" aria-label="Dari ayat" className="h-9" />
            <Input value={ke} onChange={e => setKe(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder={pilihSurat ? `s.d. (${pilihSurat.ayat})` : 's.d.'} aria-label="Sampai ayat" className="h-9" />
          </div>
        </fieldset>
      )}
      <p className="text-[11px] text-muted-foreground">Tidak menambah setoran. Guru melanjutkan dari posisi baru ini pada setoran berikutnya.</p>
      <div className="flex gap-2">
        <Button size="sm" disabled={pending || (!tahsinBerubah && !tahfidzBerubah)} onClick={simpan}>{pending ? 'Menyimpan…' : 'Simpan capaian'}</Button>
        <Button size="sm" variant="ghost" onClick={() => setBuka(false)}>Batal</Button>
      </div>
    </div>
  )
}

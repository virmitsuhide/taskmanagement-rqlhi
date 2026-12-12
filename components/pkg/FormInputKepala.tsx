'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Lightbulb } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { simpanInputKepalaAction } from '@/app/actions/pkg'
import type { Usulan } from '@/lib/pkg/usulan'
import type { PenyesuaianDef, PkgInputKepala, PkgItem, PkgKelompok, PkgPenyesuaian } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

interface Isian { skor: number | null; na: boolean; mentah: string; sumber: 'manual' | 'usulan'; catatan: string }

/**
 * Form input Kepala RQ untuk satu pegawai: beban kerja, disiplin, tahsin,
 * tahfidz (skor A–E per butir) dan jumlah kejadian penyesuaian. Usulan dari
 * data sistem hanya menyorot sebuah tingkat — nilai baru tersimpan setelah
 * Kepala RQ menekan "Simpan".
 */
export function FormInputKepala({ pesertaId, terkunci, kelompok, items, tersimpan, usulan, penyesuaianDef, penyesuaianAda }: {
  pesertaId: string
  terkunci: boolean
  kelompok: PkgKelompok[]
  /** Butir input Kepala RQ yang berlaku bagi pegawai ini. */
  items: PkgItem[]
  tersimpan: PkgInputKepala[]
  /** Kunci = kode item. */
  usulan: Record<string, Usulan>
  penyesuaianDef: PenyesuaianDef[]
  penyesuaianAda: PkgPenyesuaian[]
}) {
  const router = useRouter()
  const [proses, setProses] = useState(false)
  const [isi, setIsi] = useState<Record<string, Isian>>(() => Object.fromEntries(items.map(i => {
    const t = tersimpan.find(x => x.item_id === i.id)
    return [i.id, { skor: t?.skor ?? null, na: !!t && t.skor === null, mentah: t?.nilai_mentah ?? '', sumber: t?.sumber ?? 'manual', catatan: t?.catatan ?? '' } satisfies Isian]
  })))
  const [jumlah, setJumlah] = useState<Record<string, { jumlah: string; catatan: string }>>(() => Object.fromEntries(
    penyesuaianDef.map(d => {
      const a = penyesuaianAda.find(x => x.kode === d.kode)
      return [d.kode, { jumlah: a ? String(a.jumlah) : '', catatan: a?.catatan ?? '' }]
    }),
  ))

  const ubah = (id: string, s: Partial<Isian>) => setIsi(m => ({ ...m, [id]: { ...m[id], ...s } }))
  const terisi = items.filter(i => isi[i.id].skor !== null || isi[i.id].na).length

  async function simpan() {
    setProses(true)
    try {
      const h = await simpanInputKepalaAction(
        pesertaId,
        items.map(i => ({ itemId: i.id, skor: isi[i.id].na ? null : isi[i.id].skor, tidakBerlaku: isi[i.id].na, mentah: isi[i.id].mentah, sumber: isi[i.id].sumber, catatan: isi[i.id].catatan })),
        penyesuaianDef.map(d => ({ kode: d.kode, jumlah: Number(jumlah[d.kode].jumlah) || 0, catatan: jumlah[d.kode].catatan })),
      )
      if ('error' in h) { toast.error(h.error); return }
      toast.success('Input tersimpan.')
      router.refresh()
    } finally { setProses(false) }
  }

  const perKelompok = kelompok.filter(k => items.some(i => i.kelompok === k.kode))

  return (
    <form onSubmit={e => { e.preventDefault(); simpan() }} className="space-y-6">
      <fieldset disabled={terkunci || proses} className="space-y-6">
        {perKelompok.map(k => (
          <section key={k.kode} aria-labelledby={`ik-${k.kode}`} className="space-y-3">
            <h3 id={`ik-${k.kode}`} className="font-heading text-base font-medium">{k.nama}</h3>
            {items.filter(i => i.kelompok === k.kode).map(i => {
              const u = usulan[i.kode]
              const kini = isi[i.id]
              return (
                <div key={i.id} className="rounded-xl border bg-card p-4">
                  <p className="text-sm font-semibold leading-snug"><span className="mr-1.5 text-muted-foreground">{i.kode}</span>{i.teks}</p>
                  {i.sumber_data && <p className="mt-1 text-xs text-muted-foreground">Sumber: {i.sumber_data}</p>}
                  {i.metode === 'input_kepala_self' && <p className="mt-1 text-xs text-muted-foreground">Dihitung 90% isian Kepala RQ + 10% penilaian diri pegawai.</p>}

                  {u && (
                    <div className="mt-2.5 flex flex-wrap items-start gap-2 rounded-lg bg-info-wash p-2.5 text-sm">
                      <Lightbulb className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                      <p className="min-w-0 flex-1 text-xs leading-relaxed">
                        <strong>Usulan sistem:</strong> {u.skor === null ? 'belum cukup data.' : `${i.rubrik.find(r => r.skor === u.skor)?.huruf ?? ''} (${u.mentah}).`} {u.keterangan}
                      </p>
                      {u.skor !== null && (
                        <Button type="button" size="sm" variant="outline"
                          onClick={() => ubah(i.id, { skor: u.skor, na: false, mentah: u.mentah, sumber: 'usulan' })}>Pakai usulan</Button>
                      )}
                    </div>
                  )}

                  <div role="radiogroup" aria-label={`Skor ${i.kode}`} className="mt-3 grid gap-1.5">
                    {i.rubrik.map(r => {
                      const dipilih = !kini.na && kini.skor === r.skor
                      return (
                        <label key={r.huruf} className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm transition-colors',
                          dipilih ? 'border-primary bg-primary-wash' : 'hover:bg-muted/50',
                        )}>
                          <input type="radio" name={`skor-${i.id}`} className="mt-0.5 size-4" checked={dipilih}
                            onChange={() => ubah(i.id, { skor: r.skor, na: false, sumber: u && u.skor === r.skor ? 'usulan' : 'manual' })} />
                          <span className="w-5 shrink-0 font-bold">{r.huruf}</span>
                          <span className="min-w-0 flex-1">{r.deskriptor}</span>
                          <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{r.skor}</span>
                        </label>
                      )
                    })}
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-[10rem_1fr]">
                    <Input value={kini.mentah} onChange={e => ubah(i.id, { mentah: e.target.value })} maxLength={100}
                      placeholder="Angka dasar" aria-label={`Angka dasar ${i.kode}`} />
                    <Input value={kini.catatan} onChange={e => ubah(i.id, { catatan: e.target.value })} maxLength={500}
                      placeholder="Catatan (opsional)" aria-label={`Catatan ${i.kode}`} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {i.metode === 'input_kepala_self' && (
                      <label className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <input type="checkbox" className="size-3.5" checked={kini.na} onChange={e => ubah(i.id, { na: e.target.checked, skor: e.target.checked ? null : kini.skor })} />
                        Tidak berlaku bagi pegawai ini (dikeluarkan dari hitungan, mis. tidak lagi ziyadah)
                      </label>
                    )}
                    {(kini.skor !== null || kini.na) && (
                      <button type="button" className="text-muted-foreground underline" onClick={() => ubah(i.id, { skor: null, na: false })}>Kosongkan butir ini</button>
                    )}
                  </div>
                </div>
              )
            })}
          </section>
        ))}

        <section aria-labelledby="ik-penyesuaian" className="space-y-3">
          <div>
            <h3 id="ik-penyesuaian" className="font-heading text-base font-medium">Penyesuaian nilai akhir</h3>
            <p className="text-xs text-muted-foreground">Jumlah kejadian sepanjang periode. Teguran &amp; SP mengurangi, penghargaan menambah (nilai akhir dibatasi 0–100).</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {penyesuaianDef.map(d => (
              <div key={d.kode} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
                <label htmlFor={`pn-${d.kode}`} className="min-w-0 flex-1 text-sm">
                  {d.nama} <span className={cn('tabular-nums text-xs', d.poin < 0 ? 'text-destructive' : 'text-success')}>{d.poin > 0 ? '+' : ''}{d.poin}</span>
                </label>
                <Input id={`pn-${d.kode}`} type="number" min={0} max={20} inputMode="numeric" className="w-16" placeholder="0"
                  value={jumlah[d.kode].jumlah} onChange={e => setJumlah(m => ({ ...m, [d.kode]: { ...m[d.kode], jumlah: e.target.value } }))} />
              </div>
            ))}
          </div>
        </section>
      </fieldset>

      <div className="sticky bottom-0 -mx-1 flex items-center justify-between gap-3 border-t bg-background/95 px-1 py-3 backdrop-blur">
        <p className="text-sm text-muted-foreground">{terisi} dari {items.length} butir terisi</p>
        {!terkunci && <Button type="submit" disabled={proses}>{proses ? 'Menyimpan…' : 'Simpan'}</Button>}
      </div>
    </form>
  )
}

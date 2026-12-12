'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Check, CircleAlert, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { simpanFormulirAction } from '@/app/actions/pkg-isi'
import { kekuranganFormulir, wajibAlasan, type BagianFormulir, type IsianJawaban, type RefleksiBerlaku } from '@/lib/pkg/formulir'
import type { Portal } from '@/lib/data/pkg-saya'
import type { TipePenilai } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const JUDUL_TIPE: Record<TipePenilai, (nama: string) => string> = {
  S: () => 'Penilaian diri sendiri',
  P: n => `Menilai rekan: ${n}`,
  KO: n => `Menilai: ${n}`,
  E: n => `Menilai: ${n}`,
  K: n => `Menilai: ${n}`,
}

type Langkah = { jenis: 'intro' } | { jenis: 'bagian'; indeks: number } | { jenis: 'refleksi' } | { jenis: 'tinjau' }

/**
 * Formulir penilaian bergaya Google Form: satu kelompok per layar, pilihan A–E
 * dengan uraian tiap tingkat, alasan wajib untuk A dan D/E, lalu refleksi dan
 * tinjauan sebelum dikirim. Pindah layar menyimpan draf, jadi tab yang
 * tertutup di tengah jalan tidak menghilangkan jawaban.
 */
export function FormulirPenilaian({
  portal, pesertaId, tipe, namaPeserta, bagian, refleksi, awalJawaban, awalRefleksi, statusAwal, terbuka,
  pembuka, penutup, kembaliHref,
}: {
  portal: Portal
  pesertaId: string
  tipe: TipePenilai
  namaPeserta: string
  bagian: BagianFormulir[]
  refleksi: RefleksiBerlaku[]
  awalJawaban: Record<string, IsianJawaban>
  awalRefleksi: Record<string, string>
  statusAwal: 'belum' | 'draf' | 'terkirim'
  terbuka: boolean
  pembuka: string
  penutup: string
  kembaliHref: string
}) {
  const router = useRouter()
  const atas = useRef<HTMLDivElement>(null)
  const daftarLangkah: Langkah[] = useMemo(() => [
    { jenis: 'intro' },
    ...bagian.map((_, indeks) => ({ jenis: 'bagian' as const, indeks })),
    ...(refleksi.length > 0 ? [{ jenis: 'refleksi' as const }] : []),
    { jenis: 'tinjau' },
  ], [bagian, refleksi.length])

  const [no, setNo] = useState(() => statusAwal === 'terkirim' ? daftarLangkah.length - 1 : 0)
  const [jawab, setJawab] = useState<Record<string, IsianJawaban>>(awalJawaban)
  const [refl, setRefl] = useState<Record<string, string>>(awalRefleksi)
  const [proses, setProses] = useState(false)
  const [terkirim, setTerkirim] = useState(statusAwal === 'terkirim')
  const [menyunting, setMenyunting] = useState(false)
  const [baruSaja, setBaruSaja] = useState(false)
  const [lihatKurang, setLihatKurang] = useState(false)

  const langkah = daftarLangkah[no]
  const kunciIsian = (id: string): IsianJawaban => jawab[id] ?? { skor: null, alasan: '' }
  const ubah = (id: string, s: Partial<IsianJawaban>) => setJawab(m => ({ ...m, [id]: { ...(m[id] ?? { skor: null, alasan: '' }), ...s } }))

  const semuaButir = bagian.flatMap(b => b.butir)
  const terjawab = semuaButir.filter(i => jawab[i.id]?.skor != null).length
  const kurang = kekuranganFormulir({ bagian, jawaban: jawab, refleksi, jawabanRefleksi: refl })
  const kurangKode = new Set(kurang.map(k => k.kode))
  const kunci = terkirim && !menyunting

  function pindah(ke: number) {
    setNo(ke)
    atas.current?.scrollIntoView({ block: 'start' })
  }

  async function kirimKeServer(kirim: boolean): Promise<boolean> {
    setProses(true)
    try {
      const h = await simpanFormulirAction({
        portal, pesertaId, tipe, kirim,
        jawaban: semuaButir.filter(i => jawab[i.id]).map(i => ({ itemId: i.id, skor: jawab[i.id].skor, alasan: jawab[i.id].alasan })),
        refleksi: refleksi.map(r => ({ kode: r.def.kode, jawaban: refl[r.def.kode] ?? '' })).filter(r => r.jawaban.trim()),
      })
      if ('error' in h) { toast.error(h.error); return false }
      router.refresh()
      return true
    } finally { setProses(false) }
  }

  async function lanjut(ke: number) {
    if (!kunci && terbuka) {
      // Draf hanya disimpan bila ada isinya, supaya membuka-lalu-menutup tidak menandai "mulai diisi".
      if (terjawab > 0 || Object.values(refl).some(v => v.trim())) {
        if (!terkirim && !(await kirimKeServer(false))) return
      }
    }
    pindah(ke)
  }

  async function kirim() {
    setLihatKurang(true)
    if (kurang.length > 0) { toast.error('Masih ada butir yang belum lengkap — lihat tanda di bawah.'); return }
    if (await kirimKeServer(true)) {
      setTerkirim(true); setMenyunting(false); setBaruSaja(true)
      toast.success('Penilaian terkirim.')
    }
  }

  const langkahBerikut = () => lanjut(Math.min(no + 1, daftarLangkah.length - 1))
  const judul = JUDUL_TIPE[tipe](namaPeserta)

  return (
    <div ref={atas} className="scroll-mt-24 space-y-5">
      {/* Kemajuan */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
          <span>Langkah {no + 1} dari {daftarLangkah.length}</span>
          <span className="tabular-nums">{terjawab} / {semuaButir.length} butir terjawab</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={semuaButir.length} aria-valuenow={terjawab} aria-label="Butir terjawab">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${semuaButir.length ? (terjawab / semuaButir.length) * 100 : 0}%` }} />
        </div>
      </div>

      {!terbuka && (
        <p className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">Pengisian untuk penilaian ini sudah ditutup. Jawaban hanya bisa dilihat.</p>
      )}

      {langkah.jenis === 'intro' && (
        <section className="space-y-4 rounded-2xl border bg-card p-5 md:p-6">
          <h2 className="font-heading text-xl font-medium">{judul}</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed">{pembuka}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>{semuaButir.length} butir{refleksi.length > 0 ? ` dan ${refleksi.length} pertanyaan refleksi` : ''}, dibagi {bagian.length} bagian.</li>
            <li>Pilih tingkat yang paling menggambarkan kenyataan, bukan yang diharapkan. Nilai A dan D/E wajib disertai alasan atau contoh kejadian.</li>
            <li>Jawaban tersimpan sebagai draf setiap pindah bagian; Anda bisa melanjutkannya nanti.</li>
            {tipe === 'P' && <li>Jawaban rekan digabung dan ditampilkan tanpa nama.</li>}
          </ul>
        </section>
      )}

      {langkah.jenis === 'bagian' && (() => {
        const b = bagian[langkah.indeks]
        return (
          <section className="space-y-4" aria-labelledby="judul-bagian">
            <header className="rounded-2xl border bg-card p-5">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-warning">{b.komponen}</p>
              <h2 id="judul-bagian" className="font-heading text-xl font-medium">{b.judul}</h2>
              {b.peran && <p className="mt-0.5 text-sm text-muted-foreground">Khusus: {b.peran}</p>}
            </header>
            {b.butir.map((i, n) => {
              const kini = kunciIsian(i.id)
              const perlu = kini.skor !== null && wajibAlasan(kini.skor)
              const salah = lihatKurang && kurangKode.has(i.kode)
              return (
                <fieldset key={i.id} disabled={kunci || proses}
                  className={cn('space-y-3 rounded-2xl border bg-card p-5', salah && 'border-destructive')}>
                  <legend className="sr-only">Butir {n + 1}: {i.teks}</legend>
                  <p className="text-[15px] font-semibold leading-snug"><span className="mr-1.5 tabular-nums text-muted-foreground">{n + 1}.</span>{i.teks}</p>
                  {i.bukti && <p className="text-xs text-muted-foreground">Bukti yang relevan: {i.bukti}</p>}
                  <div role="radiogroup" aria-label={`Penilaian butir ${n + 1}`} className="grid gap-1.5">
                    {i.rubrik.map(r => {
                      const dipilih = kini.skor === r.skor
                      return (
                        <label key={r.huruf} className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors',
                          dipilih ? 'border-primary bg-primary-wash' : 'hover:bg-muted/50',
                        )}>
                          <input type="radio" name={`butir-${i.id}`} className="mt-0.5 size-4 shrink-0" checked={dipilih} onChange={() => ubah(i.id, { skor: r.skor })} />
                          <span className="w-5 shrink-0 font-bold">{r.huruf}</span>
                          <span className="min-w-0 flex-1 leading-snug">{r.deskriptor}</span>
                        </label>
                      )
                    })}
                  </div>
                  {perlu && (
                    <div className="space-y-1">
                      <label htmlFor={`alasan-${i.id}`} className="text-sm font-semibold">
                        {kini.skor === 4 ? 'Bukti / contoh yang mendukung nilai A' : 'Alasan atau contoh kejadian'} <span className="text-destructive">*</span>
                      </label>
                      <Textarea id={`alasan-${i.id}`} rows={2} maxLength={1000} value={kini.alasan}
                        aria-invalid={salah && !kini.alasan.trim()} onChange={e => ubah(i.id, { alasan: e.target.value })} />
                    </div>
                  )}
                  {!kunci && kini.skor !== null && (
                    <button type="button" className="text-xs text-muted-foreground underline" onClick={() => ubah(i.id, { skor: null, alasan: '' })}>Hapus pilihan</button>
                  )}
                </fieldset>
              )
            })}
          </section>
        )
      })()}

      {langkah.jenis === 'refleksi' && (
        <section className="space-y-4" aria-labelledby="judul-refleksi">
          <header className="rounded-2xl border bg-card p-5">
            <h2 id="judul-refleksi" className="font-heading text-xl font-medium">Refleksi</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Jawaban bebas dengan kalimat sendiri.</p>
          </header>
          {refleksi.map(r => (
            <div key={r.def.kode} className={cn('space-y-2 rounded-2xl border bg-card p-5', lihatKurang && kurangKode.has(r.def.kode) && 'border-destructive')}>
              <label htmlFor={`rf-${r.def.kode}`} className="block text-[15px] font-semibold leading-snug">
                {r.def.pertanyaan}{r.def.wajib && <span className="text-destructive"> *</span>}
              </label>
              <Textarea id={`rf-${r.def.kode}`} rows={4} maxLength={2000} disabled={kunci || proses}
                value={refl[r.def.kode] ?? ''} onChange={e => setRefl(m => ({ ...m, [r.def.kode]: e.target.value }))} />
            </div>
          ))}
        </section>
      )}

      {langkah.jenis === 'tinjau' && (
        <section className="space-y-4 rounded-2xl border bg-card p-5 md:p-6" aria-labelledby="judul-tinjau">
          {baruSaja || (terkirim && !menyunting) ? (
            <>
              <h2 id="judul-tinjau" className="flex items-center gap-2 font-heading text-xl font-medium"><Check className="size-5 text-success" /> Penilaian terkirim</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed">{penutup}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button asChild><Link href={kembaliHref}>Kembali ke daftar tugas</Link></Button>
                {terbuka && <Button variant="outline" onClick={() => { setMenyunting(true); setBaruSaja(false); pindah(1) }}>Ubah jawaban</Button>}
              </div>
            </>
          ) : (
            <>
              <h2 id="judul-tinjau" className="font-heading text-xl font-medium">Tinjau &amp; kirim</h2>
              {kurang.length === 0 ? (
                <p className="text-sm">Semua butir sudah terisi. Setelah dikirim, jawaban masih bisa diubah selama pengisian dibuka.</p>
              ) : (
                <div className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
                  <p className="flex items-center gap-1.5 font-semibold"><CircleAlert className="size-4" /> {kurang.length} hal belum lengkap</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {kurang.map(k => {
                      const tujuan = daftarLangkah.findIndex(l =>
                        l.jenis === 'bagian' ? bagian[l.indeks].butir.some(i => i.kode === k.kode) : l.jenis === 'refleksi' && refleksi.some(r => r.def.kode === k.kode))
                      return (
                        <li key={k.kode}>
                          <button type="button" onClick={() => { setLihatKurang(true); pindah(tujuan) }}
                            className="rounded-md border bg-card px-2 py-0.5 text-xs font-semibold hover:bg-muted">
                            {k.kode} · {k.sebab === 'alasan' ? 'alasan kosong' : 'belum dijawab'}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
              {terbuka && (
                <Button onClick={kirim} disabled={proses}><Send /> {menyunting ? 'Kirim ulang' : 'Kirim penilaian'}</Button>
              )}
            </>
          )}
        </section>
      )}

      {/* Navigasi */}
      {!(langkah.jenis === 'tinjau' && (baruSaja || kunci)) && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" disabled={proses} onClick={() => (no === 0 ? router.push(kembaliHref) : lanjut(no - 1))}>
            <ArrowLeft /> {no === 0 ? 'Daftar tugas' : 'Kembali'}
          </Button>
          <div className="flex items-center gap-2">
            {!kunci && terbuka && !terkirim && (langkah.jenis === 'bagian' || langkah.jenis === 'refleksi') && (
              <Button variant="ghost" disabled={proses} onClick={async () => { if (await kirimKeServer(false)) toast.success('Draf tersimpan.') }}>Simpan draf</Button>
            )}
            {langkah.jenis !== 'tinjau' && (
              <Button disabled={proses} onClick={langkahBerikut}>{no === 0 ? 'Mulai' : 'Lanjut'} <ArrowRight /></Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

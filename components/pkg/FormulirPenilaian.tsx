'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Check, CircleAlert, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { simpanFormulirAction } from '@/app/actions/pkg-isi'
import { Input } from '@/components/ui/input'
import {
  bagianBerlaku, bolehTidakMengamati, kekuranganDasar, kekuranganFormulir, komentarDasarWajib, nilaiDasarSah, tingkatDasar, wajibAlasan,
  type BagianFormulir, type IsianJawaban, type RefleksiBerlaku,
} from '@/lib/pkg/formulir'
import type { Portal } from '@/lib/data/pkg-saya'
import type { BentukFormulir, FormDasarDef, IsianDasar, TipePenilai } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const JUDUL_TIPE: Record<TipePenilai, (nama: string) => string> = {
  S: () => 'Penilaian diri sendiri',
  P: n => `Menilai rekan: ${n}`,
  KO: n => `Menilai: ${n}`,
  E: n => `Menilai: ${n}`,
  K: n => `Menilai: ${n}`,
}

/**
 * Satu layar formulir. `indeks` menunjuk ke `bagian` (semua bagian rinci).
 * `pilihKomponen` = layar ini pembuka komponen tersebut (tempat memilih form
 * dasar/rinci); layar `dasar` memuat satu atau beberapa komponen berurutan.
 */
type Langkah =
  | { jenis: 'intro' }
  | { jenis: 'bagian'; indeks: number; pilihKomponen?: string }
  | { jenis: 'dasar'; komponen: string[] }
  | { jenis: 'refleksi' }
  | { jenis: 'tinjau' }

/** Angka ketikan (koma atau titik) → number; kosong/tidak sah → null. */
const bacaAngka = (t: string): number | null => {
  const x = t.trim().replace(',', '.')
  return x === '' || Number.isNaN(Number(x)) ? null : Number(x)
}
const tampilAngka = (n: number) => String(n).replace('.', ',')

/**
 * Formulir penilaian bergaya Google Form: satu kelompok per layar, pilihan A–E
 * dengan uraian tiap tingkat, alasan wajib untuk A dan D/E, lalu refleksi dan
 * tinjauan sebelum dikirim. Pindah layar menyimpan draf, jadi tab yang
 * tertutup di tengah jalan tidak menghilangkan jawaban.
 *
 * Bentuk "dasar": satu angka per komponen dalam rentangnya, dipandu uraian A–E.
 * Peer selalu memakainya; atasan internal & Kepala RQ memilih form dasar atau
 * rinci di awal TIAP komponen (Kualitas & kuantitas, Perilaku, …). Komponen
 * form dasar yang berurutan digabung dalam satu layar.
 */
export function FormulirPenilaian({
  portal, pesertaId, tipe, namaPeserta, bagian, refleksi, awalJawaban, awalRefleksi, statusAwal, terbuka,
  pembuka, penutup, kembaliHref, pilihanAwal, bisaPilihBentuk, formDasar, awalDasar, lampiran, raporDasar, nasihat,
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
  /** Bentuk tiap komponen form dasar (KQ, PERILAKU, …) saat formulir dibuka. */
  pilihanAwal: Record<string, BentukFormulir>
  bisaPilihBentuk: boolean
  formDasar: FormDasarDef[]
  awalDasar: Record<string, IsianDasar>
  /** Modul lampiran peserta: bagiannya tetap rinci walau memakai form dasar. */
  lampiran: string[]
  /** Rapor yang dinilai lewat form dasar (memilih petunjuk "yang diamati"). */
  raporDasar: string | null
  /** Nasihat kejujuran di layar pembuka; harus dibaca & disetujui sebelum mulai. */
  nasihat: string
}) {
  const router = useRouter()
  const atas = useRef<HTMLDivElement>(null)
  const [pilihan, setPilihan] = useState<Record<string, BentukFormulir>>(pilihanAwal)
  const defAktif = formDasar.filter(d => pilihan[d.komponen] === 'dasar')
  const adaDasar = defAktif.length > 0
  // Bagian rinci yang ditanyakan: komponen rinci + modul lampiran + komponen bersama.
  const bagianAktif = useMemo(() => bagianBerlaku(bagian, pilihan, lampiran), [bagian, pilihan, lampiran])

  /** Urutan layar untuk satu pilihan bentuk — dipakai juga saat pilihan berubah, untuk tetap di komponen itu. */
  const susunLangkah = (p: Record<string, BentukFormulir>): Langkah[] => {
    const kode = new Set(formDasar.map(d => d.komponen))
    const out: Langkah[] = [{ jenis: 'intro' }]
    const sudah = new Set<string>()
    const tambahDasar = (k: string) => {
      const akhir = out[out.length - 1]
      if (akhir.jenis === 'dasar') akhir.komponen.push(k)
      else out.push({ jenis: 'dasar', komponen: [k] })
    }
    bagian.forEach((b, indeks) => {
      const k = b.komponenKode
      if (!kode.has(k) || lampiran.includes(b.lingkup)) { out.push({ jenis: 'bagian', indeks }); return }
      const pertama = !sudah.has(k)
      sudah.add(k)
      if (p[k] === 'dasar') { if (pertama) tambahDasar(k); return }
      out.push({ jenis: 'bagian', indeks, pilihKomponen: pertama ? k : undefined })
    })
    for (const d of formDasar) if (!sudah.has(d.komponen) && p[d.komponen] === 'dasar') tambahDasar(d.komponen)
    if (refleksi.length > 0) out.push({ jenis: 'refleksi' })
    out.push({ jenis: 'tinjau' })
    return out
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const daftarLangkah: Langkah[] = useMemo(() => susunLangkah(pilihan), [pilihan, bagian, formDasar, lampiran, refleksi.length])
  const langkahKomponen = (ls: Langkah[], k: string) =>
    ls.findIndex(l => (l.jenis === 'dasar' && l.komponen.includes(k)) || (l.jenis === 'bagian' && l.pilihKomponen === k))

  const [no, setNo] = useState(() => statusAwal === 'terkirim' ? daftarLangkah.length - 1 : 0)
  const [jawab, setJawab] = useState<Record<string, IsianJawaban>>(awalJawaban)
  const [refl, setRefl] = useState<Record<string, string>>(awalRefleksi)
  const [proses, setProses] = useState(false)
  const [terkirim, setTerkirim] = useState(statusAwal === 'terkirim')
  const [menyunting, setMenyunting] = useState(false)
  const [baruSaja, setBaruSaja] = useState(false)
  const [lihatKurang, setLihatKurang] = useState(false)
  // Sudah terkirim/berisi = pernah menyetujui nasihat; formulir baru harus menyetujuinya dulu.
  const [setuju, setSetuju] = useState(statusAwal !== 'belum')
  // Teks ketikan form dasar (boleh "3," sementara mengetik); angkanya dibaca saat dipakai.
  const [teksDasar, setTeksDasar] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(awalDasar).filter(([, v]) => v.nilai !== null).map(([k, v]) => [k, tampilAngka(v.nilai!)])))
  const [kosongDasar, setKosongDasar] = useState<Record<string, boolean>>(
    () => Object.fromEntries(Object.entries(awalDasar).map(([k, v]) => [k, v.nilai === null])))
  const [komentarDasar, setKomentarDasar] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(awalDasar).map(([k, v]) => [k, v.komentar])))
  const nilaiDasar: Record<string, number | null> = Object.fromEntries(formDasar.map(d => [d.komponen, kosongDasar[d.komponen] ? null : bacaAngka(teksDasar[d.komponen] ?? '')]))
  const dasarSalah = formDasar.filter(d => nilaiDasar[d.komponen] !== null && !nilaiDasarSah(nilaiDasar[d.komponen]!, d.maks)).map(d => d.komponen)
  /** Isian sah satu komponen; undefined = belum diisi atau angkanya di luar rentang. */
  const isianDasar = (d: FormDasarDef): IsianDasar | undefined => {
    const komentar = komentarDasar[d.komponen] ?? ''
    if (kosongDasar[d.komponen] && bolehTidakMengamati(d, tipe)) return { nilai: null, komentar }
    const v = nilaiDasar[d.komponen]
    return v !== null && !dasarSalah.includes(d.komponen) ? { nilai: v, komentar } : undefined
  }

  const langkah = daftarLangkah[no]
  const kunciIsian = (id: string): IsianJawaban => jawab[id] ?? { skor: null, alasan: '' }
  const ubah = (id: string, s: Partial<IsianJawaban>) => setJawab(m => ({ ...m, [id]: { ...(m[id] ?? { skor: null, alasan: '' }), ...s } }))

  const semuaButir = bagianAktif.flatMap(b => b.butir)
  const jumlahIsian = defAktif.length + semuaButir.length
  const terjawab = defAktif.filter(d => isianDasar(d) !== undefined).length
    + semuaButir.filter(i => jawab[i.id]?.skor != null).length
  const kurang = [
    ...kekuranganDasar(defAktif, Object.fromEntries(defAktif.map(d => [d.komponen, isianDasar(d)])), tipe)
      .map(k => ({ kode: k.kode, sebab: dasarSalah.includes(k.kode) ? 'rentang' as const : k.sebab })),
    ...kekuranganFormulir({ bagian: bagianAktif, jawaban: jawab, refleksi, jawabanRefleksi: refl }),
  ]
  const kurangKode = new Set(kurang.map(k => k.kode))
  const kunci = terkirim && !menyunting

  function pindah(ke: number) {
    setNo(ke)
    atas.current?.scrollIntoView({ block: 'start' })
  }

  /** Ganti bentuk komponen; layar tetap di komponen itu. `semua` = atur semua komponen sekaligus (layar pembuka). */
  function gantiBentuk(k: string | null, b: BentukFormulir) {
    const baru = k ? { ...pilihan, [k]: b } : Object.fromEntries(formDasar.map(d => [d.komponen, b]))
    setPilihan(baru)
    if (k) setNo(Math.max(0, langkahKomponen(susunLangkah(baru), k)))
  }

  /** Saklar "Form dasar / Pertanyaan rinci" untuk satu komponen. */
  const SaklarBentuk = ({ k }: { k: string }) => {
    const def = formDasar.find(d => d.komponen === k)
    if (!bisaPilihBentuk || !def) return null
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm" role="radiogroup" aria-label={`Bentuk penilaian ${def.nama}`}>
        <span className="text-muted-foreground">Isi {def.nama.toLowerCase()} dengan:</span>
        {([['dasar', 'Form dasar (1 angka)'], ['rinci', 'Pertanyaan rinci']] as const).map(([b, label]) => (
          <button key={b} type="button" role="radio" aria-checked={pilihan[k] === b} disabled={kunci || proses}
            onClick={() => gantiBentuk(k, b)}
            className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
              pilihan[k] === b ? 'border-primary bg-primary-wash text-foreground' : 'text-muted-foreground hover:bg-muted/50')}>
            {label}
          </button>
        ))}
      </div>
    )
  }

  async function kirimKeServer(kirim: boolean): Promise<boolean> {
    setProses(true)
    try {
      const h = await simpanFormulirAction({
        portal, pesertaId, tipe, kirim, bentukKomponen: bisaPilihBentuk ? pilihan : undefined,
        jawaban: semuaButir.filter(i => jawab[i.id]).map(i => ({ itemId: i.id, skor: jawab[i.id].skor, alasan: jawab[i.id].alasan })),
        // Angka di luar rentang tidak dikirim (isian lama dibiarkan); yang dikosongkan dihapus.
        dasar: defAktif.filter(d => !dasarSalah.includes(d.komponen) && (isianDasar(d) !== undefined || d.komponen in awalDasar))
          .map(d => ({ komponen: d.komponen, isian: isianDasar(d) ?? null })),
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
          <span className="tabular-nums">{terjawab} / {jumlahIsian} {adaDasar ? 'isian' : 'butir'} terisi</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={jumlahIsian} aria-valuenow={terjawab} aria-label="Isian terisi">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${jumlahIsian ? (terjawab / jumlahIsian) * 100 : 0}%` }} />
        </div>
      </div>

      {!terbuka && (
        <p className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">Pengisian untuk penilaian ini sudah ditutup. Jawaban hanya bisa dilihat.</p>
      )}

      {langkah.jenis === 'intro' && (
        <section className="space-y-4 rounded-2xl border bg-card p-5 md:p-6">
          <h2 className="font-heading text-xl font-medium">{judul}</h2>
          {nasihat && (
            <div className="space-y-3 rounded-xl border border-primary/30 bg-primary-wash p-4">
              <p className="font-heading text-lg font-medium">Sebelum mengisi</p>
              <p className="whitespace-pre-line text-sm leading-relaxed">{nasihat}</p>
              <label className="flex items-start gap-2 text-sm font-semibold">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={setuju} disabled={kunci}
                  onChange={e => setSetuju(e.target.checked)} />
                <span>Bismillah, saya akan mengisi dengan jujur, sungguh-sungguh, dan objektif.</span>
              </label>
            </div>
          )}
          <p className="whitespace-pre-line text-sm leading-relaxed">{pembuka}</p>
          {bisaPilihBentuk && (
            <div className="space-y-2 rounded-xl border p-4 text-sm">
              <p className="font-semibold">Form dasar atau pertanyaan rinci — dipilih per komponen</p>
              <p className="text-muted-foreground">
                Di awal tiap komponen (Kualitas & kuantitas, Perilaku, Inisiatif, Kerjasama, Tanggung jawab) Antum bisa memilih:
                <strong className="font-semibold text-foreground"> form dasar</strong> (satu angka, dipandu uraian A–E) atau
                <strong className="font-semibold text-foreground"> pertanyaan rinci</strong> (A–E per butir). Pilihan bisa diubah kapan saja sebelum dikirim.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Atur semua sekaligus:</span>
                {([['dasar', 'Semua form dasar'], ['rinci', 'Semua rinci']] as const).map(([b, label]) => (
                  <button key={b} type="button" disabled={kunci || proses} onClick={() => gantiBentuk(null, b)}
                    className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                      formDasar.every(d => pilihan[d.komponen] === b) ? 'border-primary bg-primary-wash' : 'text-muted-foreground hover:bg-muted/50')}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Isian bentuk yang tidak dipilih tetap tersimpan, tapi hanya bentuk yang dipilih saat dikirim yang dihitung.</p>
            </div>
          )}
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              Saat ini: {defAktif.length > 0 && `${defAktif.length} komponen form dasar`}{defAktif.length > 0 && semuaButir.length > 0 && ' + '}
              {semuaButir.length > 0 && `${semuaButir.length} butir rinci`}{refleksi.length > 0 ? ` dan ${refleksi.length} pertanyaan refleksi` : ''}.
            </li>
            {adaDasar && <li>Form dasar: pilih tingkat A–E yang paling mendekati kenyataan; angka boleh di antara dua tingkat (mis. 30 di antara A=36 dan B=27).</li>}
            {semuaButir.length > 0 && <li>Pertanyaan rinci: pilih tingkat yang paling menggambarkan kenyataan, bukan yang diharapkan. Nilai A dan D/E wajib disertai alasan atau contoh kejadian.</li>}
            {tipe !== 'S' && <li>Disiplin, spiritual, tahsin, dan tahfidz tidak dinilai di sini: datanya dari Kepala RQ (halaman Input) dan yang bersangkutan.</li>}
            <li>Jawaban tersimpan sebagai draf setiap pindah bagian; Anda bisa melanjutkannya nanti.</li>
            {tipe === 'P' && <li>Jawaban rekan digabung dan ditampilkan tanpa nama.</li>}
          </ul>
        </section>
      )}

      {langkah.jenis === 'bagian' && (() => {
        const b = bagian[langkah.indeks]
        return (
          <section className="space-y-4" aria-labelledby="judul-bagian">
            <header className="space-y-3 rounded-2xl border bg-card p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-warning">{b.komponen}</p>
                <h2 id="judul-bagian" className="font-heading text-xl font-medium">{b.judul}</h2>
                {b.peran && <p className="mt-0.5 text-sm text-muted-foreground">Khusus: {b.peran}</p>}
              </div>
              {langkah.pilihKomponen && <SaklarBentuk k={langkah.pilihKomponen} />}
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

      {langkah.jenis === 'dasar' && (
        <section className="space-y-4" aria-labelledby="judul-dasar">
          <header className="rounded-2xl border bg-card p-5">
            <h2 id="judul-dasar" className="font-heading text-xl font-medium">
              Form dasar{langkah.komponen.length === 1 ? `: ${formDasar.find(d => d.komponen === langkah.komponen[0])?.nama ?? ''}` : ''}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Klik tingkat yang paling mendekati, atau ketik angka di antaranya.</p>
          </header>
          {formDasar.filter(d => langkah.komponen.includes(d.komponen)).map(d => {
            const { tingkat, amati } = tingkatDasar(d, tipe, raporDasar)
            const v = nilaiDasar[d.komponen]
            const salah = dasarSalah.includes(d.komponen) || (lihatKurang && kurangKode.has(d.komponen))
            const kosong = !!kosongDasar[d.komponen] && bolehTidakMengamati(d, tipe)
            const perluKomentar = komentarDasarWajib(v, d.maks)
            return (
              <fieldset key={d.komponen} disabled={kunci || proses}
                className={cn('space-y-3 rounded-2xl border bg-card p-5', salah && 'border-destructive')}>
                <legend className="sr-only">{d.nama}</legend>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[15px] font-semibold leading-snug">{d.nama}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">Rentang 0–{d.maks}</p>
                </div>
                <SaklarBentuk k={d.komponen} />
                {amati.length > 0 && (
                  <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    <p className="mb-1 font-semibold text-foreground">Yang diamati</p>
                    <ul className="list-disc space-y-0.5 pl-4">{amati.map(a => <li key={a}>{a}</li>)}</ul>
                  </div>
                )}
                {bolehTidakMengamati(d, tipe) && (
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={kosong}
                      onChange={e => setKosongDasar(m => ({ ...m, [d.komponen]: e.target.checked }))} />
                    <span>Saya tidak cukup mengamati {d.nama.toLowerCase()} rekan ini <span className="text-muted-foreground">(tidak dinilai; dihitung dari penilai lain)</span></span>
                  </label>
                )}
                <div className={cn('grid gap-1.5', kosong && 'pointer-events-none opacity-40')} aria-hidden={kosong}>
                  {tingkat.map(t => {
                    const dipilih = v === t.nilai
                    return (
                      <button key={t.huruf} type="button" aria-pressed={dipilih}
                        onClick={() => setTeksDasar(m => ({ ...m, [d.komponen]: tampilAngka(t.nilai) }))}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                          dipilih ? 'border-primary bg-primary-wash' : 'hover:bg-muted/50',
                        )}>
                        <span className="w-5 shrink-0 font-bold">{t.huruf}</span>
                        <span className="w-7 shrink-0 text-right font-semibold tabular-nums">{t.nilai}</span>
                        <span className="min-w-0 flex-1 leading-snug">{t.deskriptor}</span>
                      </button>
                    )
                  })}
                </div>
                {!kosong && <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`dasar-${d.komponen}`} className="text-sm font-semibold">Nilai</label>
                  <Input id={`dasar-${d.komponen}`} inputMode="decimal" className="w-24 tabular-nums"
                    value={teksDasar[d.komponen] ?? ''} aria-invalid={salah}
                    onChange={e => setTeksDasar(m => ({ ...m, [d.komponen]: e.target.value }))} />
                  <span className="text-sm text-muted-foreground">dari {d.maks}</span>
                  {dasarSalah.includes(d.komponen) && <span className="text-sm text-destructive">Isi angka 0–{d.maks}.</span>}
                </div>}
                <div className="space-y-1">
                  <label htmlFor={`kom-${d.komponen}`} className="text-sm font-semibold">
                    Komentar / contoh kejadian{perluKomentar ? <span className="text-destructive"> *</span> : <span className="font-normal text-muted-foreground"> (boleh dikosongkan)</span>}
                  </label>
                  {perluKomentar && (
                    <p className="text-xs text-muted-foreground">Nilai setinggi/serendah ini perlu disertai contoh kejadian yang Antum lihat sendiri.</p>
                  )}
                  <Textarea id={`kom-${d.komponen}`} rows={2} maxLength={2000} value={komentarDasar[d.komponen] ?? ''}
                    aria-invalid={lihatKurang && perluKomentar && !(komentarDasar[d.komponen] ?? '').trim()}
                    onChange={e => setKomentarDasar(m => ({ ...m, [d.komponen]: e.target.value }))} />
                </div>
              </fieldset>
            )
          })}
        </section>
      )}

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
                <p className="text-sm">{adaDasar ? 'Semua isian sudah lengkap.' : 'Semua butir sudah terisi.'} Setelah dikirim, jawaban masih bisa diubah selama pengisian dibuka.</p>
              ) : (
                <div className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
                  <p className="flex items-center gap-1.5 font-semibold"><CircleAlert className="size-4" /> {kurang.length} hal belum lengkap</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {kurang.map(k => {
                      const tujuan = daftarLangkah.findIndex(l =>
                        l.jenis === 'bagian' ? bagian[l.indeks].butir.some(i => i.kode === k.kode)
                          : l.jenis === 'dasar' ? l.komponen.includes(k.kode)
                            : l.jenis === 'refleksi' && refleksi.some(r => r.def.kode === k.kode))
                      const nama = formDasar.find(d => d.komponen === k.kode)?.nama ?? k.kode
                      return (
                        <li key={k.kode}>
                          <button type="button" onClick={() => { setLihatKurang(true); pindah(tujuan) }}
                            className="rounded-md border bg-card px-2 py-0.5 text-xs font-semibold hover:bg-muted">
                            {nama} · {k.sebab === 'alasan' ? 'alasan kosong' : k.sebab === 'komentar' ? 'komentar kosong' : k.sebab === 'rentang' ? 'di luar rentang' : 'belum dijawab'}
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
            {!kunci && terbuka && !terkirim && (langkah.jenis === 'bagian' || langkah.jenis === 'dasar' || langkah.jenis === 'refleksi') && (
              <Button variant="ghost" disabled={proses} onClick={async () => { if (await kirimKeServer(false)) toast.success('Draf tersimpan.') }}>Simpan draf</Button>
            )}
            {langkah.jenis !== 'tinjau' && (
              <Button disabled={proses || (no === 0 && !!nasihat && !setuju && !kunci)} onClick={langkahBerikut}>{no === 0 ? 'Mulai' : 'Lanjut'} <ArrowRight /></Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

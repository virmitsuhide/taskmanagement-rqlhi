import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { Panel } from '@/components/dashboard/kit'
import { PkgBelumSiap, PkgKepala } from '@/components/pkg/PkgKepala'
import { BagikanSemua, CatatanKalibrasi } from '@/components/pkg/AksiPersetujuan'
import { Badge } from '@/components/ui/badge'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { getKepalaRq, getSemuaPegawai, kunciPegawai } from '@/lib/data/pkg'
import { getPersetujuan, getSemuaRapor } from '@/lib/data/pkg-hasil'
import { rataTipe, tandaiKalibrasi } from '@/lib/pkg/rapor'
import { LABEL_TIPE, type TipePenilai } from '@/lib/pkg/types'

interface PageProps {
  searchParams: Promise<{ tahun?: string }>
}

const angka = (x: number | null) => (x === null ? '—' : x.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))

/**
 * Kalibrasi & hasil: semua pegawai dalam satu tabel — siapa yang belum
 * selesai dinilai, di mana penilai berselisih jauh, dan nilai akhir
 * sementaranya. Setelah final tabel yang sama menampilkan foto yang terkunci
 * dan menjadi tempat membagikan rapor.
 */
export default async function PkgKalibrasiPage({ searchParams }: PageProps) {
  const m = await muatPkg((await searchParams).tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG · Kalibrasi & Hasil" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode, peserta, penugasan } = m
  const final = periode.status === 'final'
  const [{ hasil, dariFoto }, persetujuan, pegawai, kepalaRq] = await Promise.all([
    getSemuaRapor(periode), getPersetujuan(periode.id), getSemuaPegawai(), getKepalaRq(),
  ])
  const nama = new Map(pegawai.map(p => [kunciPegawai(p.jenis, p.id), p.nama]))
  if (kepalaRq) nama.set(kunciPegawai('user', kepalaRq.id), `${kepalaRq.nama} (Kepala RQ)`)
  const persetujuanPer = new Map(persetujuan.map(p => [p.peserta_id, p]))
  const aktifId = new Set(peserta.filter(p => p.status === 'aktif').map(p => p.id))

  // Siapa yang masih ditunggu — dikelompokkan per penilai agar bisa diingatkan satu per satu.
  const menunggu = new Map<string, number>()
  for (const t of penugasan) {
    if (t.status === 'terkirim' || !aktifId.has(t.peserta_id)) continue
    const k = kunciPegawai(t.penilai_jenis, t.penilai_id)
    menunggu.set(k, (menunggu.get(k) ?? 0) + 1)
  }
  const daftarMenunggu = [...menunggu.entries()].map(([k, n]) => ({ nama: nama.get(k) ?? 'Akun tidak dikenal', n })).sort((a, b) => b.n - a.n)

  const baris = hasil.map(({ peserta: p, rapor }) => {
    const milik = penugasan.filter(t => t.peserta_id === p.id)
    return {
      p, rapor, tanda: tandaiKalibrasi(rapor),
      terkirim: milik.filter(t => t.status === 'terkirim').length, total: milik.length,
    }
  }).sort((a, b) => b.rapor.akhir - a.rapor.akhir)

  // Predikat SOP bertingkat (A-, B+, …): sebaran diringkas per huruf depannya.
  const sebaran = ['A', 'B', 'C', 'D', 'E'].map(h => ({ h, n: baris.filter(b => b.rapor.predikat?.huruf.startsWith(h)).length }))
  const belumDibagikan = baris.filter(b => !persetujuanPer.get(b.p.id)?.dibagikan_at).length
  const tidakLengkap = baris.filter(b => !b.rapor.lengkap).length

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
        <PkgKepala periode={periode} daftar={m.daftar} aktif="/pkg/kalibrasi"
          konteks={final ? 'Hasil terkunci. Rapor dibagikan ke pegawai dari sini.' : 'Nilai sementara dari penilaian yang sudah terkirim. Tinjau selisih antar-penilai sebelum menutup periode.'} />

        {!final && periode.status === 'isi' && (
          <p className="rounded-xl border bg-muted/40 p-3 text-sm">
            Pengisian masih dibuka — angka di bawah akan berubah. Tutup pengisian (tab Ringkasan) untuk memulai kalibrasi.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Ringkas label="Peserta" nilai={baris.length} />
          <Ringkas label="Penilaian terkirim" nilai={`${penugasan.filter(t => t.status === 'terkirim' && aktifId.has(t.peserta_id)).length}/${penugasan.filter(t => aktifId.has(t.peserta_id)).length}`} />
          <Ringkas label="Tidak lengkap" nilai={tidakLengkap} peringatan={tidakLengkap > 0} />
          <div className="rounded-2xl border bg-card p-4">
            <p className="text-[13px] font-medium text-muted-foreground">Sebaran predikat</p>
            <p className="mt-2 flex gap-3 font-heading text-lg tabular-nums">{sebaran.map(s => <span key={s.h}>{s.h} <span className="text-muted-foreground">{s.n}</span></span>)}</p>
          </div>
        </div>

        {daftarMenunggu.length > 0 && (
          <Panel title="Belum mengisi" sub="Penilai yang penugasannya belum terkirim — untuk diingatkan.">
            <ul className="flex flex-wrap gap-2">
              {daftarMenunggu.map(d => <li key={d.nama}><Badge variant="outline">{d.nama} · {d.n}</Badge></li>)}
            </ul>
          </Panel>
        )}

        <Panel title="Hasil per pegawai" sub={dariFoto ? 'Dari foto yang dikunci saat final.' : 'Dihitung langsung — belum final.'}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[50rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Pegawai</th>
                  <th className="px-2 py-2 font-semibold">Terkirim</th>
                  {(['K', 'KO', 'E', 'P', 'S'] as TipePenilai[]).map(t => <th key={t} className="px-2 py-2 text-right font-semibold" title={LABEL_TIPE[t]}>{t}</th>)}
                  <th className="px-2 py-2 text-right font-semibold">Nilai</th>
                  <th className="px-2 py-2 font-semibold">Predikat</th>
                  <th className="py-2 pl-2 font-semibold">{final ? 'Rapor' : 'Tinjau'}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {baris.map(({ p, rapor, tanda, terkirim, total }) => {
                  const per = persetujuanPer.get(p.id)
                  return (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 align-top">
                        <p className="font-semibold">{p.nama}</p>
                        {(tanda.length > 0 || !rapor.lengkap || p.catatan_kalibrasi || !final) && (
                          <details className="mt-1 text-xs">
                            <summary className="cursor-pointer text-muted-foreground">
                              {tanda.length > 0 && <span className="mr-2 inline-flex items-center gap-1 text-warning"><AlertTriangle className="size-3" />{tanda.length} selisih</span>}
                              {!rapor.lengkap && <span className="mr-2 text-destructive">tidak lengkap</span>}
                              catatan
                            </summary>
                            <div className="mt-2 space-y-2">
                              {tanda.length > 0 && <ul className="list-disc space-y-0.5 pl-4">{tanda.map(t => <li key={t.kode + t.sebab}><strong>{t.nama}:</strong> {t.sebab}</li>)}</ul>}
                              <CatatanKalibrasi pesertaId={p.id} awal={p.catatan_kalibrasi ?? ''} terkunci={final} />
                            </div>
                          </details>
                        )}
                      </td>
                      <td className="px-2 py-2 align-top tabular-nums text-muted-foreground">{terkirim}/{total}</td>
                      {(['K', 'KO', 'E', 'P', 'S'] as TipePenilai[]).map(t => <td key={t} className="px-2 py-2 text-right align-top tabular-nums">{angka(rataTipe(rapor, t))}</td>)}
                      <td className="px-2 py-2 text-right align-top font-heading text-lg tabular-nums">{rapor.akhir}</td>
                      <td className="px-2 py-2 align-top">{rapor.predikat ? `${rapor.predikat.huruf} · ${rapor.predikat.sebutan}` : '—'}</td>
                      <td className="py-2 pl-2 align-top">
                        <Link href={`/pkg/rapor/${p.id}?tahun=${periode.tahun}`} className="font-semibold text-primary hover:underline">Buka</Link>
                        {final && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {per?.keberatan && !per.tanggapan ? <span className="text-warning">keberatan baru</span>
                              : per?.ttd_at ? 'ditandatangani' : per?.dibagikan_at ? 'dibagikan' : 'belum dibagikan'}
                          </p>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Nilai 0–100 menurut satu tipe penilai (rata-rata bila pegawai berapor dua). K = Kepala RQ, KO = atasan internal, E = eksternal (BPH/Kepala Sekolah), P = rekan, S = diri sendiri. Rekan baru tampil bila ≥ 3 orang.</p>
        </Panel>

        {final && (
          <Panel title="Bagikan rapor" sub="Pegawai baru melihat rapornya setelah dibagikan.">
            <BagikanSemua periodeId={periode.id} belum={belumDibagikan} />
          </Panel>
        )}
      </div>
    </div>
  )
}

function Ringkas({ label, nilai, peringatan }: { label: string; nilai: string | number; peringatan?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className={`mt-2 font-heading text-3xl tabular-nums ${peringatan ? 'text-warning' : ''}`}>{nilai}</p>
    </div>
  )
}

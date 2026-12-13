import Link from 'next/link'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { PkgBelumSiap } from '@/components/pkg/PkgKepala'
import { LembarRapor } from '@/components/pkg/LembarRapor'
import { AksiKepalaRapor } from '@/components/pkg/AksiPersetujuan'
import { PrintButton } from '@/components/keuangan/PrintButton'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { getPersetujuan, getRaporPeserta } from '@/lib/data/pkg-hasil'
import { tandaiKalibrasi } from '@/lib/pkg/rapor'
import { kompilasiKomentar } from '@/lib/pkg/kompilasi'
import { KompilasiKomentar } from '@/components/pkg/KompilasiKomentar'

interface PageProps {
  params: Promise<{ pesertaId: string }>
  searchParams: Promise<{ tahun?: string }>
}

/** Rapor PKG satu pegawai bagi Kepala RQ: pratinjau sebelum final, lembar resmi sesudahnya. */
export default async function PkgRaporKepalaPage({ params, searchParams }: PageProps) {
  const { pesertaId } = await params
  const m = await muatPkg((await searchParams).tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG · Rapor" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode } = m
  const ada = await getRaporPeserta(periode, pesertaId)
  if (!ada) {
    return (
      <div>
        {kepala}
        <p className="mx-auto max-w-3xl p-8 text-center text-sm text-muted-foreground">Rapor pegawai ini tidak ditemukan pada periode {periode.nama}.</p>
      </div>
    )
  }
  const { hasil, dariFoto } = ada
  const final = periode.status === 'final'
  const persetujuan = (await getPersetujuan(periode.id)).find(p => p.peserta_id === pesertaId) ?? null
  const tanda = tandaiKalibrasi(hasil.rapor)
  // Sesudah final rapor dibaca dari foto (tanpa komentar mentah): narasinya sudah ada di lembar rapor.
  const kompilasi = hasil.komentar ? kompilasiKomentar(periode.konfigurasi.refleksi ?? [], hasil.komentar) : null

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link href={`/pkg/kalibrasi?tahun=${periode.tahun}`} className="text-sm font-semibold text-primary hover:underline">← Kalibrasi &amp; Hasil</Link>
          <PrintButton />
        </div>
        {tanda.length > 0 && !final && (
          <div className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm print:hidden">
            <p className="font-semibold">Perlu ditinjau:</p>
            <ul className="mt-1 list-disc pl-5">{tanda.map(t => <li key={t.kode + t.sebab}><strong>{t.nama}:</strong> {t.sebab}</li>)}</ul>
          </div>
        )}
        {kompilasi && (
          <KompilasiKomentar key={pesertaId} pesertaId={pesertaId} kompilasi={kompilasi}
            narasi={hasil.peserta.narasi_rapor ?? {}} terkunci={final} />
        )}
        <LembarRapor r={hasil.rapor} sementara={!dariFoto}>
          <AksiKepalaRapor periodeId={periode.id} pesertaId={pesertaId} final={final} persetujuan={persetujuan} />
        </LembarRapor>
      </div>
    </div>
  )
}

import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { PkgBelumSiap, PkgKepala } from '@/components/pkg/PkgKepala'
import { KelolaPeserta } from '@/components/pkg/KelolaPeserta'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { getCalonPeserta, kunciPegawai } from '@/lib/data/pkg'
import { periksaKesiapan } from '@/lib/pkg/kesiapan'

interface PageProps {
  searchParams: Promise<{ tahun?: string }>
}

/** Siapa yang dinilai tahun ini, beserta porsi mengajar & jabatannya. */
export default async function PkgPesertaPage({ searchParams }: PageProps) {
  const m = await muatPkg((await searchParams).tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG · Peserta" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode, bank, peserta, penugasan, inputKepala } = m
  const semua = await getCalonPeserta()
  const terdaftar = new Set(peserta.map(p => kunciPegawai(p.pegawai_jenis, p.pegawai_id)))
  const kandidat = semua.filter(p => !terdaftar.has(kunciPegawai(p.jenis, p.id)))
  const kesiapan = periksaKesiapan({ peserta, penugasan, items: bank.items, peran: bank.peran, rapor: periode.konfigurasi.rapor ?? [], inputKepala })

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-8">
        <PkgKepala periode={periode} daftar={m.daftar} aktif="/pkg/peserta" />
        <KelolaPeserta
          periodeId={periode.id} terkunci={periode.status === 'final'}
          peserta={peserta} kandidat={kandidat} peran={bank.peran} rapor={periode.konfigurasi.rapor ?? []} kesiapan={kesiapan}
        />
      </div>
    </div>
  )
}

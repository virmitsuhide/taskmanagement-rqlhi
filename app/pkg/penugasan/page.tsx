import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { PkgBelumSiap, PkgKepala } from '@/components/pkg/PkgKepala'
import { KelolaPenugasan } from '@/components/pkg/KelolaPenugasan'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { getPenilaiPool } from '@/lib/data/pkg'
import { periksaKesiapan } from '@/lib/pkg/kesiapan'

interface PageProps {
  searchParams: Promise<{ tahun?: string }>
}

/** Penugasan penilai: KO per lingkup dan peer untuk tiap peserta. */
export default async function PkgPenugasanPage({ searchParams }: PageProps) {
  const m = await muatPkg((await searchParams).tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG · Penugasan" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode, bank, peserta, penugasan, inputKepala } = m
  const pegawai = await getPenilaiPool()
  const kesiapan = periksaKesiapan({ peserta, penugasan, items: bank.items, peran: bank.peran, rapor: periode.konfigurasi.rapor ?? [], inputKepala })

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-8">
        <PkgKepala periode={periode} daftar={m.daftar} aktif="/pkg/penugasan"
          konteks="Penilai ditugaskan, bukan memilih sendiri. Self dan Kepala RQ otomatis; tentukan atasan internal, penilai eksternal, dan peer tiap rapor." />
        <KelolaPenugasan
          terkunci={periode.status === 'final'} peserta={peserta} penugasan={penugasan}
          peran={bank.peran} rapor={periode.konfigurasi.rapor ?? []} pegawai={pegawai} kesiapan={kesiapan}
        />
      </div>
    </div>
  )
}

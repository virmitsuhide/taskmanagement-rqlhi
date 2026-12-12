import Link from 'next/link'
import { Check } from 'lucide-react'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { PkgBelumSiap, PkgKepala } from '@/components/pkg/PkgKepala'
import { FormInputKepala } from '@/components/pkg/FormInputKepala'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { getUsulan } from '@/lib/data/pkg'
import { butirInputPeserta, periksaKesiapan } from '@/lib/pkg/kesiapan'
import type { Usulan } from '@/lib/pkg/usulan'
import { cn } from '@/lib/utils'

interface PageProps {
  searchParams: Promise<{ tahun?: string; p?: string }>
}

/**
 * Input Kepala RQ: beban kerja, disiplin, tahsin, tahfidz, dan penyesuaian
 * per pegawai. Data yang sudah ada di sistem muncul sebagai usulan.
 */
export default async function PkgInputPage({ searchParams }: PageProps) {
  const sp = await searchParams
  const m = await muatPkg(sp.tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG · Input Kepala RQ" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode, bank, peserta, penugasan, inputKepala, penyesuaian } = m
  const aktif = peserta.filter(p => p.status === 'aktif')
  const kesiapan = new Map(periksaKesiapan({ peserta, penugasan, items: bank.items, peran: bank.peran, rapor: periode.konfigurasi.rapor ?? [], inputKepala }).map(k => [k.pesertaId, k]))
  const terpilih = aktif.find(p => p.id === sp.p) ?? aktif[0] ?? null

  // Usulan hanya ada untuk guru — karyawan & pengurus tak punya data KPI/setoran.
  let usulan: Record<string, Usulan> = {}
  if (terpilih?.pegawai_jenis === 'teacher') usulan = await getUsulan(terpilih.pegawai_id, periode.tahun)

  // Butir input berbeda per rapor (mis. tahsin/tahfidz khusus Bendahara).
  const butir = terpilih ? butirInputPeserta(bank.items, terpilih) : []

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-8">
        <PkgKepala periode={periode} daftar={m.daftar} aktif="/pkg/input"
          konteks={`Disiplin (data), tahsin, dan tahfidz diisi Kepala RQ. Tahsin & tahfidz = 90% isian ini + 10% penilaian diri. Batas data: ${periode.cutoff_data ?? 'belum ditetapkan'}.`} />

        {aktif.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada peserta aktif. Tambahkan di tab Peserta.</p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
            <nav aria-label="Pilih pegawai" className="lg:sticky lg:top-24 lg:self-start">
              <ul className="max-h-[70vh] divide-y overflow-y-auto rounded-2xl border bg-card">
                {aktif.map(p => {
                  const k = kesiapan.get(p.id)
                  const lengkap = !!k && k.inputTerisi === k.inputTotal
                  return (
                    <li key={p.id}>
                      <Link href={`/pkg/input?tahun=${periode.tahun}&p=${p.id}`} aria-current={p.id === terpilih?.id ? 'true' : undefined}
                        className={cn('flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted/50', p.id === terpilih?.id && 'bg-primary-wash font-semibold')}>
                        <span className="min-w-0 flex-1 truncate">{p.nama}</span>
                        {lengkap
                          ? <Check className="size-4 shrink-0 text-success" aria-label="Lengkap" />
                          : <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{k?.inputTerisi ?? 0}/{k?.inputTotal ?? 0}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>

            {terpilih && (
              <div className="min-w-0 space-y-3">
                <h2 className="font-heading text-xl font-medium">{terpilih.nama}</h2>
                {/* key: pindah pegawai harus mengosongkan state form, bukan membawa isiannya. */}
                <FormInputKepala
                  key={terpilih.id}
                  pesertaId={terpilih.id}
                  terkunci={periode.status === 'final'}
                  kelompok={bank.kelompok}
                  items={butir}
                  tersimpan={inputKepala.filter(x => x.peserta_id === terpilih.id)}
                  usulan={usulan}
                  penyesuaianDef={periode.konfigurasi.penyesuaian ?? []}
                  penyesuaianAda={penyesuaian.filter(x => x.peserta_id === terpilih.id)}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

import Link from 'next/link'
import { ClipboardList, FileCheck2, UserCheck, Users } from 'lucide-react'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { KpiCard, Panel } from '@/components/dashboard/kit'
import { PkgBelumSiap, PkgKepala } from '@/components/pkg/PkgKepala'
import { PanelPeriode } from '@/components/pkg/PanelPeriode'
import { muatPkg } from '@/lib/data/pkg-halaman'
import { periksaKesiapan } from '@/lib/pkg/kesiapan'

interface PageProps {
  searchParams: Promise<{ tahun?: string }>
}

/**
 * Ringkasan PKG untuk Kepala RQ: tahap periode, kesiapan peserta, dan
 * kemajuan pengisian. Pegawai lain tidak masuk lewat sini — mereka hanya
 * mengisi penilaian yang ditugaskan (tahap berikutnya).
 */
export default async function PkgPage({ searchParams }: PageProps) {
  const m = await muatPkg((await searchParams).tahun)
  const kepala = <DashboardHeader displayName={m.session.displayName} role={m.session.role} title="PKG" ownH1 />
  if (m.periode === null) return <div>{kepala}<PkgBelumSiap tabelHilang={m.tabelHilang} /></div>

  const { periode, bank, peserta, penugasan, inputKepala } = m
  const aktif = peserta.filter(p => p.status === 'aktif')
  const kesiapan = periksaKesiapan({ peserta, penugasan, items: bank.items, peran: bank.peran, rapor: periode.konfigurasi.rapor ?? [], inputKepala })
  const bermasalah = kesiapan.filter(k => k.masalah.length > 0)
  const terkirim = penugasan.filter(t => t.status === 'terkirim').length
  const inputTerisi = kesiapan.reduce((a, k) => a + k.inputTerisi, 0)
  const inputTotal = kesiapan.reduce((a, k) => a + k.inputTotal, 0)

  const hambatan: string[] = []
  const belumKirim = penugasan.filter(t => t.status !== 'terkirim' && aktif.some(p => p.id === t.peserta_id)).length
  if (periode.status !== 'draft' && belumKirim > 0) {
    hambatan.push(`${belumKirim} penugasan belum terkirim${periode.status === 'kalibrasi' ? ' — penilaian yang kosong membuat nilai pegawainya tidak lengkap saat dikunci' : ''}. Lihat siapa saja di tab Kalibrasi & Hasil.`)
  }
  if (periode.status === 'draft' && bermasalah.length > 0) hambatan.push(`${bermasalah.length} peserta masih punya masalah penugasan atau data (lihat panel di bawah).`)
  const tanpaPeer = periode.status !== 'draft' ? 0 : kesiapan.filter(k => k.peringatan.some(w => w.includes('peer'))).length
  if (tanpaPeer > 0) hambatan.push(`${tanpaPeer} peserta punya peer kurang dari 3 — hasil penilaian rekannya tidak akan ditampilkan.`)

  return (
    <div>
      {kepala}
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-8">
        <PkgKepala periode={periode} daftar={m.daftar} aktif="/pkg" />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Peserta aktif" value={aktif.length} icon={<Users />} href={`/pkg/peserta?tahun=${periode.tahun}`}
            sub={bermasalah.length ? `${bermasalah.length} perlu dibereskan` : aktif.length ? 'semua siap' : 'belum ada'}
            tone={bermasalah.length ? 'warning' : undefined} />
          <KpiCard label="Penugasan" value={penugasan.length} icon={<ClipboardList />} href={`/pkg/penugasan?tahun=${periode.tahun}`}
            sub="self, KO, Kepala RQ, peer" />
          <KpiCard label="Penilaian terkirim" value={terkirim} icon={<FileCheck2 />}
            sub={penugasan.length ? `${Math.round((terkirim / penugasan.length) * 100)}% dari penugasan` : undefined} />
          <KpiCard label="Input Kepala RQ" value={inputTotal ? Math.round((inputTerisi / inputTotal) * 100) : 0} unit="%" icon={<UserCheck />}
            href={`/pkg/input?tahun=${periode.tahun}`} sub={`${inputTerisi} dari ${inputTotal} butir`} />
        </div>

        <p className="text-sm">
          <Link href="/pkg/isi" className="font-semibold text-primary hover:underline">Penilaian yang ditugaskan kepada saya →</Link>
        </p>

        <Panel title="Tahap periode" sub="Pegawai baru melihat menu PKG setelah pengisian dibuka.">
          <PanelPeriode periode={periode} hambatan={hambatan} />
        </Panel>

        {bermasalah.length > 0 && (
          <Panel title="Perlu dibereskan" sub="Tanpa ini, nilai pegawai tidak bisa dihitung dengan benar.">
            <ul className="divide-y">
              {bermasalah.map(k => {
                const p = peserta.find(x => x.id === k.pesertaId)!
                return (
                  <li key={k.pesertaId} className="py-2.5">
                    <p className="text-sm font-semibold">{p.nama}</p>
                    <ul className="mt-0.5 list-disc pl-5 text-sm text-muted-foreground">
                      {k.masalah.map(x => <li key={x}>{x}</li>)}
                    </ul>
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-sm">
              <Link href={`/pkg/penugasan?tahun=${periode.tahun}`} className="font-semibold text-primary hover:underline">Buka penugasan →</Link>
            </p>
          </Panel>
        )}
      </div>
    </div>
  )
}

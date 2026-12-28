import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { getSession } from '@/lib/auth/session'
import { ROLE_LABELS, canEditSprintJabatan, getSprintJabatan, isProductOwner } from '@/lib/auth/permissions'
import { getRingkasanSprint, getSprintJabatan as getDataSprintJabatan, type RingkasJabatan } from '@/lib/data/sprint'
import { akhirPeriode, bolehDitutup, geserPeriode, labelPeriode, parsePeriode, periodeDari, type FaseSprint } from '@/lib/tasks/sprint'
import { daysBetween, today } from '@/lib/tasks/gantt'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { NavTugas } from '@/components/tasks/NavTugas'
import { DaftarKomitmen, DaftarSaran, FormReview, KartuGoal, TombolTutupSprint } from '@/components/tasks/sprint/SprintPanels'
import { SaringanPilih } from '@/components/ui/saringan'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/types'

interface PageProps {
  searchParams: Promise<{ periode?: string; jabatan?: string }>
}

const FASE: Record<FaseSprint, { label: string; warna: string; wash: string }> = {
  perencanaan:        { label: 'Perencanaan',        warna: 'var(--info)',             wash: 'var(--info-wash)' },
  berjalan:           { label: 'Berjalan',           warna: 'var(--success)',          wash: 'var(--success-wash)' },
  menunggu_penutupan: { label: 'Menunggu penutupan', warna: 'var(--warning)',          wash: 'var(--warning-wash)' },
  ditutup:            { label: 'Ditutup',            warna: 'var(--muted-foreground)', wash: 'var(--muted)' },
}

/**
 * Sprint bulanan — janji sebulan yang diambil dari Gantt.
 *
 * Satu halaman untuk ketiga momen Scrum: perencanaan (goal & komitmen),
 * pemantauan (komitmen vs selesai, dependensi yang bentrok), dan review
 * (hasil goal & retrospektif). Periode & jabatan di query string supaya
 * tautannya bisa dibagikan di rapat apa adanya.
 */
export default async function SprintPage({ searchParams }: PageProps) {
  const session = await getSession()
  if (!session) redirect('/login')
  const jabatanBoleh = getSprintJabatan(session.role)
  if (jabatanBoleh.length === 0) redirect('/rapat')

  const params = await searchParams
  const hariIni = today()
  const periodeIni = periodeDari(hariIni)
  const periode = parsePeriode(params.periode) ?? periodeIni
  const jabatan = jabatanBoleh.find(j => j === params.jabatan) ?? session.role
  const pemantau = jabatanBoleh.length > 1
  const po = isProductOwner(session.role)

  const [data, ringkasan] = await Promise.all([
    getDataSprintJabatan(periode, jabatan, session),
    pemantau ? getRingkasanSprint(periode, jabatanBoleh) : Promise.resolve(null),
  ])
  const { sprint } = data
  const terkunci = sprint.fase === 'ditutup'
  const bisaUbah = canEditSprintJabatan(session.role, jabatan)
  const fase = FASE[sprint.fase]
  const sisaHari = sprint.fase === 'berjalan' ? daysBetween(hariIni, akhirPeriode(periode)) : null
  const rataSelesai = data.riwayat.length > 0 ? data.riwayat.reduce((t, r) => t + r.selesaiPoin, 0) / data.riwayat.length : null
  const bolehSusun = periode >= geserPeriode(periodeIni, -1) && periode <= geserPeriode(periodeIni, 1)
  const href = (p: string, j: UserRole = jabatan) =>
    `/tasks/sprint?periode=${p.slice(0, 7)}${j !== session.role ? `&jabatan=${j}` : ''}`

  const { ringkas } = data
  // Kepala RQ memantau semua jabatan, jadi ringkasannya di atas; yang lain melihat miliknya dulu.
  const pantauan = ringkasan && (
    <SemuaJabatan baris={ringkasan.baris} aktif={jabatan} href={j => href(periode, j)}>
      {po && data.tabelAda && bolehDitutup(periode, hariIni, sprint.ditutupAt) && sprint.id && (
        <TombolTutupSprint periode={periode} label={labelPeriode(periode)} />
      )}
    </SemuaJabatan>
  )
  const tampilUbah = data.tabelAda && bolehSusun

  return (
    <div>
      <DashboardHeader
        displayName={session.displayName} role={session.role} title="Sprint bulanan" showBack ownH1
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: 'Sprint bulanan' }]}
      />
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:space-y-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-heading text-3xl leading-tight">Sprint {labelPeriode(periode)}</h1>
              <span className="rounded-md px-2 py-0.5 text-xs font-semibold" style={{ background: fase.wash, color: fase.warna }}>{fase.label}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {sprint.fase === 'berjalan' && (sisaHari === 0 ? 'Hari terakhir bulan ini. ' : `Sisa ${sisaHari} hari. `)}
              {sprint.fase === 'perencanaan' && 'Tulis goal dan sanggupi tugas sebelum bulannya mulai. '}
              {sprint.fase === 'menunggu_penutupan' && 'Bulannya sudah lewat. Isi review, lalu Kepala RQ menutup sprint. '}
              {terkunci && 'Sudah ditutup, jadi angka di halaman ini tidak berubah lagi. '}
              {periode !== periodeIni && <Link href={href(periodeIni)} className="font-semibold text-primary hover:underline">Ke bulan ini</Link>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <TombolBulan href={href(geserPeriode(periode, -1))} label={`Sprint ${labelPeriode(geserPeriode(periode, -1))}`}><ChevronLeft className="h-4 w-4" /></TombolBulan>
            <TombolBulan href={href(geserPeriode(periode, 1))} label={`Sprint ${labelPeriode(geserPeriode(periode, 1))}`}><ChevronRight className="h-4 w-4" /></TombolBulan>
          </div>
        </div>

        <NavTugas aktif="sprint" role={session.role} />

        {pemantau && (
          <SaringanPilih label="Jabatan" options={jabatanBoleh.map(j => ({ label: ROLE_LABELS[j], href: href(periode, j), active: j === jabatan }))} />
        )}

        {!data.tabelAda && (
          <p className="flex gap-2 rounded-xl bg-warning-wash px-4 py-3 text-sm text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>Fitur sprint belum aktif. Jalankan <code>drizzle/0072_sprint_bulanan_PASTE_TO_SUPABASE.sql</code> di Supabase SQL Editor.</span>
          </p>
        )}

        {po && pantauan}

        <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <KartuGoal
            key={`goal-${periode}-${jabatan}-${data.goal?.goal ?? ''}-${data.goal?.disahkanAt ?? ''}`}
            periode={periode} jabatan={jabatan} labelJabatan={ROLE_LABELS[jabatan]} goal={data.goal}
            bisaUbah={bisaUbah && tampilUbah} productOwner={po && tampilUbah} terkunci={terkunci}
          />
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-heading text-xl font-medium">Kemajuan</h2>
            {ringkas.persen === null ? (
              <p className="mt-2 text-sm text-muted-foreground">Dihitung setelah ada tugas yang disanggupi.</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  <span className="mr-1.5 text-3xl font-semibold tabular-nums text-foreground">{ringkas.selesaiPoin}</span>
                  dari {ringkas.komitmenPoin} poin selesai
                </p>
                <Batang persen={ringkas.persen} className="mt-3" />
                <p className="mt-3 text-[13px] text-muted-foreground">
                  {ringkas.selesai} dari {ringkas.jumlah} tugas sudah diverifikasi
                  {ringkas.tengahSprint > 0 && `, ${ringkas.tengahSprint} disanggupi di tengah bulan`}
                </p>
              </>
            )}
          </section>
        </div>

        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-2 font-heading text-xl font-medium">Tugas yang disanggupi</h2>
          <DaftarKomitmen items={data.items} dependensi={data.dependensi} bisaUbah={bisaUbah && tampilUbah} terkunci={terkunci} />
        </section>

        {bisaUbah && !terkunci && tampilUbah && (
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-heading text-xl font-medium">Saran dari Gantt</h2>
            <DaftarSaran periode={periode} saran={data.saran} dependensi={data.dependensi} komitmenPoin={ringkas.komitmenPoin} rataSelesai={rataSelesai} />
          </section>
        )}

        {sprint.fase !== 'perencanaan' && (
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="mb-3 font-heading text-xl font-medium">Review akhir bulan</h2>
            <FormReview
              key={`review-${periode}-${jabatan}`}
              periode={periode} jabatan={jabatan} goal={data.goal}
              bisaUbah={bisaUbah && tampilUbah} terkunci={terkunci}
            />
          </section>
        )}

        {!po && pantauan}
      </div>
    </div>
  )
}

function TombolBulan({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-[10px] border border-input bg-card transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:w-9">
      {children}
    </Link>
  )
}

function Batang({ persen, className }: { persen: number; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)} role="progressbar" aria-label="Poin selesai" aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
      <div className="h-full rounded-full bg-primary" style={{ width: `${persen}%` }} />
    </div>
  )
}

const HASIL: Record<NonNullable<RingkasJabatan['hasil']>, { label: string; kelas: string }> = {
  tercapai: { label: 'Tercapai', kelas: 'text-success' },
  sebagian: { label: 'Sebagian tercapai', kelas: 'text-warning' },
  tidak: { label: 'Tidak tercapai', kelas: 'text-destructive' },
}

/** Pantauan semua jabatan. Yang belum mengisi apa pun dikumpulkan di satu baris, bukan menjadi baris-baris kosong. */
function SemuaJabatan({ baris, aktif, href, children }: { baris: RingkasJabatan[]; aktif: UserRole; href: (j: UserRole) => string; children?: React.ReactNode }) {
  const mengisi = baris.filter(b => b.goal || b.ringkas.persen !== null)
  const belum = baris.filter(b => !b.goal && b.ringkas.persen === null)
  const sel = 'block lg:table-cell lg:px-3 lg:py-3'
  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-medium">Semua jabatan</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Tugas dihitung selesai setelah diverifikasi pemberi tugas.</p>
        </div>
        {children}
      </div>
      {mengisi.length > 0 && (
        <table className="mt-3 block w-full text-sm lg:table lg:table-fixed">
          <thead className="hidden lg:table-header-group">
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="w-[17%] pb-2 pr-3 font-medium">Jabatan</th>
              <th scope="col" className="w-[37%] px-3 pb-2 font-medium">Goal</th>
              <th scope="col" className="w-[18%] px-3 pb-2 font-medium">Poin selesai</th>
              <th scope="col" className="w-[14%] px-3 pb-2 font-medium">Perlu dilihat</th>
              <th scope="col" className="w-[14%] pb-2 pl-3 font-medium">Hasil</th>
            </tr>
          </thead>
          <tbody className="block lg:table-row-group">
            {mengisi.map(b => (
              <tr key={b.jabatan} className="block space-y-1.5 border-t py-3.5 align-top lg:table-row lg:py-0">
                <td className={cn(sel, 'lg:pl-0')}>
                  <Link href={href(b.jabatan)} aria-current={b.jabatan === aktif ? 'true' : undefined} className={cn('font-semibold hover:underline', b.jabatan === aktif && 'text-primary')}>{ROLE_LABELS[b.jabatan]}</Link>
                </td>
                <td className={sel}>
                  {b.goal ? (
                    <>
                      <span className="line-clamp-2" title={b.goal}>{b.goal}</span>
                      {!b.disahkan && <span className="text-xs font-medium text-warning">Menunggu pengesahan</span>}
                    </>
                  ) : <span className="text-muted-foreground">Belum ditulis</span>}
                </td>
                <td className={sel}>
                  {b.ringkas.persen === null ? <span className="text-muted-foreground">Belum menyanggupi tugas</span> : (
                    <>
                      <span className="text-[13px] tabular-nums">{b.ringkas.selesaiPoin} dari {b.ringkas.komitmenPoin}</span>
                      <Batang persen={b.ringkas.persen} className="mt-1" />
                    </>
                  )}
                </td>
                <td className={cn(sel, 'text-[13px] font-medium empty:hidden lg:empty:table-cell')}>
                  {b.bentrok > 0 && <span className="block text-destructive">{b.bentrok} bentrok</span>}
                  {b.terbawa > 0 && <span className="block text-warning">{b.terbawa} terbawa</span>}
                </td>
                <td className={cn(sel, 'text-[13px] font-medium empty:hidden lg:pr-0 lg:empty:table-cell', b.hasil && HASIL[b.hasil].kelas)}>{b.hasil && HASIL[b.hasil].label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {belum.length > 0 && (
        <div className={cn('mt-3 text-sm', mengisi.length > 0 && 'border-t pt-3.5')}>
          <p className="text-muted-foreground">{belum.length} jabatan belum menulis goal atau menyanggupi tugas</p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            {belum.map(b => <Link key={b.jabatan} href={href(b.jabatan)} className={cn('font-medium hover:underline max-md:py-2', b.jabatan === aktif && 'text-primary')}>{ROLE_LABELS[b.jabatan]}</Link>)}
          </p>
        </div>
      )}
    </section>
  )
}

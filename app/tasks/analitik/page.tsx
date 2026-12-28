import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { ROLE_LABELS, canViewAnalytics, canViewTasks } from '@/lib/auth/permissions'
import { getTugasTim } from '@/lib/data/analitik-tim'
import { tanggalWIB } from '@/lib/rq/ujian'
import { bacaRentang, hitungAnalitik } from '@/lib/tasks/analitik'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { NavTugas } from '@/components/tasks/NavTugas'
import { AnalitikTimView } from '@/components/tasks/AnalitikTimView'
import type { UserRole } from '@/types'

export const metadata = { title: 'Analitik Tim' }

export default async function AnalitikTimPage({ searchParams }: {
  searchParams: Promise<{ rentang?: string; jabatan?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!canViewTasks(session.role) || !canViewAnalytics(session.role)) redirect('/tasks')

  const params = await searchParams
  const rentang = bacaRentang(params.rentang)
  const { tugas, pemegang } = await getTugasTim(session.role)

  const jabatanAda = [...new Set(pemegang.filter(p => tugas.some(t => t.userId === p.id)).map(p => p.role))]
    .sort((a, b) => ROLE_LABELS[a].localeCompare(ROLE_LABELS[b]))
  const jabatan = jabatanAda.includes(params.jabatan as UserRole) ? (params.jabatan as UserRole) : null
  const idJabatan = new Set(pemegang.filter(p => !jabatan || p.role === jabatan).map(p => p.id))
  const hariIni = tanggalWIB(new Date())

  return (
    <div className="flex min-h-full flex-col">
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title="Analitik Tim"
        showBack
        ownH1
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: 'Analitik Tim' }]}
      />
      <div className="mx-auto w-full max-w-7xl p-4 md:p-8">
        <NavTugas aktif="analitik" role={session.role} className="mb-5" />
        <AnalitikTimView
          data={hitungAnalitik(tugas.filter(t => idJabatan.has(t.userId)), hariIni, rentang)}
          pemegang={pemegang}
          rentang={rentang}
          jabatan={jabatan}
          jabatanAda={jabatanAda}
          hariIni={hariIni}
          viewerId={session.userId}
        />
      </div>
    </div>
  )
}

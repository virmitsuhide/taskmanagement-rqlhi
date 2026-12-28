import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { canViewDivisiBoard, getBoardDivisions, canAssignAnyTask, canViewTasks, ROLE_LABELS } from '@/lib/auth/permissions'
import { getBoardTasks, type BoardScope } from '@/lib/data/board'
import { getPetaDependensi, ringkasDependensi } from '@/lib/data/dependensi'
import { getTugasSprint } from '@/lib/data/sprint'
import { getRingkasKartu } from '@/lib/data/ringkas-kartu'
import { labelPeriode, periodeDari } from '@/lib/tasks/sprint'
import { today } from '@/lib/tasks/gantt'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { NewTaskMenu } from '@/components/tasks/NewTaskMenu'
import { NavTugas } from '@/components/tasks/NavTugas'
import { hrefDengan } from '@/components/dashboard/kit'
import { BarisSaringan, SaringanPilih } from '@/components/ui/saringan'
import { daysUntil } from '@/lib/tasks/tenggat'
import { bacaSaringJenis, cocokJenis, hitungJenis, pilihanJenis } from '@/lib/tasks/jenis'
import { KanbanBoard } from './KanbanBoard'
import type { UserRole } from '@/types'

interface PageProps {
  searchParams: Promise<{ scope?: string; divisi?: string; sprint?: string; jenis?: string }>
}

export default async function TaskBoardPage({ searchParams }: PageProps) {
  const session = await getSession()
  if (!session) redirect('/login')
  // Amanah BPA & BPI tidak melewati modul tugas; tanpa baris ini alamatnya
  // tetap terbuka walau menunya sudah disembunyikan.
  if (!canViewTasks(session.role)) redirect('/rapat')

  const params = await searchParams
  const canDivisi = canViewDivisiBoard(session.role)
  const scope: BoardScope = params.scope === 'divisi' && canDivisi ? 'divisi' : 'personal'

  const divisions = getBoardDivisions(session.role)
  const divisiFilter = (params.divisi && divisions.includes(params.divisi as UserRole))
    ? (params.divisi as UserRole)
    : null

  const hanyaSprint = params.sprint === '1'
  const jenis = bacaSaringJenis(params.jenis)
  const periodeSprint = periodeDari(today())
  const [semuaKolom, tugasSprint] = await Promise.all([
    getBoardTasks({ session, scope, divisi: divisiFilter }),
    getTugasSprint(periodeSprint),
  ])
  // Saringan sprint hanya menyempitkan kartu yang sudah boleh dilihat — tidak
  // pernah menambah kartu dari luar cakupan papan ini.
  const kolomSprint = hanyaSprint
    ? semuaKolom.map(c => ({ ...c, tasks: c.tasks.filter(t => tugasSprint.has(t.id)) }))
    : semuaKolom
  const jumlahJenis = hitungJenis(kolomSprint.flatMap(c => c.tasks))
  const columns = jenis
    ? kolomSprint.map(c => ({ ...c, tasks: c.tasks.filter(t => cocokJenis(t, jenis)) }))
    : kolomSprint
  const idKartu = columns.flatMap(c => c.tasks.map(t => t.id))
  const [petaDependensi, ringkasKartu] = await Promise.all([
    getPetaDependensi(idKartu, session),
    getRingkasKartu(idKartu),
  ])
  const dependensi = ringkasDependensi(petaDependensi)

  const saringan = { scope: scope === 'divisi' ? 'divisi' : undefined, divisi: divisiFilter ?? undefined, jenis: jenis ?? undefined, sprint: hanyaSprint ? '1' : undefined }
  const href = (ganti: Record<string, string | undefined>) => hrefDengan('/tasks/board', saringan, ganti)
  const semuaKartu = columns.flatMap(c => c.tasks)
  const nLewat = semuaKartu.filter(t => t.status !== 'done' && (daysUntil(t.due_date) ?? 0) < 0).length
  const nPeriksa = semuaKartu.filter(t => t.status === 'submitted' && (t.assigned_by === session.userId || session.role === 'kepala_rq')).length
  const ringkasan = [nLewat > 0 && `${nLewat} tugas lewat tenggat`, nPeriksa > 0 && `${nPeriksa} menunggu Anda periksa`].filter(Boolean).join(', ')

  return (
    <div>
      <DashboardHeader displayName={session.displayName} role={session.role} title="Papan Tugas" showBack ownH1 />
      <div className="mx-auto max-w-[1400px] space-y-4 p-4 md:space-y-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-3xl leading-tight">
              {scope === 'personal' ? 'Papan tugas saya' : divisiFilter ? `Papan tugas ${ROLE_LABELS[divisiFilter]}` : 'Papan tugas semua divisi'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{ringkasan || 'Tidak ada yang lewat tenggat atau menunggu Anda periksa'}</p>
          </div>
          {/* Menu yang sama dengan tampilan daftar: Humas & Bendahara tidak boleh
              mendelegasi, tapi tetap berhak membuat tugas untuk diri sendiri. */}
          <NewTaskMenu canDelegate={canAssignAnyTask(session.role)} />
        </div>

        <NavTugas aktif="papan" role={session.role} />

        <BarisSaringan aktif={[scope === 'divisi', divisiFilter, jenis, hanyaSprint].filter(Boolean).length}>
          {canDivisi && (
            <SaringanPilih label="Tugas" options={[
              { label: 'Tugas saya', href: href({ scope: undefined, divisi: undefined }), active: scope === 'personal' },
              { label: 'Semua divisi', href: href({ scope: 'divisi' }), active: scope === 'divisi' },
            ]} />
          )}
          {scope === 'divisi' && divisions.length > 1 && (
            <SaringanPilih label="Jabatan" options={[
              { label: 'Semua', href: href({ divisi: undefined }), active: !divisiFilter },
              ...divisions.map(d => ({ label: ROLE_LABELS[d], href: href({ divisi: d }), active: divisiFilter === d })),
            ]} />
          )}
          <SaringanPilih label="Jenis" options={pilihanJenis(jenis, jumlahJenis, j => href({ jenis: j ?? undefined }))} />
          <SaringanPilih label="Sprint" options={[
            { label: 'Semua', href: href({ sprint: undefined }), active: !hanyaSprint },
            { label: labelPeriode(periodeSprint), href: href({ sprint: '1' }), active: hanyaSprint },
          ]} />
        </BarisSaringan>

        <KanbanBoard columns={columns} currentUserId={session.userId} currentRole={session.role} dependensi={dependensi} ringkas={ringkasKartu} />

        <p className="text-xs text-muted-foreground">
          <span className="max-md:hidden">Seret kartu untuk mengubah statusnya, atau pakai tombol titik tiga. </span>
          <span className="md:hidden">Ubah status lewat tombol titik tiga di kartu. </span>
          Hanya pelaksana, pemberi tugas, dan Kepala RQ yang bisa memindahkan kartu.
        </p>
      </div>
    </div>
  )
}

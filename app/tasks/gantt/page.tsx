import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { ROLE_LABELS, canAssignAnyTask, canViewTasks } from '@/lib/auth/permissions'
import { getGanttRows, getGanttPeople, resolveGanttTarget } from '@/lib/data/gantt'
import { dependensiUntukGantt, getPetaDependensi } from '@/lib/data/dependensi'
import { getTugasSprint } from '@/lib/data/sprint'
import { akhirPeriode, labelPeriode, periodeDari } from '@/lib/tasks/sprint'
import { parseScale, GANTT_SCALES, today, daysBetween } from '@/lib/tasks/gantt'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { hrefDengan } from '@/components/dashboard/kit'
import { BarisSaringan, SaringanPilih } from '@/components/ui/saringan'
import { bacaSaringJenis, cocokJenis, hitungJenis, pilihanJenis } from '@/lib/tasks/jenis'
import { GanttChart, GanttLegend, type WarnaGantt } from '@/components/tasks/GanttChart'
import { NewTaskMenu } from '@/components/tasks/NewTaskMenu'
import { NavTugas } from '@/components/tasks/NavTugas'
import { AlertTriangle } from 'lucide-react'

interface PageProps {
  searchParams: Promise<{ user?: string; scale?: string; done?: string; jenis?: string; warna?: string }>
}

/**
 * Garis waktu tugas — milik sendiri, atau milik orang yang papan kanbannya
 * memang boleh dipantau pemirsa ini.
 *
 * Semua pilihan tampilan (orang, skala, ikut-selesai) tinggal di query string,
 * bukan di state komponen: halaman ini sering dibagikan lewat tautan saat rapat
 * koordinasi, dan tautannya harus membuka tampilan yang sama persis.
 */
export default async function GanttPage({ searchParams }: PageProps) {
  const session = await getSession()
  if (!session) redirect('/login')
  // Amanah BPA & BPI tidak melewati modul tugas; tanpa baris ini alamatnya
  // tetap terbuka walau menunya sudah disembunyikan.
  if (!canViewTasks(session.role)) redirect('/rapat')

  const params = await searchParams
  const scale = parseScale(params.scale)
  const includeDone = params.done === '1'
  const jenis = bacaSaringJenis(params.jenis)
  const warna: WarnaGantt = params.warna === 'status' ? 'status' : 'jenis'

  // Izin ditegakkan di sini, bukan di pengambil baris: `user` datang dari query
  // string dan tidak boleh dipercaya sebelum dicocokkan dengan izin papan.
  const target = await resolveGanttTarget(session, params.user)
  if (!target) redirect('/tasks/gantt')

  const isSelf = target.id === session.userId
  const [semuaBaris, people] = await Promise.all([
    getGanttRows({ userId: target.id, includeDone }),
    getGanttPeople(session),
  ])

  const jumlahJenis = hitungJenis(semuaBaris.map(r => r.task))
  const rows = semuaBaris.filter(r => cocokJenis(r.task, jenis))

  const idBaris = new Set(rows.map(r => r.task.id))
  const periodeSprint = periodeDari(today())
  const [petaDependensi, tugasSprint] = await Promise.all([
    getPetaDependensi([...idBaris], session),
    getTugasSprint(periodeSprint),
  ])
  const sprint = {
    mulai: periodeSprint, akhir: akhirPeriode(periodeSprint), label: labelPeriode(periodeSprint),
    taskIds: rows.map(r => r.task.id).filter(id => tugasSprint.has(id)),
  }
  const dependensi = dependensiUntukGantt(petaDependensi, idBaris, r => ROLE_LABELS[r])
  const bentrok = dependensi.sisi.filter(s => s.bentrok).length

  const now = today()
  const overdue = rows.filter(r => r.task.status !== 'done' && r.task.due_date && r.task.due_date < now)
  const pekanIni = rows.filter(r => {
    if (r.task.status === 'done' || !r.task.due_date) return false
    const d = daysBetween(now, r.task.due_date)
    return d >= 0 && d <= 7
  })
  const totalSubtasks = rows.reduce((n, r) => n + r.subtasks.length, 0)
  const doneSubtasks = rows.reduce((n, r) => n + r.subtasks.filter(s => s.status === 'done').length, 0)
  const tanpaTanggal = rows.reduce(
    (n, r) => n + r.subtasks.filter(s => !s.start_date && !s.due_date).length, 0,
  )

  const saringan = {
    user: isSelf ? undefined : target.id, scale: scale === 'hari' ? undefined : scale, done: includeDone ? '1' : undefined,
    jenis: jenis ?? undefined, warna: warna === 'status' ? 'status' : undefined,
  }
  const href = (ganti: Record<string, string | undefined>) => hrefDengan('/tasks/gantt', saringan, ganti)
  const ringkasan = rows.length === 0 ? 'Tidak ada tugas untuk ditampilkan' : [
    `${rows.length} tugas`,
    overdue.length > 0 && `${overdue.length} lewat tenggat`,
    pekanIni.length > 0 && `${pekanIni.length} jatuh tempo dalam 7 hari`,
    totalSubtasks > 0 && `${doneSubtasks} dari ${totalSubtasks} rincian selesai`,
  ].filter(Boolean).join(', ')

  return (
    <div>
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title="Gantt"
        showBack
        ownH1
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: 'Gantt' }]}
      />

      <div className="mx-auto max-w-[1400px] space-y-4 p-4 md:space-y-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-3xl leading-tight">{isSelf ? 'Gantt saya' : `Gantt ${target.label}`}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {ringkasan}{!isSelf && '. Anda hanya bisa membacanya; yang mengubah adalah pelaksana dan pemberi tugasnya'}
            </p>
          </div>
          {isSelf && <NewTaskMenu canDelegate={canAssignAnyTask(session.role)} />}
        </div>

        <NavTugas aktif="gantt" role={session.role} />

        <BarisSaringan aktif={[!isSelf, scale !== 'hari', jenis, warna === 'status', includeDone].filter(Boolean).length}>
          {/* Yang tampil jabatan, bukan nama orang: amanah berpindah tangan. */}
          {people.length > 0 && (
            <SaringanPilih label="Jabatan" options={[
              { label: 'Saya', href: href({ user: undefined }), active: isSelf },
              ...people.map(p => ({ label: p.label, href: href({ user: p.id }), active: p.id === target.id, count: p.activeTasks })),
            ]} />
          )}
          <SaringanPilih label="Jenis" options={pilihanJenis(jenis, jumlahJenis, j => href({ jenis: j ?? undefined }))} />
          <SaringanPilih label="Skala" options={GANTT_SCALES.map(s => ({ label: s.label, href: href({ scale: s.key === 'hari' ? undefined : s.key }), active: scale === s.key }))} />
          <SaringanPilih label="Warna menurut" options={[
            { label: 'Jenis', href: href({ warna: undefined }), active: warna === 'jenis' },
            { label: 'Status', href: href({ warna: 'status' }), active: warna === 'status' },
          ]} />
          <SaringanPilih label="Tugas selesai" options={[
            { label: 'Disembunyikan', href: href({ done: undefined }), active: !includeDone },
            { label: 'Ditampilkan', href: href({ done: '1' }), active: includeDone },
          ]} />
        </BarisSaringan>

        {bentrok > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-destructive-wash px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              {bentrok} tugas dijadwalkan mulai sebelum tugas yang ditunggunya selesai (panah merah).
              Buka tugasnya untuk menggeser jadwal atau membicarakannya dengan pemegang tugas itu.
            </span>
          </p>
        )}

        <GanttChart
          rows={rows}
          scale={scale}
          warna={warna}
          dependensi={dependensi}
          sprint={sprint}
          emptyLabel={
            jenis && semuaBaris.length > 0
              ? 'Tidak ada tugas dengan jenis ini. Pilih jenis "Semua" untuk melihat yang lain.'
              : isSelf
              ? 'Buat tugas lalu beri tanggal mulai dan tenggat supaya batangnya muncul di sini.'
              : `${target.label} belum punya tugas aktif untuk digambar.`
          }
        />

        <GanttLegend warna={warna} adaBelum={rows.some(r => !r.task.jenis)} hasOverdue={overdue.length > 0} hasDependensi={dependensi.sisi.length > 0} hasBentrok={bentrok > 0} sprintLabel={sprint.label} />
        {tanpaTanggal > 0 && (
          <p className="text-xs text-muted-foreground">
            {tanpaTanggal} rincian belum bertanggal, jadi belum punya batang di sini. Buka tugasnya lalu isi tenggat rincian itu.
          </p>
        )}
      </div>
    </div>
  )
}

import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth/session'
import { ROLE_LABELS, canAssignAnyTask, canViewTasks } from '@/lib/auth/permissions'
import { getGanttRows, getGanttPeople, resolveGanttTarget } from '@/lib/data/gantt'
import { dependensiUntukGantt, getPetaDependensi } from '@/lib/data/dependensi'
import { getTugasSprint } from '@/lib/data/sprint'
import { akhirPeriode, labelPeriode, periodeDari } from '@/lib/tasks/sprint'
import { parseScale, GANTT_SCALES, today, daysBetween } from '@/lib/tasks/gantt'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { SaringanJenis } from '@/components/tasks/JenisTugas'
import { bacaSaringJenis, cocokJenis, hitungJenis, type SaringJenis } from '@/lib/tasks/jenis'
import { GanttChart, GanttLegend, type WarnaGantt } from '@/components/tasks/GanttChart'
import { GanttNavMenu } from '@/components/tasks/GanttNavMenu'
import { NewTaskMenu } from '@/components/tasks/NewTaskMenu'
import { Button } from '@/components/ui/button'
import { LayoutGrid, List, Eye, CalendarClock, AlertTriangle, ListChecks, Target } from 'lucide-react'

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

  function href(next: { scale?: string; done?: string; jenis?: SaringJenis | null; warna?: WarnaGantt }): string {
    const p = new URLSearchParams()
    if (!isSelf) p.set('user', target!.id)
    const s = next.scale ?? scale
    if (s !== 'hari') p.set('scale', s)
    const d = next.done ?? (includeDone ? '1' : '0')
    if (d === '1') p.set('done', '1')
    const j = next.jenis === undefined ? jenis : next.jenis
    if (j) p.set('jenis', j)
    if ((next.warna ?? warna) === 'status') p.set('warna', 'status')
    const qs = p.toString()
    return qs ? `/tasks/gantt?${qs}` : '/tasks/gantt'
  }

  return (
    <div className="flex min-h-full flex-col">
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title="Gantt Chart"
        showBack
        ownH1
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: 'Gantt Chart' }]}
      />

      <div className="flex-1 bg-muted/50 p-4 dark:bg-background md:p-6">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl leading-tight">
                {isSelf ? 'Gantt Chart Saya' : `Gantt Chart · ${target.label}`}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {isSelf
                  ? 'Semua tugas Anda beserta rinciannya, tersusun menurut tanggal.'
                  : 'Tugas yang diemban jabatan ini — hanya bisa dibaca.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/tasks/board"><LayoutGrid className="mr-1 h-4 w-4" />Papan</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/tasks"><List className="mr-1 h-4 w-4" />List</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/tasks/sprint"><Target className="mr-1 h-4 w-4" />Sprint</Link>
              </Button>
              <GanttNavMenu
                people={people}
                selfLabel={ROLE_LABELS[session.role]}
                activeUserId={isSelf ? undefined : target.id}
                scale={scale}
              />
              {isSelf && <NewTaskMenu canDelegate={canAssignAnyTask(session.role)} />}
            </div>
          </div>

          {!isSelf && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-info/30 bg-info-wash px-4 py-2.5 text-sm text-info">
              <Eye className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Anda melihat Gantt Chart <strong>{target.label}</strong> lewat izin papan
                kanban. Tampilan ini hanya baca — rincian tugas hanya bisa diubah oleh
                pelaksana dan pemberi tugasnya.
              </p>
            </div>
          )}

          {/* Ringkasan */}
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={<ListChecks className="h-4 w-4" />} label="Tugas ditampilkan" value={rows.length} />
            <Stat
              icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
              label="Lewat tenggat"
              value={overdue.length}
              tone={overdue.length > 0 ? 'danger' : undefined}
            />
            <Stat icon={<CalendarClock className="h-4 w-4 text-warning" />} label="Jatuh tempo ≤7 hari" value={pekanIni.length} />
            <Stat
              icon={<ListChecks className="h-4 w-4 text-success" />}
              label="Rincian selesai"
              value={totalSubtasks === 0 ? 0 : doneSubtasks}
              suffix={totalSubtasks === 0 ? undefined : `/${totalSubtasks}`}
            />
          </div>

          {/* Kendali tampilan */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-muted p-0.5">
              {GANTT_SCALES.map(s => (
                <Link
                  key={s.key}
                  href={href({ scale: s.key })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    scale === s.key ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {s.label}
                </Link>
              ))}
            </div>
            <Link
              href={href({ done: includeDone ? '0' : '1' })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                includeDone
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {includeDone ? '✓ Termasuk yang selesai' : 'Sertakan yang selesai'}
            </Link>
            <div className="inline-flex items-center rounded-lg bg-muted p-0.5" role="group" aria-label="Warna batang">
              <span className="px-2 text-xs text-muted-foreground">Warna</span>
              {(['jenis', 'status'] as const).map(w => (
                <Link
                  key={w}
                  href={href({ warna: w })}
                  aria-current={warna === w ? 'true' : undefined}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    warna === w ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {w}
                </Link>
              ))}
            </div>
          </div>
          <div className="mb-3"><SaringanJenis aktif={jenis} jumlah={jumlahJenis} href={j => href({ jenis: j })} /></div>

          {bentrok > 0 && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {bentrok} tugas dijadwalkan mulai sebelum tugas yang ditunggunya selesai (panah merah).
                Buka tugasnya untuk menggeser jadwal atau membicarakannya dengan pemegang tugas itu.
              </p>
            </div>
          )}

          <GanttChart
            rows={rows}
            scale={scale}
            warna={warna}
            dependensi={dependensi}
            sprint={sprint}
            emptyLabel={
              jenis && semuaBaris.length > 0
                ? 'Tidak ada tugas dengan jenis ini. Pilih "Semua jenis" untuk melihat yang lain.'
                : isSelf
                ? 'Buat tugas lalu beri tanggal mulai & tenggat — atau rinci tugas yang ada — supaya batangnya muncul di sini.'
                : `${target.label} belum punya tugas aktif untuk digambar.`
            }
          />

          <div className="mt-3 space-y-2">
            <GanttLegend warna={warna} adaBelum={rows.some(r => !r.task.jenis)} hasOverdue={overdue.length > 0} hasDependensi={dependensi.sisi.length > 0} hasBentrok={bentrok > 0} sprintLabel={sprint.label} />
            {tanpaTanggal > 0 && (
              <p className="text-[11px] text-muted-foreground">
                {tanpaTanggal} rincian belum bertanggal, jadi belum punya batang di sini.
                Buka tugasnya lalu isi tenggat rincian tersebut.
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              Geser kanvas ke samping untuk menelusuri tanggal. Ketuk nama tugas untuk membuka detailnya.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Stat({
  icon, label, value, suffix, tone,
}: {
  icon: React.ReactNode
  label: string
  value: number
  suffix?: string
  tone?: 'danger'
}) {
  return (
    <div className={`rounded-lg border bg-card p-3 ${tone === 'danger' ? 'border-destructive/30 bg-destructive/5' : ''}`}>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold leading-none tabular-nums">
        {value}
        {suffix && <span className="text-sm font-normal text-muted-foreground">{suffix}</span>}
      </p>
    </div>
  )
}

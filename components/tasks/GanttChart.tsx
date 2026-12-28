import Link from 'next/link'
import { GulirHariIni } from '@/components/tasks/GulirHariIni'
import {
  buildTimeline, barMetrics, subtaskRange, rangeLabel, today,
  SUBTASK_STATUS_LABELS,
  type GanttScale, type DayRange,
} from '@/lib/tasks/gantt'
import { INFO_JENIS, JENIS_TUGAS, LABEL_BELUM, WARNA_BELUM, labelJenis, warnaJenis } from '@/lib/tasks/jenis'
import { LABEL_STATUS_TUGAS } from '@/lib/rapat/papan'
import { TASK_PRIORITY_LABELS } from '@/lib/auth/permissions'
import type { GanttRow } from '@/lib/data/gantt'
import type { DependensiGantt } from '@/lib/data/dependensi'
import type { JenisTugas, TaskStatus, SubtaskStatus } from '@/types'

/**
 * Batang waktu tugas & rinciannya.
 *
 * Komponen server murni — tidak ada state, tidak ada hook. Skala ("Harian",
 * "Mingguan", "Bulanan") dan pilihan orang datang dari query string, bukan dari
 * useState, supaya tampilan yang sedang dilihat seseorang bisa ditautkan dan
 * dibagikan apa adanya.
 *
 * TENTANG PENJAJARAN KOLOM KIRI DAN KANVAS
 *
 * Kolom nama dan kanvas batang adalah dua kolom terpisah yang digulung
 * bersama, jadi tinggi barisnya harus sama persis — kalau tidak, nama di kiri
 * lambat laun melenceng dari batang di kanan. Karena itu tinggi setiap baris
 * ditulis eksplisit dalam piksel (ROW_H / SUB_H), bukan dibiarkan mengikuti isi.
 */

/** Lebar kolom nama lewat variabel CSS: di HP menyempit supaya kanvasnya kebagian layar. */
const LEBAR_NAMA = '[--nama:136px] sm:[--nama:264px]'
const ROW_H = 44
const SUB_H = 30

/** Warna batang tugas per kolom kanban — sengaja sama dengan papan. */
const TASK_TONE: Record<TaskStatus, { bar: string; track: string }> = {
  todo:        { bar: 'var(--muted-foreground)', track: 'var(--muted)' },
  in_progress: { bar: 'var(--info)',             track: 'var(--info-wash)' },
  problem:     { bar: 'var(--destructive)',      track: 'var(--destructive-wash)' },
  submitted:   { bar: 'var(--warning)',          track: 'var(--warning-wash)' },
  done:        { bar: 'var(--success)',          track: 'var(--success-wash)' },
  returned:    { bar: 'var(--destructive)',      track: 'var(--destructive-wash)' },
}

const SUB_TONE: Record<SubtaskStatus, { bar: string; track: string }> = {
  todo:        { bar: 'var(--muted-foreground)', track: 'var(--muted)' },
  in_progress: { bar: 'var(--info)',             track: 'var(--info-wash)' },
  done:        { bar: 'var(--success)',          track: 'var(--success-wash)' },
}

/** Batang menurut jenis pekerjaan: isian penuh warna, sisanya versi pudarnya. */
function toneJenis(jenis: JenisTugas | null | undefined): { bar: string; track: string } {
  const bar = warnaJenis(jenis)
  return { bar, track: `color-mix(in srgb, ${bar} 22%, var(--card))` }
}

export type WarnaGantt = 'jenis' | 'status'

/** Satu baris terpasang: nama di kiri, batang di kanan, tinggi terkunci. */
interface Line {
  key: string
  height: number
  /** 'hantu' = tugas jabatan lain yang ditunggu; 'grup' = judul kelompok baris, tanpa batang. */
  kind: 'task' | 'subtask' | 'hantu' | 'grup'
  label: React.ReactNode
  range: DayRange | null
  tone: { bar: string; track: string }
  /** Bagian batang yang terisi (0–100). Kosong = batang penuh. */
  fillPercent?: number
  dashed?: boolean
  overdue: boolean
  tooltip: string
}

interface Props {
  rows: GanttRow[]
  scale: GanttScale
  /** Tampilkan rincian sebagai baris anak di bawah tugasnya. */
  showSubtasks?: boolean
  /** Sembunyikan tautan ke halaman tugas (dipakai di halaman tugas itu sendiri). */
  linkTasks?: boolean
  emptyLabel?: string
  /** Arti warna batang: jenis pekerjaan (bawaan) atau status. */
  warna?: WarnaGantt
  /** Relasi "menunggu" — digambar sebagai panah antarbatang. */
  dependensi?: DependensiGantt
  /** Sprint bulan berjalan: pita di kanvas + tanda pada tugas yang disanggupi. */
  sprint?: { mulai: string; akhir: string; label: string; taskIds: string[] }
}

const GRUP_H = 24

export function GanttChart({
  rows,
  scale,
  showSubtasks = true,
  linkTasks = true,
  emptyLabel = 'Belum ada tugas untuk digambar di sini.',
  warna = 'jenis',
  dependensi,
  sprint,
}: Props) {
  const perJenis = warna === 'jenis'
  const now = today()
  const disanggupi = new Set(sprint?.taskIds ?? [])

  const lines: Line[] = []

  // Tugas jabatan lain yang ditunggu ditaruh DI ATAS: dibaca dari atas ke
  // bawah, panahnya lalu mengalir turun dari yang ditunggu ke yang menunggu —
  // arah yang sama dengan urutan kerjanya.
  const hantu = dependensi?.hantu ?? []
  if (hantu.length > 0 && rows.length > 0) {
    lines.push(grupLine('grup-hantu', 'Ditunggu dari tugas lain'))
    for (const h of hantu) {
      lines.push({
        key: `hantu-${h.id}`,
        height: SUB_H + 4,
        kind: 'hantu',
        label: (
          <div className="min-w-0">
            {linkTasks && h.bisaDibuka ? (
              <Link href={`/tasks/${h.id}`} className="block truncate text-xs font-medium hover:underline" title={h.title}>{h.title}</Link>
            ) : (
              <span className="block truncate text-xs font-medium" title={h.title}>{h.title}</span>
            )}
            <p className="truncate text-[11px] leading-tight text-muted-foreground">{h.jabatan}</p>
          </div>
        ),
        range: h.range,
        // Jenis tugas orang lain tidak dibawa ke sini, jadi netral — bukan warna status.
        tone: perJenis ? toneJenis(null) : TASK_TONE[h.status],
        dashed: true,
        overdue: h.status !== 'done' && h.range.end < now,
        tooltip: `Ditunggu: ${h.title}\n${h.jabatan}\n${rangeLabel(h.range)}`,
      })
    }
    lines.push(grupLine('grup-tugas', 'Tugas'))
  }

  for (const row of rows) {
    const { task, range, progress } = row
    const penunggu = dependensi?.ditunggu[task.id] ?? []
    lines.push({
      key: task.id,
      height: ROW_H,
      kind: 'task',
      label: (
        <div className="min-w-0">
          {linkTasks ? (
            <Link
              href={`/tasks/${task.id}`}
              className="block text-[13px] font-semibold leading-tight hover:underline max-sm:line-clamp-2 sm:truncate"
              title={task.title}
            >
              {task.title}
            </Link>
          ) : (
            <span className="block text-[13px] font-semibold leading-tight max-sm:line-clamp-2 sm:truncate" title={task.title}>{task.title}</span>
          )}
          {/* Di HP dua baris itu dipakai judulnya; keterangan ini ada di halaman tugas. */}
          <p className="truncate text-xs text-muted-foreground max-sm:hidden">
            {perJenis ? LABEL_STATUS_TUGAS[task.status] : labelJenis(task.jenis)}
            {!progress.fromStatus && ` · ${progress.done}/${progress.total} rincian`}
            {sprint && disanggupi.has(task.id) && (
              task.status !== 'done' && task.due_date && task.due_date > sprint.akhir
                ? <span className="font-medium text-destructive" title={`Disanggupi di sprint ${sprint.label}, tapi tenggatnya lewat akhir bulan`}> · Melewati sprint</span>
                : <span className="font-medium text-primary" title={`Disanggupi di sprint ${sprint.label}`}> · Sprint</span>
            )}
            {penunggu.length > 0 && (
              <span className="font-medium text-warning" title={`Ditunggu oleh:\n${penunggu.join('\n')}`}> · Ditunggu {penunggu.length}</span>
            )}
          </p>
        </div>
      ),
      range,
      tone: perJenis ? toneJenis(task.jenis) : TASK_TONE[task.status],
      fillPercent: progress.percent,
      dashed: range.inferred,
      overdue: task.status !== 'done' && !!task.due_date && task.due_date < now,
      tooltip: `${task.title}\n${labelJenis(task.jenis)} · ${LABEL_STATUS_TUGAS[task.status]} · ${TASK_PRIORITY_LABELS[task.priority]}\n${rangeLabel(range)}\nKemajuan ${progress.percent}%`,
    })

    if (!showSubtasks) continue
    for (const sub of row.subtasks) {
      const subRange = subtaskRange(sub)
      if (!subRange) continue // rincian tanpa tanggal tidak punya tempat di sumbu waktu
      lines.push({
        key: sub.id,
        height: SUB_H,
        kind: 'subtask',
        label: (
          <div className="flex min-w-0 items-center gap-1.5 sm:pl-3">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: SUB_TONE[sub.status].bar }}
              aria-hidden
            />
            <span
              className="truncate text-xs text-muted-foreground"
              title={sub.title}
            >
              {sub.title}
            </span>
          </div>
        ),
        range: subRange,
        // Mode jenis: rincian mewarisi warna induknya, terisi penuh bila selesai.
        tone: perJenis ? toneJenis(task.jenis) : SUB_TONE[sub.status],
        fillPercent: perJenis ? (sub.status === 'done' ? 100 : 0) : undefined,
        overdue: sub.status !== 'done' && !!sub.due_date && sub.due_date < now,
        tooltip: `${sub.title}\n${rangeLabel(subRange)}\n${SUBTASK_STATUS_LABELS[sub.status]}`,
      })
    }
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card px-4 py-12 text-center">
        <p className="text-sm font-medium">Belum ada yang bisa digambar</p>
        <p className="mt-1 text-[13px] text-muted-foreground">{emptyLabel}</p>
      </div>
    )
  }

  const timeline = buildTimeline(lines.flatMap(l => (l.range ? [l.range] : [])), scale)

  // Posisi tiap batang, untuk pangkal & ujung panah dependensi.
  const posisi = new Map<string, { y: number; kiri: number; kanan: number }>()
  let tinggiTotal = 0
  for (const l of lines) {
    if (l.range && (l.kind === 'task' || l.kind === 'hantu')) {
      const m = barMetrics(l.range, timeline)
      posisi.set(l.key.replace(/^hantu-/, ''), { y: tinggiTotal + l.height / 2, kiri: m.leftPx, kanan: m.leftPx + m.widthPx })
    }
    tinggiTotal += l.height
  }
  // Pita sprint — hanya bagian bulan yang jatuh di sumbu waktu ini.
  const pitaSprint = sprint && sprint.mulai <= timeline.end && sprint.akhir >= timeline.start
    ? barMetrics({
        start: sprint.mulai > timeline.start ? sprint.mulai : timeline.start,
        end: sprint.akhir < timeline.end ? sprint.akhir : timeline.end,
        inferred: false,
      }, timeline)
    : null
  const panah = (dependensi?.sisi ?? []).flatMap(s => {
    const a = posisi.get(s.dari)
    const b = posisi.get(s.ke)
    return a && b ? [{ ...s, a, b }] : []
  })

  return (
    <GulirHariIni hariIniPx={timeline.todayPx} className={`overflow-x-auto rounded-2xl border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${LEBAR_NAMA}`}>
      <div style={{ minWidth: `calc(var(--nama) + ${timeline.widthPx}px)` }}>
        {/* ── Sumbu waktu ─────────────────────────────────────────── */}
        <div className="flex border-b">
          <div
            className="sticky left-0 z-20 shrink-0 flex items-end border-r bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground"
            style={{ width: 'var(--nama)' }}
          >
            Tugas
          </div>
          <div className="flex flex-1" style={{ minWidth: timeline.widthPx }}>
            {timeline.ticks.map(t => (
              <div
                key={t.key}
                className={`shrink-0 border-r border-border/50 px-0.5 py-1 text-center last:border-r-0 ${
                  t.isToday ? 'bg-primary-wash font-semibold text-primary' : 'text-muted-foreground'
                }`}
                style={{ width: t.widthPx }}
              >
                {t.sub && (
                  <div className="text-[10px] leading-tight">{t.sub}</div>
                )}
                <div className="truncate text-[11px] leading-tight tabular-nums">{t.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Baris ───────────────────────────────────────────────── */}
        <div className="flex">
          {/* Kolom nama — melekat di kiri saat kanvas digulung mendatar */}
          <div className="sticky left-0 z-20 shrink-0 border-r bg-card" style={{ width: 'var(--nama)' }}>
            {lines.map(l => (
              <div
                key={l.key}
                className={`flex items-center border-b px-3 last:border-b-0 ${
                  l.kind === 'grup' ? 'bg-muted' : ''
                }`}
                style={{ height: l.height }}
              >
                {l.label}
              </div>
            ))}
          </div>

          {/* Kanvas batang */}
          <div className="relative flex-1" style={{ minWidth: timeline.widthPx }}>
            {/* Garis bantu kolom — satu lapisan untuk semua baris, bukan
                digambar ulang di tiap baris. */}
            <div className="pointer-events-none absolute inset-0 flex" aria-hidden>
              {timeline.ticks.map(t => (
                <div
                  key={t.key}
                  className={`shrink-0 border-r border-border/40 last:border-r-0 ${t.weekend ? 'bg-muted/40' : ''}`}
                  style={{ width: t.widthPx }}
                />
              ))}
            </div>

            {pitaSprint && (
              <div
                className="pointer-events-none absolute inset-y-0 border-x border-dashed"
                style={{ left: pitaSprint.leftPx, width: pitaSprint.widthPx, background: 'color-mix(in srgb, var(--primary) 5%, transparent)', borderColor: 'color-mix(in srgb, var(--primary) 35%, transparent)' }}
                aria-hidden
              />
            )}

            {/* Penanda hari ini */}
            {timeline.todayPx !== null && (
              <div
                className="pointer-events-none absolute inset-y-0 z-10 w-px bg-primary/70"
                style={{ left: timeline.todayPx }}
                aria-hidden
              />
            )}

            {/* Panah dependensi: dari ujung kanan batang yang ditunggu ke ujung
                kiri batang yang menunggu. Digambar di bawah batang supaya tidak
                menutupi isiannya. Merah = jadwal bentrok. */}
            {panah.length > 0 && (
              <svg
                className="pointer-events-none absolute left-0 top-0"
                width={timeline.widthPx}
                height={tinggiTotal}
                aria-hidden
              >
                {panah.map(p => {
                  const g = 8
                  const x1 = p.a.kanan
                  const x2 = p.b.kiri - 1
                  const turun = p.b.y > p.a.y
                  const d = x2 - x1 >= 2 * g
                    ? `M${x1},${p.a.y} H${x1 + g} V${p.b.y} H${x2}`
                    // Yang menunggu mulai sebelum yang ditunggu berakhir: garis
                    // berbelok mundur di sela dua baris, bentuk yang sama dengan
                    // panah bentrok di Jira & MS Project.
                    : `M${x1},${p.a.y} H${x1 + g} V${p.a.y + (turun ? 14 : -14)} H${x2 - g} V${p.b.y} H${x2}`
                  const warna = p.bentrok ? 'var(--destructive)' : 'var(--muted-foreground)'
                  return (
                    <g key={`${p.dari}-${p.ke}`} opacity={p.bentrok ? 0.95 : 0.7}>
                      <path d={d} fill="none" stroke={warna} strokeWidth={p.bentrok ? 1.75 : 1.25} strokeDasharray={p.bentrok ? undefined : '3 2'} />
                      <path d={`M${x2},${p.b.y} l-5,-3.5 v7 z`} fill={warna} />
                    </g>
                  )
                })}
              </svg>
            )}

            {lines.map(l => {
              if (!l.range) {
                return <div key={l.key} className="relative border-b bg-muted" style={{ height: l.height }} />
              }
              const m = barMetrics(l.range, timeline)
              return (
                <div
                  key={l.key}
                  className={`relative border-b last:border-b-0 `}
                  style={{ height: l.height }}
                >
                  <div
                    className="absolute top-1/2 -translate-y-1/2 overflow-hidden rounded-md"
                    style={{
                      left: m.leftPx,
                      width: m.widthPx,
                      height: l.kind === 'task' ? 18 : l.kind === 'hantu' ? 14 : 12,
                      background: l.tone.track,
                      border: `1px ${l.dashed ? 'dashed' : 'solid'} ${l.tone.bar}`,
                      // Batang yang lewat tenggat diberi cincin merah tipis —
                      // warna isian sudah dipakai untuk jenis/status, jadi keterlambatan
                      // butuh sumbu visual sendiri agar keduanya bisa dibaca sekaligus.
                      boxShadow: l.overdue ? '0 0 0 2px var(--destructive)' : undefined,
                    }}
                    title={l.tooltip}
                  >
                    {l.fillPercent !== undefined && l.fillPercent > 0 && (
                      <div
                        className="h-full"
                        style={{ width: `${l.fillPercent}%`, background: l.tone.bar }}
                      />
                    )}
                    {l.fillPercent === undefined && (
                      <div className="h-full" style={{ background: l.tone.bar, opacity: 0.85 }} />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </GulirHariIni>
  )
}

function grupLine(key: string, judul: string): Line {
  return {
    key,
    height: GRUP_H,
    kind: 'grup',
    label: <span className="truncate text-xs font-medium text-muted-foreground">{judul}</span>,
    range: null,
    tone: TASK_TONE.todo,
    overdue: false,
    tooltip: '',
  }
}

/** Keterangan di bawah setiap Gantt: warna selalu terlihat, arti garisnya dibuka bila perlu. */
export function GanttLegend({ warna = 'jenis', adaBelum, hasOverdue, hasDependensi, hasBentrok, sprintLabel }: { warna?: WarnaGantt; adaBelum?: boolean; hasOverdue?: boolean; hasDependensi?: boolean; hasBentrok?: boolean; sprintLabel?: string }) {
  return (
    <div className="space-y-2 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {warna === 'jenis' ? (
          <>
            {JENIS_TUGAS.map(j => <Swatch key={j} color={INFO_JENIS[j].warna} label={INFO_JENIS[j].label} />)}
            {adaBelum && <Swatch color={WARNA_BELUM} label={`Jenis ${LABEL_BELUM.toLowerCase()}`} />}
          </>
        ) : (
          <>
            <Swatch color="var(--muted-foreground)" label="Belum mulai" />
            <Swatch color="var(--info)" label="Dikerjakan" />
            <Swatch color="var(--warning)" label="Diserahkan" />
            <Swatch color="var(--destructive)" label="Terhambat / dikembalikan" />
            <Swatch color="var(--success)" label="Selesai" />
          </>
        )}
        {hasOverdue && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ boxShadow: '0 0 0 2px var(--destructive)' }} aria-hidden />
            Lewat tenggat
          </span>
        )}
      </div>
      <details>
        <summary className="inline-block cursor-pointer rounded-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:py-2">Arti garis dan tanda lain</summary>
        <ul className="mt-2 space-y-1.5">
          <li className="flex items-center gap-2">
            <span className="flex h-2.5 w-5 shrink-0 overflow-hidden rounded-sm bg-muted" aria-hidden><span className="w-1/2 bg-muted-foreground" /></span>
            Bagian pekat pada batang adalah kemajuannya
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2.5 w-5 shrink-0 rounded-sm border border-dashed border-muted-foreground" aria-hidden />
            Batang bergaris putus adalah perkiraan karena tanggalnya belum lengkap
          </li>
          <li className="flex items-center gap-2">
            <span className="flex w-5 shrink-0 justify-center" aria-hidden><span className="h-3 w-px bg-primary" /></span>
            Garis tegak menandai hari ini
          </li>
          {sprintLabel && (
            <li className="flex items-center gap-2">
              <span className="h-2.5 w-5 shrink-0 border-x border-dashed border-primary" style={{ background: 'color-mix(in srgb, var(--primary) 8%, transparent)' }} aria-hidden />
              Bidang bertint adalah sprint {sprintLabel}
            </li>
          )}
          {hasDependensi && (
            <li className="flex items-center gap-2">
              <svg className="shrink-0" width="20" height="8" aria-hidden><path d="M0,4 H15" stroke="var(--muted-foreground)" strokeDasharray="3 2" /><path d="M20,4 l-5,-3.5 v7 z" fill="var(--muted-foreground)" /></svg>
              Panah menuju tugas yang menunggu
            </li>
          )}
          {hasBentrok && (
            <li className="flex items-center gap-2">
              <svg className="shrink-0" width="20" height="8" aria-hidden><path d="M0,4 H15" stroke="var(--destructive)" strokeWidth="1.75" /><path d="M20,4 l-5,-3.5 v7 z" fill="var(--destructive)" /></svg>
              Panah merah berarti jadwalnya bentrok
            </li>
          )}
        </ul>
      </details>
    </div>
  )
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-4 rounded-sm" style={{ background: color }} aria-hidden />
      {label}
    </span>
  )
}

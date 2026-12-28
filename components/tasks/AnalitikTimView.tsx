import Link from 'next/link'
import { AlertCircle, BarChart3, CheckCircle2, Hourglass, Layers, ListTodo, Users } from 'lucide-react'
import { DashTop, KpiCard, Panel, Slicer, hrefDengan } from '@/components/dashboard/kit'
import { TitikJenis } from '@/components/tasks/JenisTugas'
import { ROLE_LABELS } from '@/lib/auth/permissions'
import { JENIS_TUGAS, labelJenis, warnaJenis } from '@/lib/tasks/jenis'
import { LABEL_RENTANG, awalRentang, type AnalitikTim, type Keadaan, type Rentang } from '@/lib/tasks/analitik'
import type { PemegangTugas } from '@/lib/data/analitik-tim'
import type { UserRole } from '@/types'

const KEADAAN: { kunci: Keadaan; label: string; warna: string }[] = [
  { kunci: 'lewat', label: 'Lewat tenggat', warna: 'var(--destructive)' },
  { kunci: 'jalan', label: 'Dikerjakan', warna: 'var(--info)' },
  { kunci: 'belum', label: 'Belum mulai', warna: 'var(--muted-foreground)' },
  { kunci: 'periksa', label: 'Menunggu diperiksa', warna: 'var(--warning)' },
]
const MAKS_TERLAMBAT = 8
/** Di bawah ini persentase terlalu mudah berayun untuk disimpulkan. */
const SAMPEL_KECIL = 10

const angka = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
const bulanPendek = (b: string) => new Date(`${b}-15T00:00:00Z`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' })
const tgl = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function AnalitikTimView({ data: d, pemegang, rentang, jabatan, jabatanAda, hariIni, viewerId }: {
  data: AnalitikTim
  pemegang: PemegangTugas[]
  rentang: Rentang
  jabatan: UserRole | null
  jabatanAda: UserRole[]
  hariIni: string
  viewerId: string
}) {
  const params = { rentang: rentang === '3bulan' ? undefined : rentang, jabatan: jabatan ?? undefined }
  const href = (ganti: Record<string, string | undefined>) => hrefDengan('/tasks/analitik', params, ganti)
  const label = new Map(pemegang.map(p => [p.id, p.label]))
  const gantt = (id: string) => (id === viewerId ? '/tasks/gantt' : `/tasks/gantt?user=${id}`)
  const awal = awalRentang(rentang, hariIni)
  const periode = awal ? `${tgl(awal)} – ${tgl(hariIni)}` : 'sejak awal'
  const maksBeban = Math.max(1, ...d.beban.map(b => b.total))
  const maksTren = Math.max(1, ...d.tren.flatMap(t => [t.masuk, t.selesai]))
  const maksJenis = Math.max(1, ...Object.values(d.jenis))

  return (
    <div className="space-y-5">
      <DashTop
        eyebrow="Tugas · analitik tim"
        title="Analitik Tim"
        context={<>Tugas selesai: {periode}. Tugas berjalan: keadaan hari ini. {jabatan ? ROLE_LABELS[jabatan] : 'Semua jabatan'}, tidak termasuk tugas rutin.</>}
        filters={
          <Slicer label="Periode tugas selesai" options={(Object.keys(LABEL_RENTANG) as Rentang[]).map(r => ({
            label: LABEL_RENTANG[r], active: rentang === r, href: href({ rentang: r === '3bulan' ? undefined : r }),
          }))} />
        }
      />
      {jabatanAda.length > 1 && (
        <Slicer label="Jabatan" options={[
          { label: 'Semua', active: !jabatan, href: href({ jabatan: undefined }) },
          ...jabatanAda.map(r => ({ label: ROLE_LABELS[r], active: jabatan === r, href: href({ jabatan: r }) })),
        ]} />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Selesai tepat waktu" icon={<CheckCircle2 className="h-4 w-4" />}
          value={d.bertenggat ? `${Math.round((d.tepat / d.bertenggat) * 100)}%` : '–'}
          ratio={d.bertenggat ? d.tepat / d.bertenggat : undefined}
          sub={d.bertenggat
            ? `${d.tepat} dari ${d.bertenggat} tugas selesai yang punya tenggat${d.bertenggat < SAMPEL_KECIL ? '. Jumlahnya masih sedikit, jangan disimpulkan dulu' : ''}`
            : 'Belum ada tugas bertenggat yang selesai di periode ini'}
        />
        <KpiCard
          label="Lama pengerjaan" icon={<Hourglass className="h-4 w-4" />}
          value={d.lamaKerja === null ? '–' : angka(d.lamaKerja)} unit={d.lamaKerja === null ? undefined : 'hari'}
          sub={d.lamaKerja === null
            ? 'Belum ada tugas yang selesai di periode ini'
            : `Nilai tengah dari ${d.selesai} tugas, sejak dibuat sampai diserahkan${d.lamaPeriksa === null ? '' : `. Pemeriksaan: ${angka(d.lamaPeriksa)} hari`}`}
        />
        <KpiCard
          label="Belum selesai" icon={<ListTodo className="h-4 w-4" />} value={d.totalTerbuka} unit="tugas"
          sub={`${d.terbuka.periksa} menunggu diperiksa${d.tanpaTenggat ? ` · ${d.tanpaTenggat} tanpa tenggat` : ''}`}
        />
        <KpiCard
          label="Lewat tenggat" icon={<AlertCircle className="h-4 w-4" />} value={d.terbuka.lewat} unit="tugas"
          tone={d.terbuka.lewat > 0 ? 'destructive' : undefined}
          sub={d.totalTerbuka ? `${Math.round((d.terbuka.lewat / d.totalTerbuka) * 100)}% dari tugas yang belum selesai` : 'Tidak ada tugas berjalan'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7" title="Beban per jabatan" icon={<Users />} sub="Tugas yang belum selesai hari ini. Batang lebih panjang berarti lebih banyak tugas.">
          {d.beban.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada tugas di pilihan ini.</p> : (
            <>
              <ul className="space-y-3">
                {d.beban.map(b => (
                  <li key={b.userId}>
                    <Link href={gantt(b.userId)} className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                        <span className="font-semibold group-hover:underline">{label.get(b.userId)}</span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {b.total} tugas
                          {b.terbuka.lewat > 0 && <> · <span className="font-semibold text-destructive">{b.terbuka.lewat} lewat</span></>}
                          {' '}· {b.selesai} selesai
                        </span>
                      </span>
                      <span className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" role="img"
                        aria-label={KEADAAN.map(k => `${k.label} ${b.terbuka[k.kunci]}`).join(', ')}>
                        {KEADAAN.filter(k => b.terbuka[k.kunci] > 0).map(k => (
                          <span key={k.kunci} className="h-full" title={`${k.label}: ${b.terbuka[k.kunci]}`}
                            style={{ width: `${(b.terbuka[k.kunci] / maksBeban) * 100}%`, background: k.warna }} />
                        ))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                {KEADAAN.map(k => (
                  <li key={k.kunci} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: k.warna }} aria-hidden />
                    {k.label} <span className="font-semibold tabular-nums text-foreground">{d.terbuka[k.kunci]}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel className="lg:col-span-5" title="Paling lama terlambat" icon={<AlertCircle />} sub="Tagih, geser tenggatnya, atau tandai selesai bila memang sudah beres.">
          {d.terlambat.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada tugas yang lewat tenggat.</p> : (
            <>
              <ul className="divide-y">
                {d.terlambat.slice(0, MAKS_TERLAMBAT).map(({ tugas: t, hari }) => (
                  <li key={t.id}>
                    <Link href={gantt(t.userId)} className="group flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold group-hover:underline" title={t.title}>{t.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{label.get(t.userId)} · tenggat {tgl(t.tenggat!)}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-destructive-wash px-2 py-0.5 text-xs font-semibold tabular-nums text-destructive">{angka(hari)} hari</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {d.terlambat.length > MAKS_TERLAMBAT && (
                <p className="mt-2 text-xs text-muted-foreground">dan {d.terlambat.length - MAKS_TERLAMBAT} tugas lain. Pilih jabatan untuk mempersempit.</p>
              )}
            </>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7" title="Tugas masuk dan selesai" icon={<BarChart3 />} sub="Enam bulan terakhir. Kalau yang masuk terus lebih banyak, pekerjaan sedang menumpuk.">
          <div className="grid grid-cols-6 gap-2">
            {d.tren.map(t => (
              <div key={t.bulan} className="min-w-0 text-center">
                <div className="flex h-36 items-end justify-center gap-1 border-b">
                  {([['Masuk', t.masuk, 'var(--seri-1)'], ['Selesai', t.selesai, 'var(--seri-2)']] as const).map(([nama, n, warna]) => (
                    <div key={nama} className="flex h-full w-full max-w-6 flex-col justify-end" title={`${bulanPendek(t.bulan)} · ${nama}: ${n}`}>
                      <span className="text-[11px] font-semibold leading-4 tabular-nums">{n}</span>
                      <div className="rounded-t" style={{ height: `${(n / maksTren) * 82}%`, background: warna }} />
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{bulanPendek(t.bulan)}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: 'var(--seri-1)' }} aria-hidden />Kiri: masuk</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: 'var(--seri-2)' }} aria-hidden />Kanan: selesai</span>
          </p>
        </Panel>

        <Panel className="lg:col-span-5" title="Jenis pekerjaan" icon={<Layers />} sub="Tugas yang belum selesai, ditambah yang selesai di periode ini.">
          <ul className="space-y-3">
            {[...JENIS_TUGAS, null].map(j => {
              const n = d.jenis[j ?? 'belum']
              if (!j && n === 0) return null
              return (
                <li key={j ?? 'belum'}>
                  <div className="flex items-center gap-2 text-[13px]">
                    <TitikJenis jenis={j} /><span className="flex-1 font-medium">{labelJenis(j)}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${(n / maksJenis) * 100}%`, background: warnaJenis(j) }} />
                  </div>
                </li>
              )
            })}
          </ul>
          {d.jenis.belum > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Tugas lama belum punya jenis. Pilih jenisnya di halaman tugas supaya perbandingan ini berarti.
            </p>
          )}
        </Panel>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Tepat waktu dihitung dari tanggal tugas diserahkan, bukan tanggal selesai diperiksa, terhadap tenggat yang berlaku sekarang.
        Angka di halaman ini untuk membagi beban dan mencari yang macet, bukan untuk menilai orang: berat tugas tiap jabatan berbeda.
      </p>
    </div>
  )
}

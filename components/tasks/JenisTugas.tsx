import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { INFO_JENIS, JENIS_TUGAS, LABEL_BELUM, labelJenis, warnaJenis, type SaringJenis } from '@/lib/tasks/jenis'
import { cn } from '@/lib/utils'
import type { JenisTugas } from '@/types'

/** Titik warna jenis. Warnanya hanya penanda; namanya selalu tertulis di sebelahnya. */
export function TitikJenis({ jenis, className }: { jenis: JenisTugas | null | undefined; className?: string }) {
  return <span className={cn('h-2 w-2 shrink-0 rounded-full', className)} style={{ background: warnaJenis(jenis) }} aria-hidden />
}

/** Lencana jenis. Tugas lama yang belum dipilih jenisnya tidak diberi lencana. */
export function JenisBadge({ jenis }: { jenis: JenisTugas | null | undefined }) {
  if (!jenis) return null
  return <Badge variant="outline" className="gap-1.5"><TitikJenis jenis={jenis} />{labelJenis(jenis)}</Badge>
}

/** "Jadikan: Task · Assignment · Project" dari satu butir rapat. */
export function JadikanTugas({ meetingId, agendaId, tambah }: { meetingId: string; agendaId: string; tambah?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs print:hidden">
      <span className="text-muted-foreground">{tambah ? 'Tambah' : 'Jadikan'}</span>
      {JENIS_TUGAS.map(j => (
        <Link
          key={j}
          href={`/tasks/baru?meeting_id=${meetingId}&agenda_id=${agendaId}&jenis=${j}`}
          title={INFO_JENIS[j].ket}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 font-medium transition-colors hover:border-primary/50 hover:bg-muted"
        >
          <TitikJenis jenis={j} />{INFO_JENIS[j].label}
        </Link>
      ))}
    </span>
  )
}

/** Saringan jenis berikut jumlahnya. "Belum dipilih" hanya muncul bila memang ada. */
export function SaringanJenis({ aktif, jumlah, href }: {
  aktif: SaringJenis | null
  jumlah: Record<SaringJenis, number>
  href: (s: SaringJenis | null) => string
}) {
  const total = Object.values(jumlah).reduce((a, b) => a + b, 0)
  const pilihan: { kunci: SaringJenis | null; label: string; n: number }[] = [
    { kunci: null, label: 'Semua jenis', n: total },
    ...JENIS_TUGAS.map(j => ({ kunci: j, label: INFO_JENIS[j].label, n: jumlah[j] })),
    ...(jumlah.belum > 0 || aktif === 'belum' ? [{ kunci: 'belum' as const, label: LABEL_BELUM, n: jumlah.belum }] : []),
  ]
  return (
    <nav aria-label="Jenis pekerjaan" className="flex flex-wrap items-center gap-1.5">
      {pilihan.map(p => (
        <Link
          key={p.label}
          href={href(p.kunci)}
          aria-current={aktif === p.kunci ? 'page' : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            aktif === p.kunci ? 'border-foreground bg-muted text-foreground' : 'bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          {p.kunci && <TitikJenis jenis={p.kunci === 'belum' ? null : p.kunci} />}
          {p.label}<span className="tabular-nums opacity-70">{p.n}</span>
        </Link>
      ))}
    </nav>
  )
}

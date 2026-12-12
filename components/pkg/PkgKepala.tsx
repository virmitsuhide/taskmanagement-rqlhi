import Link from 'next/link'
import { DashTop, Slicer } from '@/components/dashboard/kit'
import { LABEL_STATUS, type PkgPeriode } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const TAB = [
  { href: '/pkg', label: 'Ringkasan' },
  { href: '/pkg/peserta', label: 'Peserta' },
  { href: '/pkg/penugasan', label: 'Penugasan' },
  { href: '/pkg/input', label: 'Input Kepala RQ' },
  { href: '/pkg/kalibrasi', label: 'Kalibrasi & Hasil' },
]

/** Kepala halaman bersama: judul "PKG {tahun}", pemilih tahun, dan tab bagian. */
export function PkgKepala({ periode, daftar, aktif, konteks }: {
  periode: PkgPeriode
  daftar: PkgPeriode[]
  /** Path tab yang sedang dibuka. */
  aktif: string
  konteks?: React.ReactNode
}) {
  return (
    <div className="space-y-4">
      <DashTop
        eyebrow="Penilaian Kinerja · Tahunan"
        title={periode.nama}
        context={konteks ?? <>Periode {tanggalPanjang(periode.mulai)} – {tanggalPanjang(periode.selesai)} · status <strong>{LABEL_STATUS[periode.status]}</strong></>}
        filters={daftar.length > 1 ? (
          <Slicer label="Tahun" options={daftar.map(p => ({
            label: String(p.tahun), href: `${aktif}?tahun=${p.tahun}`, active: p.id === periode.id,
          }))} />
        ) : null}
      />
      <nav aria-label="Bagian PKG" className="-mx-1 overflow-x-auto px-1">
        <div className="inline-flex gap-1 border-b">
          {TAB.map(t => (
            <Link
              key={t.href}
              href={`${t.href}?tahun=${periode.tahun}`}
              aria-current={aktif === t.href ? 'page' : undefined}
              className={cn(
                '-mb-px whitespace-nowrap border-b-2 px-3.5 py-2 text-sm font-semibold transition-colors',
                aktif === t.href ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function tanggalPanjang(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
}

/** Pesan bila migrasi belum dijalankan atau bank belum diseed. */
export function PkgBelumSiap({ tabelHilang }: { tabelHilang: boolean }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">
      <p className="rounded-2xl border border-warning/40 bg-warning/5 p-4 text-sm leading-relaxed">
        {tabelHilang ? (
          <>Tabel PKG belum ada. Jalankan <code className="text-xs">drizzle/0129_pkg_PASTE_TO_SUPABASE.sql</code> di SQL Editor Supabase,
            lalu <code className="text-xs">npm run seed:pkg</code> untuk mengisi bank item.</>
        ) : (
          <>Belum ada periode PKG. Jalankan <code className="text-xs">npm run seed:pkg</code> (PKG 2026) atau
            <code className="ml-1 text-xs">npm run seed:pkg -- 2027</code> untuk tahun berikutnya.</>
        )}
      </p>
    </div>
  )
}

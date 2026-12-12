import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'

/** Bingkai ringan portal karyawan (portal ini tidak punya sidebar). */
export function BingkaiKaryawan({ nama, children }: { nama: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Logo variant="mark" size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{nama}</p>
              <p className="text-xs text-muted-foreground">Portal Karyawan</p>
            </div>
          </div>
          <Link href="/karyawan/profil" className="text-sm font-semibold text-primary hover:underline">Profil</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 md:p-8">{children}</main>
    </div>
  )
}

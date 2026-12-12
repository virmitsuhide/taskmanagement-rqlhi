import { redirect } from 'next/navigation'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { RaporSayaBadan } from '@/components/pkg/BadanPkgSaya'
import { getSession } from '@/lib/auth/session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Rapor PKG milik akun pengurus ini (setelah dibagikan). */
export default async function PkgRaporSayaPage() {
  const session = await getSession()
  if (!session) redirect('/login')
  const identitas = await identitasDari('user', session.userId, session.displayName)
  return (
    <div>
      <DashboardHeader displayName={session.displayName} role={session.role} title="PKG · Rapor saya" ownH1 />
      <div className="mx-auto max-w-4xl p-4 md:p-8">
        <RaporSayaBadan identitas={identitas} basePath="/pkg/isi" />
      </div>
    </div>
  )
}

import { redirect } from 'next/navigation'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { FormulirPkgBadan } from '@/components/pkg/BadanPkgSaya'
import { getSession } from '@/lib/auth/session'
import { identitasDari } from '@/lib/data/pkg-saya'

interface PageProps {
  params: Promise<{ pesertaId: string; tipe: string }>
}

/** Formulir penilaian PKG bagi akun pengurus. */
export default async function PkgFormulirPage({ params }: PageProps) {
  const session = await getSession()
  if (!session) redirect('/login')
  const { pesertaId, tipe } = await params
  const identitas = await identitasDari('user', session.userId, session.displayName)
  return (
    <div>
      <DashboardHeader displayName={session.displayName} role={session.role} title="PKG · Formulir" ownH1 />
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <FormulirPkgBadan identitas={identitas} pesertaId={pesertaId} tipe={tipe} basePath="/pkg/isi" />
      </div>
    </div>
  )
}

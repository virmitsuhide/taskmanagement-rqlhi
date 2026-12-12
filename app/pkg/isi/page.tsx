import { redirect } from 'next/navigation'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { DaftarTugasPkg } from '@/components/pkg/BadanPkgSaya'
import { getSession } from '@/lib/auth/session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Tugas penilaian PKG bagi akun pengurus (Kepala RQ, koordinator, pejabat). */
export default async function PkgIsiPage() {
  const session = await getSession()
  if (!session) redirect('/login')
  const identitas = await identitasDari('user', session.userId, session.displayName)
  return (
    <div>
      <DashboardHeader displayName={session.displayName} role={session.role} title="PKG · Tugas saya" ownH1 />
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <DaftarTugasPkg identitas={identitas} basePath="/pkg/isi" />
      </div>
    </div>
  )
}

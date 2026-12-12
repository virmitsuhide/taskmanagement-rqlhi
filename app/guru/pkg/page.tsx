import { redirect } from 'next/navigation'
import { DaftarTugasPkg } from '@/components/pkg/BadanPkgSaya'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Tugas penilaian PKG bagi guru. */
export default async function GuruPkgPage() {
  const session = await getTeacherSession()
  if (!session) redirect('/guru/login')
  const identitas = await identitasDari('teacher', session.teacherId, session.fullName)
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-8">
      <DaftarTugasPkg identitas={identitas} basePath="/guru/pkg" />
    </div>
  )
}

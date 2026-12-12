import { redirect } from 'next/navigation'
import { RaporSayaBadan } from '@/components/pkg/BadanPkgSaya'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Rapor PKG milik guru ini (setelah dibagikan). */
export default async function GuruPkgRaporPage() {
  const session = await getTeacherSession()
  if (!session) redirect('/guru/login')
  const identitas = await identitasDari('teacher', session.teacherId, session.fullName)
  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <RaporSayaBadan identitas={identitas} basePath="/guru/pkg" />
    </div>
  )
}

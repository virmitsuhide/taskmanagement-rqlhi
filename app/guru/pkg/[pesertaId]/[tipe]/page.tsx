import { redirect } from 'next/navigation'
import { FormulirPkgBadan } from '@/components/pkg/BadanPkgSaya'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { identitasDari } from '@/lib/data/pkg-saya'

interface PageProps {
  params: Promise<{ pesertaId: string; tipe: string }>
}

/** Formulir penilaian PKG bagi guru. */
export default async function GuruPkgFormulirPage({ params }: PageProps) {
  const session = await getTeacherSession()
  if (!session) redirect('/guru/login')
  const { pesertaId, tipe } = await params
  const identitas = await identitasDari('teacher', session.teacherId, session.fullName)
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-8">
      <FormulirPkgBadan identitas={identitas} pesertaId={pesertaId} tipe={tipe} basePath="/guru/pkg" />
    </div>
  )
}

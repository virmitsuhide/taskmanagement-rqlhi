import { redirect } from 'next/navigation'
import { BingkaiKaryawan } from '@/components/pkg/BingkaiKaryawan'
import { FormulirPkgBadan } from '@/components/pkg/BadanPkgSaya'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { identitasDari } from '@/lib/data/pkg-saya'

interface PageProps {
  params: Promise<{ pesertaId: string; tipe: string }>
}

/** Formulir penilaian PKG bagi karyawan. */
export default async function KaryawanPkgFormulirPage({ params }: PageProps) {
  const session = await getEmployeeSession()
  if (!session) redirect('/karyawan/login')
  const { pesertaId, tipe } = await params
  const identitas = await identitasDari('employee', session.employeeId, session.fullName)
  return (
    <BingkaiKaryawan nama={session.fullName}>
      <FormulirPkgBadan identitas={identitas} pesertaId={pesertaId} tipe={tipe} basePath="/karyawan/pkg" />
    </BingkaiKaryawan>
  )
}

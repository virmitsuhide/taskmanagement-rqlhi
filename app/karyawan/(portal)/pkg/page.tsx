import { redirect } from 'next/navigation'
import { BingkaiKaryawan } from '@/components/pkg/BingkaiKaryawan'
import { DaftarTugasPkg } from '@/components/pkg/BadanPkgSaya'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Tugas penilaian PKG bagi karyawan. */
export default async function KaryawanPkgPage() {
  const session = await getEmployeeSession()
  if (!session) redirect('/karyawan/login')
  const identitas = await identitasDari('employee', session.employeeId, session.fullName)
  return (
    <BingkaiKaryawan nama={session.fullName}>
      <DaftarTugasPkg identitas={identitas} basePath="/karyawan/pkg" />
    </BingkaiKaryawan>
  )
}

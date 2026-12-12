import { redirect } from 'next/navigation'
import { BingkaiKaryawan } from '@/components/pkg/BingkaiKaryawan'
import { RaporSayaBadan } from '@/components/pkg/BadanPkgSaya'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { identitasDari } from '@/lib/data/pkg-saya'

/** Rapor PKG milik karyawan ini (setelah dibagikan). */
export default async function KaryawanPkgRaporPage() {
  const session = await getEmployeeSession()
  if (!session) redirect('/karyawan/login')
  const identitas = await identitasDari('employee', session.employeeId, session.fullName)
  return (
    <BingkaiKaryawan nama={session.fullName}>
      <RaporSayaBadan identitas={identitas} basePath="/karyawan/pkg" />
    </BingkaiKaryawan>
  )
}

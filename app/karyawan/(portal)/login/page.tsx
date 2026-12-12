import { redirect } from 'next/navigation'

/**
 * Login karyawan sudah disatukan di /login (jenis akun dikenali dari username).
 * Halaman ini tetap ada agar tautan & penanda lama tidak putus; parameter
 * (?next=, ?sesi=habis) ikut dibawa.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') q.set(k, v)
  const s = q.toString()
  redirect(s ? `/login?${s}` : '/login')
}

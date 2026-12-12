/**
 * Halaman tujuan sesudah login (?next= dari proxy.ts), bila aman dipakai.
 *
 * Hanya jalur relatif di aplikasi ini ("/guru/setoran…"), bukan "//situs-lain"
 * atau URL penuh — tanpa saringan ini tautan login bisa dipakai melempar orang
 * ke situs lain sesudah ia memasukkan password. Wilayahnya juga harus cocok
 * dengan jenis akunnya: guru ke /guru, karyawan ke /karyawan, pengurus ke luar keduanya.
 */
export function tujuanLogin(next: FormDataEntryValue | null, jenis: 'guru' | 'pengurus' | 'karyawan'): string | null {
  if (typeof next !== 'string' || !/^\/(?![/\\])/.test(next)) return null
  const di = (awal: string) => next === awal || next.startsWith(`${awal}/`) || next.startsWith(`${awal}?`)
  if (next.startsWith('/guru/login') || next.startsWith('/karyawan/login') || next.startsWith('/login')) return null
  const wilayah = di('/guru') ? 'guru' : di('/karyawan') ? 'karyawan' : 'pengurus'
  return wilayah === jenis ? next : null
}

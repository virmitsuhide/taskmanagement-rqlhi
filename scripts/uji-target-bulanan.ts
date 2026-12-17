/**
 * Uji posisi siswa vs rentang target bulanan tahsin — lib/rq/target-bulanan.ts
 * (nilaiTargetTahsin, teksRentangTahsin). Murni, tanpa basis data.
 * Jalankan: npm run uji:target-bulanan
 */
import { nilaiTargetTahsin, teksRentangTahsin, type PosisiSiswaTahsin, type RentangTargetTahsin, type TahapTangga } from '../lib/rq/target-bulanan'

let gagal = 0
const periksa = (ok: boolean, pesan: string) => {
  console.log(`${ok ? '✓' : '✗'} ${pesan}`)
  if (!ok) gagal++
}

const tahap = (label: string, total_pages: number | null, extra: Partial<TahapTangga> = {}): TahapTangga =>
  ({ label, total_pages, is_quran: false, is_terminal: false, ...extra })

const TANGGA: Record<string, TahapTangga[]> = {
  Syajaroh: [
    tahap('Jilid 1', 36), tahap('Jilid 2', 36), tahap('Jilid 3', 36), tahap('Jilid 4', 36), tahap('Jilid 5', 36),
    tahap("Al-Qur'an", null, { is_quran: true }), tahap('Tajwid', 20),
    tahap('Lulus Tahsin', null, { is_terminal: true }),
  ],
  UMMI: [
    tahap('Jilid 1', 40), tahap('Jilid 2', 40), tahap('Jilid 3', 40), tahap('Jilid 4', 40), tahap('Jilid 5', 40), tahap('Jilid 6', 40),
    tahap("Al-Qur'an T1", null, { is_quran: true }), tahap('Gharib', 30),
    tahap('Lulus Tahsin', null, { is_terminal: true }),
  ],
}
const AMBANG = { bawah: 5, atas: 5 }

const siswa = (tahap: string, halaman: number | null, metode: string | null = 'Syajaroh', terminal = false): PosisiSiswaTahsin =>
  ({ metode, tahap, halaman, terminal })
const target = (awal_tahap: string, awal_halaman: number | null, akhir_tahap: string, akhir_halaman: number | null, metode = 'Syajaroh'): RentangTargetTahsin =>
  ({ metode, awal_tahap, awal_halaman, akhir_tahap, akhir_halaman })
const nilai = (p: PosisiSiswaTahsin, t: RentangTargetTahsin) => nilaiTargetTahsin(p, t, TANGGA, AMBANG)

// Contoh dari laporan: SMP kelas 7, target Des = Jilid 3 hal. 3 – Jilid 3 hal. 7.
const k7 = target('Jilid 3', 3, 'Jilid 3', 7)

console.log('\n## Satu jilid')
periksa(nilai(siswa('Jilid 3', 3), k7)?.kategori === 'sesuai', 'tepat di awal rentang = sesuai')
periksa(nilai(siswa('Jilid 3', 7), k7)?.kategori === 'sesuai', 'tepat di akhir rentang = sesuai')
periksa(nilai(siswa('Jilid 3', 10), k7)?.kategori === 'melampaui', '3 halaman sesudah akhir = melampaui')
periksa(nilai(siswa('Jilid 3', 20), k7)?.kategori === 'sangat_melampaui', 'jauh sesudah akhir = sangat melampaui')
periksa(nilai(siswa('Jilid 3', 2), k7)?.capai === false && nilai(siswa('Jilid 3', 2), k7)?.kategori === 'di_bawah', '1 halaman sebelum awal = di bawah, belum capai')
periksa(nilai(siswa('Jilid 3', 3), k7)?.capai === true && nilai(siswa('Jilid 3', 20), k7)?.capai === true, 'sesuai dan melampaui sama-sama capai')

console.log('\n## Lintas jilid')
periksa(nilai(siswa('Jilid 2', 34), k7)?.kategori === 'di_bawah', 'Jilid 2 hal. 34 → 5 halaman sebelum Jilid 3 hal. 3 = di bawah')
periksa(nilai(siswa('Jilid 2', 10), k7)?.kategori === 'jauh_di_bawah', 'Jilid 2 hal. 10 = jauh di bawah')
periksa(nilai(siswa('Jilid 4', 1), k7)?.capai === true, 'Jilid 4 hal. 1 = capai')
const k8 = target('Jilid 5', 35, 'Jilid 5', 36)
periksa(nilai(siswa('Jilid 5', 10), k8)?.capai === false, 'kelas 8: Jilid 5 hal. 10 belum capai target Jilid 5 hal. 35–36')
const lintas = target('Jilid 4', 34, 'Jilid 5', 2)
periksa(nilai(siswa('Jilid 5', 1), lintas)?.kategori === 'sesuai', 'rentang lintas jilid: Jilid 5 hal. 1 di dalamnya')

console.log('\n## Halaman terakhir jilid')
periksa(nilai(siswa('Jilid 2', 36), k7)?.capai === false, 'Jilid 2 hal. 36 tetap di Jilid 2, belum Jilid 3')
periksa(nilai(siswa('Jilid 2', 36), target('Jilid 2', 30, 'Jilid 2', 36))?.kategori === 'sesuai', 'Jilid 2 hal. 36 = akhir rentang Jilid 2 hal. 30–36')
periksa(nilai(siswa('Jilid 2', 36), target('Jilid 3', 1, 'Jilid 3', 5))?.kategori === 'di_bawah', 'Jilid 2 hal. 36 tepat sebelum Jilid 3 hal. 1 = di bawah')

console.log('\n## Halaman tak diketahui')
periksa(nilai(siswa('Jilid 3', null), k7)?.kategori === 'sesuai', 'satu tahap dengan awal rentang = sesuai')
periksa(nilai(siswa('Jilid 2', null), k7)?.capai === false, 'tahap sebelum awal = belum capai')

console.log('\n## Beda metode')
const ummi = siswa('Jilid 4', 12, 'UMMI')
periksa(nilai(ummi, k7)?.kategori === 'melampaui', 'UMMI Jilid 4 vs target Syajaroh Jilid 3: urutan tahap → melampaui')
periksa(nilai(siswa('Jilid 2', 40, 'UMMI'), k7)?.capai === false, 'UMMI Jilid 2 vs target Jilid 3: belum')
periksa(nilai(siswa('Jilid 3', 1, 'UMMI'), k7)?.kategori === 'sesuai', 'UMMI Jilid 3 hal. 1: halaman tidak dibandingkan lintas metode → sesuai')
periksa(nilai(siswa('Jilid 3', 5, null), k7)?.kategori === 'sesuai', 'metode siswa tak diketahui → urutan tahap')

console.log("\n## Tahap Al-Qur'an")
const quran = target("Al-Qur'an", 100, "Al-Qur'an", 140)
periksa(nilai(siswa("Al-Qur'an", 120), quran)?.kategori === 'sesuai', 'mushaf hal. 120 dalam rentang 100–140')
periksa(nilai(siswa("Al-Qur'an", 97), quran)?.kategori === 'di_bawah', 'mushaf hal. 97 = di bawah')
periksa(nilai(siswa("Al-Qur'an", 143), quran)?.kategori === 'melampaui', 'mushaf hal. 143 = melampaui (ambang 5)')
periksa(nilai(siswa("Al-Qur'an", 150), quran)?.kategori === 'sangat_melampaui', 'mushaf hal. 150 = sangat melampaui')
periksa(nilai(siswa("Al-Qur'an", 3), k7)?.kategori === 'sangat_melampaui', "Al-Qur'an (mushaf hal. 3) vs target Jilid 3 = sangat melampaui, bukan dibaca sebagai hal. 3")
periksa(nilai(siswa('Jilid 5', 36), quran)?.capai === false, "Jilid 5 hal. 36 vs target Al-Qur'an = belum")
periksa(nilai(siswa('Tajwid', 2), quran)?.capai === true, "Tajwid vs target Al-Qur'an = capai")
periksa(nilai(siswa("Al-Qur'an", 300), target('Jilid 5', 30, "Al-Qur'an", null))?.kategori === 'sesuai', "akhir rentang Al-Qur'an tanpa halaman = sampai akhir tahap")

console.log('\n## Lulus')
periksa(nilai(siswa('Lulus Tahsin', null, 'Syajaroh', true), k7)?.capai === true, 'Lulus Tahsin selalu capai')
periksa(nilai(siswa('Lulus Tahsin', null, 'UMMI', true), quran)?.capai === true, 'Lulus Tahsin beda metode tetap capai')

console.log('\n## Tanpa target / tak terbaca')
periksa(nilai(siswa('Jilid 3', 3), { ...k7, awal_tahap: null }) === null, 'rentang tanpa awal → null')
periksa(nilai(siswa('Buku Lain', 3, 'Lain'), k7) === null, 'tahap tak dikenal di tangga mana pun → null')

console.log('\n## Teks rentang')
periksa(teksRentangTahsin(k7) === 'Jilid 3 hal. 3–7', `satu jilid: ${teksRentangTahsin(k7)}`)
periksa(teksRentangTahsin(lintas) === 'Jilid 4 hal. 34 – Jilid 5 hal. 2', `lintas jilid: ${teksRentangTahsin(lintas)}`)
periksa(teksRentangTahsin(target('Jilid 5', null, 'Jilid 5', null)) === 'Jilid 5', 'tanpa halaman: Jilid 5')

console.log(gagal ? `\n${gagal} gagal` : '\nSemua lulus')
process.exit(gagal ? 1 : 0)

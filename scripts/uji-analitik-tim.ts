/** Uji hitungan Analitik Tim. Jalankan: npm run uji:analitik-tim */
import { awalRentang, geserBulan, hitungAnalitik, keadaan, median, type TugasAnalitik } from '../lib/tasks/analitik'

let gagal = 0
function cek(nama: string, dapat: unknown, harap: unknown) {
  const ok = JSON.stringify(dapat) === JSON.stringify(harap)
  if (!ok) gagal++
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok ? '' : `: ${JSON.stringify(dapat)} (harap ${JSON.stringify(harap)})`}`)
}
const H = '2026-12-28'
let n = 0
const t = (x: Partial<TugasAnalitik>): TugasAnalitik => ({
  id: String(++n), title: 't', status: 'todo', jenis: null, userId: 'a', dibuat: '2026-12-01', mulai: null, tenggat: null, diserahkan: null, disahkan: null, ...x,
})
const selesai = (diserahkan: string, tenggat: string | null, x: Partial<TugasAnalitik> = {}) =>
  t({ status: 'done', diserahkan, disahkan: diserahkan, tenggat, ...x })

cek('median ganjil/genap/kosong', [median([9, 1, 2]), median([1, 2, 3, 100]), median([])], [2, 2.5, null])
cek('geser lintas tahun', [geserBulan('2026-12', 1), geserBulan('2027-01', -2)], ['2027-01', '2026-11'])
cek('awal rentang', [awalRentang('bulan', H), awalRentang('3bulan', H), awalRentang('semua', H)], ['2026-12-01', '2026-10-01', null])

cek('tenggat hari ini belum lewat', keadaan(t({ tenggat: H }), H), 'belum')
cek('dikembalikan & lewat = lewat', keadaan(t({ status: 'returned', tenggat: '2026-12-27' }), H), 'lewat')
cek('diserahkan tidak pernah lewat', keadaan(t({ status: 'submitted', tenggat: '2026-01-01' }), H), 'periksa')
cek('ada kendala = jalan', keadaan(t({ status: 'problem' }), H), 'jalan')

const a = hitungAnalitik([
  selesai('2026-12-10', '2026-12-10', { jenis: 'task' }),                              // tepat di hari tenggat, 9 hari
  selesai('2026-12-12', '2026-12-10', { disahkan: '2026-12-20', userId: 'b' }),         // terlambat, 11 hari, periksa 8
  selesai('2026-12-05', null, { mulai: '2026-12-04' }),                                 // tanpa tenggat, 1 hari
  selesai('2026-09-30', '2026-10-05', { dibuat: '2026-09-01' }),                        // di luar 3 bulan
  t({ tenggat: '2026-12-08', jenis: 'project' }), t({ tenggat: '2026-12-27' }), t({ status: 'in_progress' }), t({ status: 'submitted', userId: 'b' }),
], H, '3bulan')
cek('selesai, bertenggat, tepat', [a.selesai, a.bertenggat, a.tepat], [3, 2, 1])
cek('median lama kerja & periksa', [a.lamaKerja, a.lamaPeriksa], [9, 0])
cek('terbuka', [a.terbuka, a.totalTerbuka, a.tanpaTenggat], [{ lewat: 2, jalan: 1, belum: 0, periksa: 1 }, 4, 2])
cek('beban terurut', a.beban.map(b => [b.userId, b.total, b.selesai]), [['a', 3, 2], ['b', 1, 1]])
cek('jenis', a.jenis, { task: 1, assignment: 0, project: 1, belum: 5 })
cek('terlambat terlama di atas', a.terlambat.map(x => x.hari), [20, 1])
cek('tren', [a.tren.length, a.tren[0], a.tren[2], a.tren[5]], [6, { bulan: '2026-07', masuk: 0, selesai: 0 }, { bulan: '2026-09', masuk: 1, selesai: 1 }, { bulan: '2026-12', masuk: 7, selesai: 3 }])
const k = hitungAnalitik([], H, 'semua')
cek('kosong aman', [k.lamaKerja, k.bertenggat, k.beban.length], [null, 0, 0])

console.log(gagal ? `✗ ${gagal} GAGAL` : '✓ SEMUA LOLOS')
process.exit(gagal ? 1 : 0)

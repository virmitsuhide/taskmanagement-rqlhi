/** Uji pengingat tenggat di lonceng. Jalankan: npm run uji:pengingat */
import { hariBunyi, susunPengingat, teksSisa } from '../lib/tasks/pengingat'
import type { TaskStatus } from '../types'

let gagal = 0
function cek(nama: string, dapat: unknown, harap: unknown) {
  const ok = JSON.stringify(dapat) === JSON.stringify(harap)
  if (!ok) gagal++
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok ? '' : `: ${JSON.stringify(dapat)} (harap ${JSON.stringify(harap)})`}`)
}
const H = '2026-12-28'
const t = (id: string, due_date: string | null, status: TaskStatus = 'todo') => ({ id, title: id, status, due_date })
const id = (r: ReturnType<typeof susunPengingat>) => r.daftar.map(x => x.taskId)

cek('urutan & batas H-2', id(susunPengingat([
  t('lewat20', '2026-12-08'), t('besok', '2026-12-29'), t('h3', '2026-12-31'), t('lewat1', '2026-12-27'),
  t('kini', H), t('lusa', '2026-12-30'), t('tanpa', null),
], H, null)), ['kini', 'besok', 'lusa', 'lewat1', 'lewat20'])
cek('diserahkan & selesai tidak ditagih', id(susunPengingat([t('a', H, 'submitted'), t('b', H, 'done'), t('c', H, 'returned')], H, null)), ['c'])

const baru = (due: string, dilihat: string | null) => susunPengingat([t('x', due)], H, dilihat).baru
cek('belum pernah dilihat', baru(H, null), 1)
cek('hari-H berbunyi lagi walau H-2 sudah dilihat', baru(H, '2026-12-27T10:00:00+07:00'), 1)
cek('sudah dilihat hari ini', baru(H, '2026-12-28T06:00:00+07:00'), 0)
cek('dilihat 23.59 WIB kemarin (UTC sudah tak sama)', baru(H, '2026-12-27T16:59:00+00:00'), 1)
cek('dilihat 00.01 WIB hari ini', baru(H, '2026-12-27T17:01:00+00:00'), 0)
cek('besok: tidak bunyi ulang bila H-2 dilihat', baru('2026-12-29', '2026-12-27T09:00:00+07:00'), 0)
cek('lewat 1 hari berbunyi', hariBunyi('2026-12-27', -1), '2026-12-28')
cek('lewat 7 hari masih bunyi hari pertama', hariBunyi('2026-12-21', -7), '2026-12-22')
cek('lewat 8 hari berbunyi lagi', hariBunyi('2026-12-20', -8), '2026-12-28')
cek('lintas tahun', hariBunyi('2027-01-01', 2), '2026-12-30')
cek('teks', [-3, 0, 1, 2].map(teksSisa), ['Lewat 3 hari', 'Tenggat hari ini', 'Tenggat besok', 'Tenggat 2 hari lagi'])

console.log(gagal ? `✗ ${gagal} GAGAL` : '✓ SEMUA LOLOS')
process.exit(gagal ? 1 : 0)

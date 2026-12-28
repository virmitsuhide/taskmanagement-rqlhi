/** Uji isian hasil tugas. Jalankan: npm run uji:hasil-tugas */
import { adaHasil, bacaHasil, catatanHasil, rapikanTautan } from '../lib/tasks/hasil'

let gagal = 0
function cek(nama: string, dapat: unknown, harap: unknown) {
  const ok = JSON.stringify(dapat) === JSON.stringify(harap)
  if (!ok) gagal++
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok ? '' : `: ${JSON.stringify(dapat)} (harap ${JSON.stringify(harap)})`}`)
}

cek('https utuh', rapikanTautan(' https://drive.google.com/file/d/1?usp=sharing '), 'https://drive.google.com/file/d/1?usp=sharing')
cek('tanpa skema diberi https', rapikanTautan('drive.google.com/x'), 'https://drive.google.com/x')
cek('port tanpa skema', rapikanTautan('contoh.id:8080/x'), 'https://contoh.id:8080/x')
for (const jahat of ['javascript:alert(1)', 'JavaScript:alert(1)//a.b', ' data:text/html,<b>x', 'file:///c:/x', 'java\tscript:alert(1)', 'sudah saya kirim', 'selesai', '']) {
  cek(`ditolak: ${JSON.stringify(jahat)}`, rapikanTautan(jahat), null)
}
cek('kosong', bacaHasil({ hasil: '  ', tautan: '\n\n' }), { hasil: null, hasil_tautan: null })
cek('ganda dibuang, baris kosong dilewati', bacaHasil({ hasil: 'Jadi', tautan: 'a.id/1\r\n\r\nhttps://a.id/1\nb.id' }), { hasil: 'Jadi', hasil_tautan: ['https://a.id/1', 'https://b.id/'] })
cek('satu tautan rusak menggagalkan', 'error' in bacaHasil({ hasil: 'x', tautan: 'a.id\njavascript:1' }), true)
cek('terlalu banyak', 'error' in bacaHasil({ hasil: '', tautan: Array.from({ length: 11 }, (_, i) => `a.id/${i}`).join('\n') }), true)
cek('tautan saja sudah hasil', adaHasil({ hasil: null, hasil_tautan: ['https://a.id/'] }), true)
cek('pra-migrasi bukan hasil', adaHasil({}), false)
cek('catatan riwayat', catatanHasil({ hasil: 'Jadi', hasil_tautan: ['https://a.id/'] }), 'Hasil: Jadi\nhttps://a.id/')

console.log(gagal ? `✗ ${gagal} GAGAL` : '✓ SEMUA LOLOS')
process.exit(gagal ? 1 : 0)

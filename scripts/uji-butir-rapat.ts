/** Uji aturan butir rapat & pemecah notulen. Jalankan: npm run uji:butir-rapat */
import assert from 'node:assert/strict'
import { kelompokkanPoin, lewatTenggat, perluTindakan, sudahTuntas } from '../lib/rapat/papan'
import { pecahNotulen } from '../lib/rapat/pecah'

// ── Tuntas & perlu tindakan ──
assert.equal(perluTindakan({ tag: 'informasi' }), false)
assert.equal(perluTindakan({ tag: 'informasi', pic: 'Ust. A' }), true, 'informasi ber-PIC harus disampaikan')
assert.equal(perluTindakan({ tag: 'tugas' }), true)
assert.equal(sudahTuntas({ tag: 'tindak_lanjut' }), false)
assert.equal(sudahTuntas({ tag: 'tugas', selesai_at: '2026-12-01' }), true, 'orang di luar sistem: cukup dicentang')
assert.equal(sudahTuntas({ tag: 'tugas' }, [{ status: 'done' }, { status: 'todo' }]), false)
assert.equal(sudahTuntas({ tag: 'tugas' }, [{ status: 'done' }]), true)
assert.equal(sudahTuntas({ tag: 'approval', approval_status: 'menunggu', selesai_at: '2026-12-01' }), false, 'approval tidak bisa dicentang')
assert.equal(sudahTuntas({ tag: 'approval', approval_status: 'disetujui', butuh_biaya: true }), false)
assert.equal(sudahTuntas({ tag: 'approval', approval_status: 'disetujui', butuh_biaya: true, biaya: 0 }), true)
assert.equal(lewatTenggat({ tag: 'tugas', tenggat: '2026-12-26' }, [], '2026-12-27'), true)
assert.equal(lewatTenggat({ tag: 'tugas', tenggat: '2026-12-27' }, [], '2026-12-27'), false, 'hari-H belum lewat')
assert.equal(lewatTenggat({ tag: 'tugas', tenggat: '2026-12-01', selesai_at: 'x' }, [], '2026-12-27'), false)

// ── Pengelompokan ──
assert.deepEqual(
  kelompokkanPoin([{ poin: 'Wisuda', n: 1 }, { poin: 'Wisuda ', n: 2 }, { poin: null, n: 3 }, { poin: null, n: 4 }, { poin: 'Wisuda', n: 5 }])
    .map(k => [k.judul, k.butir.map(b => b.n)]),
  [['Wisuda', [1, 2]], [null, [3]], [null, [4]], ['Wisuda', [5]]],
)

// ── Pemecah ──
assert.deepEqual(
  pecahNotulen('1. Wisuda Akbar :\n- Panitia : menunggu 5 orang\n\n- Tempat tribun\n2. Raker : tanggal 28, jam 09:00\n3. Seragam\n- Biru'),
  [
    { judul: 'Wisuda Akbar', butir: ['Panitia : menunggu 5 orang', 'Tempat tribun'] },
    { judul: 'Raker', butir: ['tanggal 28, jam 09:00'] },
    { judul: 'Seragam', butir: ['Biru'] },
  ],
)
assert.deepEqual(pecahNotulen('1. Siswa masuk\n2. Guru finger'), [{ judul: '', butir: ['Siswa masuk', 'Guru finger'] }])
assert.deepEqual(pecahNotulen('mulai 09:00\nlihat https://a.id'), [{ judul: '', butir: ['mulai 09:00', 'lihat https://a.id'] }])
assert.deepEqual(pecahNotulen('Laporan Unit :'), [{ judul: '', butir: ['Laporan Unit'] }], 'judul tanpa isi tidak hilang')

// Tidak ada kata yang hilang.
const kata = (s: string) => s.split('\n').map(b => b.trim().replace(/^(\d+[.)]\s+|[-•–]\s*|\*\s+)/, '')).join(' ').replace(/:(?=\s|$)/g, ' ').split(/\s+/).filter(Boolean)
const contoh = 'Pembuka\n1. A b :\n- c : d\n- e\n2. Panjang tanpa judul\nlanjutan f\nG h:\n• i'
assert.deepEqual(kata(pecahNotulen(contoh).flatMap(h => [h.judul, ...h.butir]).join('\n')), kata(contoh))

console.log('✓ butir rapat: semua lolos')

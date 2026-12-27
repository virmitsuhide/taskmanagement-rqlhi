/**
 * Memecah catatan panjang menjadi poin rapat berisi butir — untuk kebiasaan
 * mengetik satu blok notulen seperti:
 *
 *   1. Wisuda Akbar :            → poin "Wisuda Akbar"
 *   - Panitia menunggu 5 orang   →   butir
 *   - Format: hanya kelas 6      →   butir
 *   2. Raker : tanggal 28        → poin "Raker", butir "tanggal 28"
 *
 * Tidak ada kata yang dibuang; yang hilang hanya penanda daftar ("1.", "-")
 * dan titik dua di ujung judul. Hasilnya selalu ditinjau notulis di formulir.
 */
export interface HasilPecah { judul: string; butir: string[] }

const NOMOR = /^\d+[.)]\s+/
const BULIR = /^(?:•\s*|[-–](?:\s+|(?!\d))|\*\s+)/
// Titik dua hanya memisah judul bila diikuti spasi / ujung baris: "09:00" dan "https://" tidak.
const JUDUL = /^(.{2,60}?)\s*:(?:\s+(.*))?$/

export function pecahNotulen(teks: string): HasilPecah[] {
  const baris = teks.split('\n').map(b => b.trim()).filter(Boolean)
  const hasil: HasilPecah[] = []
  const mulai = (judul: string, butir: string[] = []) => { hasil.push({ judul, butir }) }

  baris.forEach((b, i) => {
    if (NOMOR.test(b)) {
      const isi = b.replace(NOMOR, '')
      const m = JUDUL.exec(isi)
      const diikutiBulir = i + 1 < baris.length && BULIR.test(baris[i + 1])
      if (m) mulai(m[1], m[2] ? [m[2]] : [])
      else if (diikutiBulir && isi.length <= 80) mulai(isi)
      // Nomor tanpa judul: kalimat biasa dalam daftar bernomor.
      else if (hasil.length > 0 && hasil[hasil.length - 1].judul === '') hasil[hasil.length - 1].butir.push(isi)
      else mulai('', [isi])
      return
    }
    if (!BULIR.test(b) && /:$/.test(b) && b.length <= 80) return mulai(b.replace(/\s*:$/, ''))
    if (hasil.length === 0) mulai('')
    hasil[hasil.length - 1].butir.push(b.replace(BULIR, ''))
  })

  // Judul tanpa isi tetap harus tersimpan: jadikan butirnya sendiri.
  return hasil
    .map(h => ({ judul: h.judul, butir: h.butir.filter(b => b.trim()) }))
    .map(h => (h.butir.length > 0 ? h : { judul: '', butir: [h.judul].filter(Boolean) }))
    .filter(h => h.butir.length > 0)
}

/** Lebih dari satu baris berisi — layak ditawari "Pecah jadi butir". */
export function bisaDipecah(teks: string): boolean {
  return teks.split('\n').filter(b => b.trim()).length > 1
}

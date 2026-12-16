import { URUT_TIPE, type JawabanRefleksiRapor } from './rapor'
import { LABEL_TIPE, type KategoriKomentar, type RefleksiDef, type TipePenilai } from './types'

/**
 * Kompilasi komentar refleksi satu pegawai untuk Kepala RQ: jawaban Kepala RQ,
 * atasan, rekan, dan eksternal dikelompokkan menjadi Kelebihan / Perlu
 * diperbaiki / Masukan menurut `kategori` pertanyaannya. Dari sini Kepala RQ
 * menulis narasi rapor (pkg_peserta.narasi_rapor).
 *
 * Rekan tampil tanpa nama sebagai "Rekan 1", "Rekan 2", … — nomornya tetap
 * untuk orang yang sama di ketiga kolom, supaya terlihat siapa menulis apa
 * tanpa menyebut nama. Halaman ini hanya untuk Kepala RQ; lembar rapor yang
 * dibaca pegawai tetap memakai ambang peer (ambangPeer) di susunRapor.
 */

export interface KomentarTerkompilasi { dari: string; tipe: TipePenilai; teks: string }

export interface KompilasiKomentar {
  kelebihan: KomentarTerkompilasi[]
  kekurangan: KomentarTerkompilasi[]
  masukan: KomentarTerkompilasi[]
  /** Pertanyaan tanpa kategori (refleksi diri, RF01 model lama), per pertanyaan. */
  lainnya: { kode: string; pertanyaan: string; jawaban: KomentarTerkompilasi[] }[]
  /** Banyak penilai berbeda yang komentarnya tercakup. */
  penulis: number
}

export const KATEGORI: KategoriKomentar[] = ['kelebihan', 'kekurangan', 'masukan']

/** Kode komentar form dasar di kompilasi: "FD:<komponen>". */
export const AWALAN_DASAR = 'FD:'

export function kompilasiKomentar(defs: RefleksiDef[], jawaban: JawabanRefleksiRapor[]): KompilasiKomentar {
  const defPer = new Map(defs.map(d => [d.kode, d]))
  const isi = jawaban.filter(j => j.teks.trim())

  // Nomor rekan menurut urutan kemunculan pertama — stabil karena sumbernya diurutkan id.
  const nomorRekan = new Map<string, number>()
  for (const j of isi) {
    const k = j.penilai ?? `${j.tipe}?${nomorRekan.size}`
    if (j.tipe === 'P' && !nomorRekan.has(k)) nomorRekan.set(k, nomorRekan.size + 1)
  }
  const label = (j: JawabanRefleksiRapor) => {
    if (j.tipe !== 'P') return LABEL_TIPE[j.tipe]
    const n = j.penilai ? nomorRekan.get(j.penilai) : undefined
    return n ? `Rekan ${n}` : 'Rekan'
  }
  const urut = (a: JawabanRefleksiRapor, b: JawabanRefleksiRapor) =>
    URUT_TIPE.indexOf(a.tipe) - URUT_TIPE.indexOf(b.tipe) || label(a).localeCompare(label(b), 'id', { numeric: true })
  const jadi = (j: JawabanRefleksiRapor): KomentarTerkompilasi => ({ dari: label(j), tipe: j.tipe, teks: j.teks.trim() })

  const hasil: KompilasiKomentar = { kelebihan: [], kekurangan: [], masukan: [], lainnya: [], penulis: 0 }
  const lain = new Map<string, JawabanRefleksiRapor[]>()
  for (const j of [...isi].sort(urut)) {
    const kategori = j.kategori ?? defPer.get(j.kode)?.kategori
    if (kategori) hasil[kategori].push(jadi(j))
    else lain.set(j.kode, [...(lain.get(j.kode) ?? []), j])
  }
  for (const [kode, xs] of [...lain].sort(([a], [b]) => a.localeCompare(b))) {
    hasil.lainnya.push({ kode, pertanyaan: defPer.get(kode)?.pertanyaan ?? (kode.startsWith(AWALAN_DASAR) ? 'Komentar form dasar' : kode), jawaban: xs.map(jadi) })
  }
  hasil.penulis = new Set(isi.map(j => j.penilai ?? `${j.tipe}:${j.kode}`)).size
  return hasil
}

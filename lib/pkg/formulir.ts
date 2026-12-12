import { bersama, butirLampiran, butirRapor, pesertaHitung } from './hitung'
import { adalahModul } from './types'
import type { PkgItem, PkgKelompok, PkgPeran, PkgPeserta, RefleksiDef, TipePenilai } from './types'

/**
 * Menyusun formulir penilaian — soal apa yang dilihat seorang penilai untuk
 * seorang pegawai. Murni, dipakai SAMA OLEH tampilan dan aksi simpan: soal yang
 * tampil di layar dan soal yang boleh dijawab di server tak mungkin berselisih.
 *
 * Lingkup penugasan = kode rapor (SM, KU, HM, GR, …) atau kode modul (GE, GN,
 * GK) untuk penilai yang hanya menilai satu modul (mis. Koordinator Ekstra).
 * Satu butir hanya ditanyakan SEKALI kepada seorang penilai walau pegawainya
 * punya dua rapor: jawabannya dipakai di setiap rapor yang ia nilai.
 */

export interface BagianFormulir {
  /** Kunci unik bagian: "KELOMPOK|lingkup". */
  kunci: string
  kelompok: string
  judul: string
  komponen: string
  /** Nama jabatan/modul bila bagian ini khusus satu peran, selain itu null. */
  peran: string | null
  /** Penugasan tempat jawaban bagian ini disimpan. */
  lingkup: string
  butir: PkgItem[]
}

/** Syarat alasan: nilai tertinggi (A) harus dibuktikan, nilai rendah (D/E) harus dijelaskan. */
export const wajibAlasan = (skor: number): boolean => skor === 4 || skor <= 1

type PesertaFormulir = Pick<PkgPeserta, 'sapaan' | 'porsi_mengajar' | 'rapor' | 'lampiran'>

/** Butir yang boleh dijawab tipe ini lewat formulir (bukan input Kepala RQ). */
function bolehDijawab(i: PkgItem, tipe: TipePenilai): boolean {
  if (!i.penilai.includes(tipe)) return false
  if (i.metode === 'input_kepala') return false
  // Tahsin/tahfidz: Kepala RQ mengisinya di halaman Input; di formulir hanya self.
  if (i.metode === 'input_kepala_self') return tipe === 'S'
  return true
}

export function susunFormulir(p: {
  kelompok: PkgKelompok[]
  items: PkgItem[]
  peran: PkgPeran[]
  peserta: PesertaFormulir
  tipe: TipePenilai
  /** Lingkup yang ditugaskan kepada penilai ini untuk pegawai tersebut. */
  lingkup: string[]
}): BagianFormulir[] {
  const ph = pesertaHitung(p.peserta)
  const namaPeran = new Map(p.peran.map(r => [r.kode, r.nama]))
  const komponenDari = new Map(p.kelompok.map(k => [k.kode, k.komponen]))
  // Rapor pertama yang dipegang penilai ini: tempat butir komponen bersama ditanyakan.
  const raporPertama = ph.rapor.find(r => p.lingkup.includes(r))

  const sudah = new Set<string>()
  const bagian = new Map<string, BagianFormulir>()
  const masuk = (i: PkgItem, lingkup: string) => {
    if (sudah.has(i.id)) return
    sudah.add(i.id)
    const k = p.kelompok.find(x => x.kode === i.kelompok)
    if (!k) return
    const kunci = `${k.kode}|${lingkup}`
    if (!bagian.has(kunci)) {
      bagian.set(kunci, {
        kunci, kelompok: k.kode, judul: k.nama, komponen: k.komponen_sop,
        peran: i.peran ? namaPeran.get(i.peran) ?? i.peran : null, lingkup, butir: [],
      })
    }
    bagian.get(kunci)!.butir.push(i)
  }

  for (const l of p.lingkup) {
    if (ph.rapor.includes(l)) {
      for (const i of butirRapor(p.items, ph, l)) {
        if (!bolehDijawab(i, p.tipe)) continue
        if (bersama(komponenDari.get(i.kelompok) ?? '') && l !== raporPertama) continue
        masuk(i, l)
      }
    } else if (adalahModul(l)) {
      // Penilai satu modul (atau lampiran): hanya butir modul itu.
      const berlaku = ph.modul.includes(l) || ph.lampiran.includes(l)
      if (!berlaku) continue
      for (const i of butirLampiran(p.items, l)) if (bolehDijawab(i, p.tipe)) masuk(i, l)
    }
  }

  const urutKel = new Map(p.kelompok.map((k, n) => [k.kode, n]))
  for (const b of bagian.values()) b.butir.sort((a, c) => a.urutan - c.urutan)
  return [...bagian.values()].sort((a, b) =>
    (p.lingkup.indexOf(a.lingkup) - p.lingkup.indexOf(b.lingkup))
    || (urutKel.get(a.kelompok)! - urutKel.get(b.kelompok)!)
    || (a.butir[0].urutan - b.butir[0].urutan))
}

export interface RefleksiBerlaku {
  def: RefleksiDef
  /** Penugasan (lingkup) tempat jawabannya disimpan. */
  lingkup: string
}

/** Kode refleksi yang tidak diisi lewat formulir ini (keberatan baru ada setelah rapor dibagikan). */
const BUKAN_FORMULIR = new Set(['RF05', 'RF06'])

/**
 * Pertanyaan refleksi untuk satu penilai. `untuk` berisi "semua" atau daftar
 * kode rapor ("SM, KK, BD"). Hanya ditanyakan kepada penilai yang memegang
 * lingkup rapor (bukan penilai satu modul), dan disimpan di lingkup rapor
 * pertamanya.
 */
export function refleksiBerlaku(
  defs: RefleksiDef[], tipe: TipePenilai,
  peserta: Pick<PkgPeserta, 'rapor'>, lingkup: string[],
): RefleksiBerlaku[] {
  const raporSaya = (peserta.rapor ?? []).filter(r => lingkup.includes(r))
  if (raporSaya.length === 0) return []
  const hasil: RefleksiBerlaku[] = []
  for (const def of defs) {
    if (BUKAN_FORMULIR.has(def.kode) || !def.pengisi.includes(tipe)) continue
    const untuk = def.untuk.trim().toLowerCase()
    if (untuk === 'semua' || untuk === 'semua pegawai') {
      hasil.push({ def, lingkup: raporSaya[0] })
      continue
    }
    const daftar = def.untuk.split(/[,;]/).map(s => s.trim())
    const cocok = raporSaya.find(r => daftar.includes(r))
    if (cocok) hasil.push({ def, lingkup: cocok })
  }
  return hasil
}

export interface IsianJawaban { skor: number | null; alasan: string }

/**
 * Apa yang masih kurang sebelum formulir boleh dikirim. Mengembalikan daftar
 * kode butir/refleksi yang belum beres — kosong berarti siap kirim.
 */
export function kekuranganFormulir(p: {
  bagian: BagianFormulir[]
  jawaban: Record<string, IsianJawaban | undefined>
  refleksi: RefleksiBerlaku[]
  jawabanRefleksi: Record<string, string | undefined>
}): { kode: string; sebab: 'belum' | 'alasan' }[] {
  const kurang: { kode: string; sebab: 'belum' | 'alasan' }[] = []
  for (const b of p.bagian) {
    for (const i of b.butir) {
      const j = p.jawaban[i.id]
      if (!j || j.skor === null) kurang.push({ kode: i.kode, sebab: 'belum' })
      else if (wajibAlasan(j.skor) && i.rubrik.length > 4 && !j.alasan.trim()) kurang.push({ kode: i.kode, sebab: 'alasan' })
    }
  }
  for (const r of p.refleksi) {
    if (r.def.wajib && !(p.jawabanRefleksi[r.def.kode] ?? '').trim()) kurang.push({ kode: r.def.kode, sebab: 'belum' })
  }
  return kurang
}

/** Kunci penugasan tempat sebuah butir disimpan, dari bagian formulirnya. */
export function lingkupButir(bagian: BagianFormulir[]): Map<string, string> {
  return new Map(bagian.flatMap(b => b.butir.map(i => [i.id, b.lingkup] as [string, string])))
}


import { hitungPeserta, pesertaHitung, type BankHitung, type JawabanHitung } from './hitung'
import { ambangPeer, MIN_PEER } from './kesiapan'
import {
  LABEL_TIPE,
  type KategoriKomentar, type NarasiRapor, type PkgItem, type PkgKelompok, type PkgPenyesuaian, type PkgPeran, type PkgPeriode, type PkgPeserta, type TipePenilai,
} from './types'

/**
 * Rapor PKG satu pegawai — data lengkap yang ditampilkan lembar rapor dan
 * disimpan sebagai foto (pkg_hasil.rapor) saat periode difinalkan.
 *
 * Seluruh teks sudah "dibumikan" (nama komponen, teks butir, nama rapor) di
 * sini: rapor yang sudah dibagikan tidak boleh berubah isinya kalau bank soal
 * tahun berikutnya diganti.
 */

export const VERSI_RAPOR = 2

export const URUT_TIPE: TipePenilai[] = ['K', 'KO', 'E', 'P', 'S']

export interface RaporButir { kode: string; teks: string; skor: number | null; huruf: string | null }

export interface RaporSubBlok {
  kode: string
  nama: string
  komponen: string
  skor: number | null
  butir: RaporButir[]
}

export interface RaporKomponen {
  kode: string
  nama: string
  poin: number
  nilai: number | null
  /** Nilai komponen menurut satu tipe penilai (komponen dinilai saja). Peer null bila < MIN_PEER. */
  perTipe: Partial<Record<TipePenilai, number | null>>
  bersama: boolean
}

export interface RaporBagian {
  kode: string
  nama: string
  /** Bobot (persen) tipe penilai yang dipakai rapor ini. */
  bobot: Partial<Record<TipePenilai, number>>
  nilai: number | null
  /** Nilai 0–100 tiap tipe penilai. */
  perTipe: Partial<Record<TipePenilai, number | null>>
  komponen: RaporKomponen[]
  subBlok: RaporSubBlok[]
}

export interface RaporRefleksi {
  kode: string
  pertanyaan: string
  jawaban: { dari: string; teks: string }[]
}

export interface RaporPkg {
  versi: number
  periode: { nama: string; tahun: number; mulai: string; selesai: string }
  peserta: {
    id: string
    nama: string
    sapaan: string | null
    rapor: string[]
    modul: string[]
    lampiran: string[]
  }
  /** Gabungan per komponen (rata-rata rapor bila lebih dari satu). */
  komponen: { kode: string; nama: string; poin: number; nilai: number | null }[]
  rapor: RaporBagian[]
  lampiran: { kode: string; nama: string; skor: number | null; predikat: string | null }[]
  subtotal: number
  penyesuaian: { kode: string; nama: string; poin: number; jumlah: number }[]
  penyesuaianTotal: number
  mentah: number
  akhir: number
  predikat: { huruf: string; sebutan: string } | null
  lengkap: boolean
  /** minimal: peer yang dibutuhkan agar tampil (tidak ada di foto lama = MIN_PEER). */
  peer: { terkirim: number; tampil: boolean; minimal?: number }
  refleksi: RaporRefleksi[]
  /** Narasi Kepala RQ dari kompilasi komentar; kosong = belum ditulis. */
  narasi?: NarasiRapor
}

/** Jawaban refleksi yang sudah terkirim, lengkap dengan tipe penjawabnya. */
export interface JawabanRefleksiRapor {
  kode: string
  tipe: TipePenilai
  teks: string
  /** "jenis:id" penilai — hanya untuk kompilasi Kepala RQ, tidak ikut ke lembar rapor. */
  penilai?: string
  /** Kolom kompilasi bila bukan dari kategori pertanyaannya (komentar form dasar). */
  kategori?: KategoriKomentar
}

/** Bank hitung dari bank periode + konfigurasinya. */
export function bankHitung(periode: Pick<PkgPeriode, 'konfigurasi'>, kelompok: PkgKelompok[], items: PkgItem[]): BankHitung {
  const cfg = periode.konfigurasi
  return {
    kelompok, items, komponen: cfg.komponen ?? [], rapor: cfg.rapor ?? [], predikat: cfg.predikat ?? [],
  }
}

export function susunRapor(p: {
  periode: Pick<PkgPeriode, 'nama' | 'tahun' | 'mulai' | 'selesai' | 'konfigurasi'>
  peserta: PkgPeserta
  kelompok: PkgKelompok[]
  items: PkgItem[]
  peran: PkgPeran[]
  jawaban: JawabanHitung[]
  /** Kunci = kode item; null = tidak berlaku. */
  inputKepala: Record<string, number | null>
  penyesuaian: PkgPenyesuaian[]
  refleksi: JawabanRefleksiRapor[]
  /** Peer berbeda yang penugasannya sudah terkirim. */
  peerTerkirim: number
  /** Peer berbeda yang ditugaskan (semua status); tidak diisi = dianggap cukup banyak (minimal MIN_PEER). */
  peerDitugaskan?: number
}): RaporPkg {
  const cfg = p.periode.konfigurasi
  const defPenyesuaian = new Map((cfg.penyesuaian ?? []).map(d => [d.kode, d]))
  const minimalPeer = p.peerDitugaskan === undefined ? MIN_PEER : ambangPeer(p.peerDitugaskan)
  const peerTampil = p.peerTerkirim >= minimalPeer
  const namaPeran = new Map(p.peran.map(r => [r.kode, r.nama]))
  const namaModul = (k: string) => cfg.modul_guru?.[k] ?? namaPeran.get(k) ?? k
  const namaKelompok = new Map(p.kelompok.map(k => [k.kode, k]))
  const itemPer = new Map(p.items.map(i => [i.kode, i]))

  const adaPenyesuaian = p.penyesuaian.filter(x => x.jumlah > 0 && defPenyesuaian.has(x.kode)).map(x => {
    const d = defPenyesuaian.get(x.kode)!
    return { kode: x.kode, nama: d.nama, poin: d.poin, jumlah: x.jumlah }
  })

  const ph = pesertaHitung(p.peserta)
  const hasil = hitungPeserta({
    peserta: ph, bank: bankHitung(p.periode, p.kelompok, p.items), jawaban: p.jawaban, inputKepala: p.inputKepala,
    penyesuaian: adaPenyesuaian.map(x => ({ poin: x.poin, jumlah: x.jumlah })),
  })

  const sembunyikanPeer = <T,>(x: Partial<Record<TipePenilai, T>>): Partial<Record<TipePenilai, T | null>> =>
    peerTampil || !('P' in x) ? x : { ...x, P: null }

  const rapor: RaporBagian[] = hasil.rapor.map(r => ({
    kode: r.kode, nama: r.nama,
    bobot: Object.fromEntries(URUT_TIPE.filter(t => r.bobot[t] > 0).map(t => [t, r.bobot[t]])),
    nilai: r.nilai,
    perTipe: sembunyikanPeer(r.perTipe),
    komponen: r.komponen.map(k => ({
      kode: k.kode, nama: k.nama, poin: k.poin, nilai: k.nilai,
      perTipe: sembunyikanPeer(k.perTipe), bersama: Object.keys(k.perTipe).length === 0,
    })),
    subBlok: r.subBlok.map(s => {
      const k = namaKelompok.get(s.kelompok)
      return {
        kode: s.kelompok, nama: k?.nama ?? s.kelompok, komponen: k?.komponen_sop ?? s.komponen, skor: s.skor,
        butir: s.butir.map(b => {
          const item = itemPer.get(b.kode)!
          return {
            kode: b.kode, teks: item.teks, skor: b.skor,
            huruf: b.skor === null ? null : item.rubrik.find(x => x.skor === Math.round(b.skor!))?.huruf ?? null,
          }
        }),
      }
    }),
  }))

  // Komentar refleksi penilai TIDAK masuk rapor (keputusan Kepala RQ 15 Des 2026):
  // atasan sering hanya satu orang sehingga penulisnya mudah ditebak. Kepala RQ
  // membacanya di kompilasi komentar dan menuliskannya sendiri sebagai narasi.
  // Field `refleksi` dipertahankan (kosong) agar foto rapor lama tetap terbaca.
  const refleksi: RaporRefleksi[] = []

  return {
    versi: VERSI_RAPOR,
    periode: { nama: p.periode.nama, tahun: p.periode.tahun, mulai: p.periode.mulai, selesai: p.periode.selesai },
    peserta: {
      id: p.peserta.id, nama: p.peserta.nama, sapaan: p.peserta.sapaan,
      rapor: hasil.rapor.map(r => r.nama),
      modul: ph.rapor.includes('GR') ? ph.modul.map(namaModul) : [],
      lampiran: ph.lampiran.map(namaModul),
    },
    komponen: hasil.komponen,
    rapor,
    lampiran: hasil.lampiran.map(l => ({ kode: l.kode, nama: namaModul(l.kode), skor: l.skor, predikat: l.predikat?.huruf ?? null })),
    subtotal: hasil.subtotal,
    penyesuaian: adaPenyesuaian,
    penyesuaianTotal: hasil.penyesuaian,
    mentah: hasil.mentah,
    akhir: hasil.akhir,
    predikat: hasil.predikat ? { huruf: hasil.predikat.huruf, sebutan: hasil.predikat.sebutan } : null,
    lengkap: hasil.lengkap,
    peer: { terkirim: p.peerTerkirim, tampil: peerTampil, minimal: minimalPeer },
    refleksi,
    narasi: bersihkanNarasi(p.peserta.narasi_rapor),
  }
}

/** Narasi yang benar-benar berisi; undefined bila kedua isian kosong. */
export function bersihkanNarasi(n: NarasiRapor | null | undefined): NarasiRapor | undefined {
  const capaian = (n?.capaian ?? "").trim(), target = (n?.target ?? "").trim()
  return capaian || target ? { capaian, target } : undefined
}

export interface TandaKalibrasi { kode: string; nama: string; sebab: string }

/** Selisih antar-penilai (dalam bagian dari poin komponen) yang perlu ditinjau Kepala RQ — setara 1 tingkat A–E. */
export const AMBANG_SELISIH = 0.25

/**
 * Komponen yang penilainya berselisih jauh, per rapor. Dibandingkan: Kepala RQ
 * dengan atasan internal, eksternal, dan diri sendiri. Peer tidak ikut — ia
 * sudah rata-rata beberapa orang dan bobotnya kecil.
 */
export function tandaiKalibrasi(r: RaporPkg): TandaKalibrasi[] {
  const tanda: TandaKalibrasi[] = []
  const banyakRapor = r.rapor.length > 1
  const f = (x: number) => x.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  for (const b of r.rapor) {
    for (const k of b.komponen) {
      if (k.bersama) continue
      const K = k.perTipe.K
      if (typeof K !== 'number') continue
      const nama = banyakRapor ? `${k.nama} (${b.nama})` : k.nama
      for (const t of ['KO', 'E', 'S'] as TipePenilai[]) {
        const v = k.perTipe[t]
        if (typeof v !== 'number' || Math.abs(v - K) < AMBANG_SELISIH * k.poin) continue
        const arah = t === 'S' ? (v > K ? ' (lebih tinggi)' : ' (lebih rendah)') : ''
        tanda.push({ kode: `${b.kode}:${k.kode}:${t}`, nama, sebab: `Kepala RQ ${f(K)} vs ${LABEL_TIPE[t].toLowerCase()} ${f(v)}${arah} dari ${k.poin}` })
      }
    }
  }
  return tanda
}

/** Nilai 0–100 satu tipe penilai, dirata-rata atas rapor-rapor yang ia nilai. Null bila belum ada. */
export function rataTipe(r: RaporPkg, tipe: TipePenilai): number | null {
  const xs = r.rapor.map(b => b.perTipe[tipe]).filter((x): x is number => typeof x === 'number')
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}

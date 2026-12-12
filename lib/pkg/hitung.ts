import {
  MODUL_GURU, RAPOR_GURU, adalahModul, diinputKepala, genderDariSapaan,
  type KomponenDef, type PkgItem, type PkgKelompok, type PredikatDef, type RaporDef, type TipePenilai,
} from './types'

/**
 * Mesin hitung PKG (model final, BOBOT_PKG_final.xlsx) — fungsi murni.
 *
 *   1. Skor butir untuk tipe t = rata-rata skor (0–4) semua orang bertipe t
 *      pada butir itu (peer, atasan, eksternal bisa lebih dari satu orang).
 *   2. Tiap komponen "dinilai" (KQ 36, Perilaku 24, Inisiatif 4, Kerjasama 4,
 *      Tanggung jawab 4) dihitung per tipe dari sub-blok yang boleh ia isi:
 *         komponen_t = Σ(rata sub-blok ÷ 4 × poin sub-blok) ÷ Σ poin sub-blok × poin komponen
 *      Sub-blok yang tak boleh diisi t dikeluarkan lalu sisanya diskalakan
 *      (mis. beban kerja hanya diisi Kepala RQ). Sub-blok Kualitas Mengajar =
 *      rata-rata modul GQ/GE/GN/GK yang diampu.
 *   3. Komponen bersama, sama untuk semua penilai:
 *         Disiplin 12 (input Kepala RQ), Spiritual 8 (mutaba'ah self),
 *         Tahsin 4 & Tahfidz 4 (90% input Kepala RQ + 10% self).
 *   4. Nilai tipe t (0–100) = Σ komponen dinilai_t + Σ komponen bersama.
 *      Nilai komponen rapor = Σ(bobot_t × komponen_t) ÷ Σ bobot tipe yang ada.
 *   5. Pegawai berapor dua (Humas/Koord. Ekstra + Guru Qur'an): tiap komponen
 *      = rata-rata kedua rapor.
 *   6. Nilai akhir = MIN(100, MAX(0, Σ komponen + penyesuaian)) dibulatkan → predikat.
 *
 * Yang belum terisi tidak dianggap nol: nilainya null dan `lengkap: false`.
 */

export function rataRata(angka: number[]): number | null {
  return angka.length ? angka.reduce((a, b) => a + b, 0) / angka.length : null
}

export function cariPredikat(nilai: number, predikat: PredikatDef[]): PredikatDef | null {
  return predikat.find(p => nilai >= p.min && nilai <= p.maks) ?? null
}

/** Satu jawaban terkirim. `lingkup` = SEMUA lingkup penugasan orang itu untuk pegawai ini dan tipe ini. */
export interface JawabanHitung {
  itemKode: string
  tipe: TipePenilai
  /** Kunci penilai ("jenis:id") — membedakan dua peer yang menjawab butir sama. */
  penilai: string
  lingkup: string[]
  skor: number
}

export interface PesertaHitung {
  sapaan: string | null
  rapor: string[]
  /** Modul rapor Guru Qur'an: GQ, GE, GN, GK. */
  modul: string[]
  /** Modul yang dinilai sebagai lampiran saja. */
  lampiran: string[]
}

export interface BankHitung {
  kelompok: PkgKelompok[]
  items: PkgItem[]
  komponen: KomponenDef[]
  rapor: RaporDef[]
  predikat: PredikatDef[]
}

/** Komponen bersama: nilainya tidak bergantung pada siapa penilainya. */
export const KOMPONEN_BERSAMA = ['DISIPLIN', 'SPIRITUAL', 'TAHSIN', 'TAHFIDZ']
export const bersama = (komponen: string) => KOMPONEN_BERSAMA.includes(komponen)

/** Butir yang berlaku di satu rapor bagi seorang pegawai. */
export function butirRapor(items: PkgItem[], p: PesertaHitung, rapor: string): PkgItem[] {
  const gender = genderDariSapaan(p.sapaan)
  return items.filter(i => {
    // Sapaan belum diketahui: kedua varian mutaba'ah disembunyikan (formulir self diblokir).
    if (i.varian_gender && i.varian_gender !== gender) return false
    if (i.rapor.length > 0 && !i.rapor.includes(rapor)) return false
    if (adalahModul(i.peran)) return rapor === RAPOR_GURU && p.modul.includes(i.peran!)
    return true
  })
}

/** Butir modul lampiran (mis. GE milik pengurus yang mengajar ekstra). */
export function butirLampiran(items: PkgItem[], modul: string): PkgItem[] {
  return items.filter(i => i.peran === modul)
}

/**
 * Apakah jawaban seseorang (dengan lingkup penugasannya) dihitung untuk butir
 * ini di rapor ini. Butir modul hanya dari penugasan rapor GR atau lingkup
 * modul itu sendiri; butir lain dari penugasan rapor tersebut. Komponen
 * bersama (mutaba'ah, tahsin/tahfidz self) dijawab sekali dan berlaku di semua rapor.
 */
export function mencakup(lingkup: string[], rapor: string, item: PkgItem, komponen: string): boolean {
  if (bersama(komponen)) return true
  if (adalahModul(item.peran)) return lingkup.includes(item.peran!) || (rapor === RAPOR_GURU && lingkup.includes(RAPOR_GURU))
  return lingkup.includes(rapor)
}

/** Rata-rata skor tiap tipe per butir, hanya dari jawaban yang mencakup rapor ini. */
function skorPerTipe(
  jawaban: JawabanHitung[], rapor: string, items: Map<string, PkgItem>, komponenDari: Map<string, string>,
): Map<string, Partial<Record<TipePenilai, number>>> {
  const kumpul = new Map<string, Partial<Record<TipePenilai, number[]>>>()
  for (const j of jawaban) {
    const item = items.get(j.itemKode)
    if (!item || !mencakup(j.lingkup, rapor, item, komponenDari.get(item.kelompok) ?? '')) continue
    const cur = kumpul.get(j.itemKode) ?? {}
    ;(cur[j.tipe] ??= []).push(j.skor)
    kumpul.set(j.itemKode, cur)
  }
  const hasil = new Map<string, Partial<Record<TipePenilai, number>>>()
  for (const [kode, per] of kumpul) {
    const r: Partial<Record<TipePenilai, number>> = {}
    for (const [t, xs] of Object.entries(per) as [TipePenilai, number[]][]) r[t] = rataRata(xs)!
    hasil.set(kode, r)
  }
  return hasil
}

/** Skor sub-blok 0–4. Kualitas Mengajar = rata-rata modul; selain itu rata-rata butir. */
function skorSubBlok(butir: PkgItem[], skor: (i: PkgItem) => number | null): { skor: number | null; terisi: number; total: number } {
  const perModul = new Map<string, number[]>()
  let terisi = 0
  for (const i of butir) {
    const s = skor(i)
    if (s === null) continue
    terisi++
    const k = adalahModul(i.peran) ? i.peran! : '-'
    perModul.set(k, [...(perModul.get(k) ?? []), s])
  }
  const modul = [...perModul.values()].map(xs => rataRata(xs)!)
  return { skor: rataRata(modul), terisi, total: butir.length }
}

/** Spiritual (0–8). Amalan Yaumiyah Bendahara (rubrik 4 tingkat, skor 1–4) memakai pita SOP. */
export function nilaiSpiritual(skor: number[], empatTingkat: boolean, jumlahButir: number): number | null {
  if (skor.length === 0) return null
  if (!empatTingkat) return (rataRata(skor)! / 4) * 8
  // Total 12–48 untuk 12 butir; jawaban yang belum lengkap diskalakan ke jumlah butirnya.
  const total = (skor.reduce((a, b) => a + b, 0) * jumlahButir) / skor.length
  const skala = (total * 12) / jumlahButir
  return skala >= 37 ? 8 : skala >= 25 ? 6 : skala >= 13 ? 4 : 2
}

/** Tahsin/tahfidz per butir: 90% Kepala RQ + 10% self; salah satu saja bila yang lain belum ada. */
export function skorKepalaSelf(kepala: number | null | undefined, self: number | null | undefined): number | null {
  const k = typeof kepala === 'number' ? kepala : null
  const s = typeof self === 'number' ? self : null
  if (k !== null && s !== null) return 0.9 * k + 0.1 * s
  return k ?? s
}

export interface KomponenHasil {
  kode: string
  nama: string
  poin: number
  nilai: number | null
  /** Nilai komponen bila hanya satu tipe yang dihitung (komponen dinilai saja). */
  perTipe: Partial<Record<TipePenilai, number | null>>
  terisi: number
  total: number
}

export interface SubBlokHasil {
  kelompok: string
  komponen: string
  /** Skor gabungan 0–4 (rata-rata berbobot tipe) — bahan rincian rapor. */
  skor: number | null
  butir: { kode: string; skor: number | null }[]
}

export interface RaporHasil {
  kode: string
  nama: string
  bobot: Record<TipePenilai, number>
  komponen: KomponenHasil[]
  /** Nilai 0–100 tiap tipe penilai. */
  perTipe: Partial<Record<TipePenilai, number | null>>
  nilai: number | null
  subBlok: SubBlokHasil[]
  lengkap: boolean
}

export interface LampiranHasil {
  kode: string
  /** Skor modul 0–12. */
  skor: number | null
  perTipe: Partial<Record<TipePenilai, number | null>>
  predikat: PredikatDef | null
}

export interface HasilPeserta {
  rapor: RaporHasil[]
  komponen: { kode: string; nama: string; poin: number; nilai: number | null }[]
  subtotal: number
  penyesuaian: number
  mentah: number
  akhir: number
  predikat: PredikatDef | null
  lengkap: boolean
  lampiran: LampiranHasil[]
}

const TIPE: TipePenilai[] = ['K', 'KO', 'E', 'P', 'S']

function gabungBobot(nilai: Partial<Record<TipePenilai, number | null>>, bobot: Record<TipePenilai, number>): number | null {
  let atas = 0
  let bawah = 0
  for (const t of TIPE) {
    const v = nilai[t]
    if (typeof v !== 'number' || !(bobot[t] > 0)) continue
    atas += bobot[t] * v
    bawah += bobot[t]
  }
  return bawah > 0 ? atas / bawah : null
}

/** Satu rapor (SDM, Guru Qur'an, …) untuk satu pegawai. */
export function hitungRapor(p: {
  def: RaporDef
  peserta: PesertaHitung
  bank: BankHitung
  jawaban: JawabanHitung[]
  /** Input Kepala RQ per kode butir; null = tidak berlaku. */
  inputKepala: Record<string, number | null>
}): RaporHasil {
  const { def, bank } = p
  const butir = butirRapor(bank.items, p.peserta, def.kode)
  const itemMap = new Map(bank.items.map(i => [i.kode, i]))
  const komponenDari = new Map(bank.kelompok.map(k => [k.kode, k.komponen]))
  const perTipe = skorPerTipe(p.jawaban, def.kode, itemMap, komponenDari)
  const tipeAktif = TIPE.filter(t => def.bobot[t] > 0)

  // Skor self per butir (untuk tahsin/tahfidz & mutaba'ah).
  const selfSkor = (i: PkgItem) => perTipe.get(i.kode)?.S ?? null

  const komponen: KomponenHasil[] = []
  const subBlok: SubBlokHasil[] = []
  const nilaiTipe: Partial<Record<TipePenilai, number | null>> = {}
  const jumlahTipe: Partial<Record<TipePenilai, number>> = {}
  let lengkap = true

  for (const kd of bank.komponen) {
    const kelompok = bank.kelompok.filter(k => k.komponen === kd.kode)
    const butirKomp = butir.filter(i => kelompok.some(k => k.kode === i.kelompok))

    if (bersama(kd.kode)) {
      let nilai: number | null
      let terisi = 0
      if (kd.kode === 'SPIRITUAL') {
        const sk = butirKomp.map(selfSkor).filter((x): x is number => x !== null)
        terisi = sk.length
        nilai = nilaiSpiritual(sk, butirKomp.some(i => i.rubrik.length === 4), butirKomp.length)
      } else {
        // Butir yang oleh Kepala RQ ditandai "tidak berlaku" dikeluarkan.
        const berlaku = butirKomp.filter(i => p.inputKepala[i.kode] !== null)
        const sk = berlaku.map(i => i.metode === 'input_kepala_self'
          ? skorKepalaSelf(p.inputKepala[i.kode], selfSkor(i))
          : (p.inputKepala[i.kode] ?? null))
        const ada = sk.filter((x): x is number => x !== null)
        terisi = ada.length + (butirKomp.length - berlaku.length)
        nilai = berlaku.length === 0 ? (butirKomp.length > 0 ? kd.poin : null) : ada.length ? (rataRata(ada)! / 4) * kd.poin : null
        // Tahsin/tahfidz baru dianggap lengkap bila input Kepala RQ sudah ada.
        if (berlaku.some(i => typeof p.inputKepala[i.kode] !== 'number')) lengkap = false
      }
      if (nilai === null || terisi < butirKomp.length) lengkap = false
      komponen.push({ kode: kd.kode, nama: kd.komponen_sop, poin: kd.poin, nilai, perTipe: {}, terisi, total: butirKomp.length })
      for (const k of kelompok) {
        const bs = butirKomp.filter(i => i.kelompok === k.kode)
        if (!bs.length) continue
        const skorButir = bs.map(i => ({
          kode: i.kode,
          skor: k.komponen === 'SPIRITUAL' ? selfSkor(i)
            : i.metode === 'input_kepala_self' ? skorKepalaSelf(p.inputKepala[i.kode], selfSkor(i))
              : (p.inputKepala[i.kode] ?? null),
        }))
        subBlok.push({ kelompok: k.kode, komponen: kd.kode, skor: rataRata(skorButir.map(b => b.skor).filter((x): x is number => x !== null)), butir: skorButir })
      }
      continue
    }

    // Komponen dinilai: per tipe.
    const komPerTipe: Partial<Record<TipePenilai, number | null>> = {}
    let terisiTotal = 0
    for (const t of tipeAktif) {
      let atas = 0
      let bawah = 0
      let berhak = false
      for (const k of kelompok) {
        const bs = butirKomp.filter(i => i.kelompok === k.kode && i.penilai.includes(t) && !diinputKepala(i.metode))
        if (!bs.length) continue
        berhak = true
        const s = skorSubBlok(bs, i => perTipe.get(i.kode)?.[t] ?? null)
        terisiTotal += s.terisi
        if (s.skor === null) continue
        atas += (s.skor / 4) * k.poin_struktural
        bawah += k.poin_struktural
      }
      if (!berhak) continue
      komPerTipe[t] = bawah > 0 ? (atas / bawah) * kd.poin : null
    }
    const nilai = gabungBobot(komPerTipe, def.bobot)
    if (typeof komPerTipe.K !== 'number') lengkap = false
    komponen.push({ kode: kd.kode, nama: kd.komponen_sop, poin: kd.poin, nilai, perTipe: komPerTipe, terisi: terisiTotal, total: butirKomp.length })
    for (const [t, v] of Object.entries(komPerTipe) as [TipePenilai, number | null][]) {
      if (typeof v !== 'number') continue
      nilaiTipe[t] = (nilaiTipe[t] ?? 0) + v
      jumlahTipe[t] = (jumlahTipe[t] ?? 0) + 1
    }
    for (const k of kelompok) {
      const bs = butirKomp.filter(i => i.kelompok === k.kode)
      if (!bs.length) continue
      const skorButir = bs.map(i => ({ kode: i.kode, skor: gabungBobot(perTipe.get(i.kode) ?? {}, def.bobot) }))
      subBlok.push({
        kelompok: k.kode, komponen: kd.kode,
        skor: skorSubBlok(bs, i => skorButir.find(b => b.kode === i.kode)!.skor).skor, butir: skorButir,
      })
    }
  }

  // Nilai 0–100 tiap tipe = komponen dinilai miliknya + komponen bersama.
  const totalBersama = komponen.filter(k => bersama(k.kode)).reduce((a, k) => a + (k.nilai ?? 0), 0)
  const komponenDinilai = komponen.filter(k => !bersama(k.kode)).length
  for (const t of tipeAktif) {
    if (nilaiTipe[t] === undefined) continue
    // Tipe yang belum mengisi semua komponen dinilai: nilainya belum utuh.
    nilaiTipe[t] = jumlahTipe[t] === komponenDinilai ? nilaiTipe[t]! + totalBersama : null
  }

  const semua = komponen.every(k => k.nilai !== null)
  return {
    kode: def.kode, nama: def.nama, bobot: def.bobot, komponen, perTipe: nilaiTipe,
    nilai: semua ? komponen.reduce((a, k) => a + k.nilai!, 0) : null, subBlok, lengkap: lengkap && semua,
  }
}

/** Lampiran modul (0–12) memakai bobot rapor Guru Qur'an di antara penilai yang mengisinya. */
export function hitungLampiran(p: {
  modul: string
  bank: BankHitung
  jawaban: JawabanHitung[]
}): LampiranHasil {
  const def = p.bank.rapor.find(r => r.kode === RAPOR_GURU)
  const bobot = def?.bobot ?? { K: 60, KO: 20, E: 0, P: 10, S: 10 }
  const butir = butirLampiran(p.bank.items, p.modul)
  const kode = new Set(butir.map(i => i.kode))
  const perTipe: Partial<Record<TipePenilai, number | null>> = {}
  for (const t of TIPE) {
    const sk = p.jawaban.filter(j => j.tipe === t && kode.has(j.itemKode) && j.lingkup.includes(p.modul)).map(j => j.skor)
    if (sk.length) perTipe[t] = (rataRata(sk)! / 4) * 12
  }
  const skor = gabungBobot(perTipe, bobot)
  return {
    kode: p.modul, skor, perTipe,
    predikat: skor === null ? null : cariPredikat(Math.round((skor / 12) * 100), p.bank.predikat),
  }
}

/** Seluruh nilai satu pegawai: rapor-rapornya, gabungan per komponen, penyesuaian, predikat. */
export function hitungPeserta(p: {
  peserta: PesertaHitung
  bank: BankHitung
  jawaban: JawabanHitung[]
  inputKepala: Record<string, number | null>
  penyesuaian: { poin: number; jumlah: number }[]
}): HasilPeserta {
  const defs = p.peserta.rapor
    .map(k => p.bank.rapor.find(r => r.kode === k))
    .filter((r): r is RaporDef => !!r)
  const rapor = defs.map(def => hitungRapor({ def, peserta: p.peserta, bank: p.bank, jawaban: p.jawaban, inputKepala: p.inputKepala }))

  // Dua rapor (jabatan + Guru Qur'an): tiap komponen = rata-rata keduanya.
  const komponen = p.bank.komponen.map(kd => {
    const xs = rapor.map(r => r.komponen.find(k => k.kode === kd.kode)?.nilai).filter((x): x is number => typeof x === 'number')
    return { kode: kd.kode, nama: kd.komponen_sop, poin: kd.poin, nilai: xs.length === rapor.length ? rataRata(xs) : null }
  })
  const subtotal = komponen.reduce((a, k) => a + (k.nilai ?? 0), 0)
  const penyesuaian = p.penyesuaian.reduce((a, x) => a + x.poin * x.jumlah, 0)
  const mentah = subtotal + penyesuaian
  const akhir = Math.round(Math.min(100, Math.max(0, mentah)))
  return {
    rapor, komponen, subtotal, penyesuaian, mentah, akhir,
    predikat: cariPredikat(akhir, p.bank.predikat),
    lengkap: rapor.length > 0 && rapor.every(r => r.lengkap) && komponen.every(k => k.nilai !== null),
    lampiran: p.peserta.lampiran.map(m => hitungLampiran({ modul: m, bank: p.bank, jawaban: p.jawaban })),
  }
}

/** Bentuk hitung dari baris pkg_peserta. */
export function pesertaHitung(p: { sapaan: string | null; rapor?: string[] | null; porsi_mengajar?: Record<string, number> | null; lampiran?: string[] | null }): PesertaHitung {
  // Urut menurut MODUL_GURU (Qur'an reguler dulu) — jsonb mengurutkan kunci menurut abjad.
  const modul = MODUL_GURU.filter(k => ((p.porsi_mengajar ?? {})[k] ?? 0) > 0)
  return { sapaan: p.sapaan, rapor: p.rapor ?? [], modul, lampiran: p.lampiran ?? [] }
}

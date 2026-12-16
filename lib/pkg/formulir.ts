import { bersama, butirLampiran, butirRapor, pesertaHitung } from './hitung'
import { adalahModul, modulPeserta } from './types'
import type { BentukFormulir, FormDasarDef, IsianDasar, PkgItem, PkgKelompok, PkgPeran, PkgPeserta, PovAtasan, RaporDef, RefleksiDef, TipePenilai } from './types'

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
  /** Nama komponen SOP untuk tampilan ("Kualitas & Kuantitas"). */
  komponen: string
  /** Kode komponen (KQ, PERILAKU, …) — untuk pilihan form dasar per komponen. */
  komponenKode: string
  /** Nama jabatan/modul bila bagian ini khusus satu peran, selain itu null. */
  peran: string | null
  /** Penugasan tempat jawaban bagian ini disimpan. */
  lingkup: string
  butir: PkgItem[]
}

/** Syarat alasan: nilai tertinggi (A) harus dibuktikan, nilai rendah (D/E) harus dijelaskan. */
export const wajibAlasan = (skor: number): boolean => skor === 4 || skor <= 1

type PesertaFormulir = Pick<PkgPeserta, 'sapaan' | 'porsi_mengajar' | 'rapor' | 'lampiran'>

/**
 * Sudut pandang atasan internal untuk satu lingkup (mis. GE → Koord. Ekstra di
 * rapor Guru Qur'an). Null bila rapornya tidak membagi atasan per sudut pandang.
 */
export function povLingkup(rapor: RaporDef[] | undefined, lingkup: string): { rapor: string; pov: PovAtasan } | null {
  for (const r of rapor ?? []) if (r.ko_pov?.[lingkup]) return { rapor: r.kode, pov: r.ko_pov[lingkup] }
  return null
}

/** Label sudut pandang yang dipakai seorang atasan untuk pegawai ini (untuk judul formulir). */
export function povPenilai(rapor: RaporDef[] | undefined, peserta: Pick<PkgPeserta, 'rapor' | 'porsi_mengajar'>, tipe: TipePenilai, lingkup: string[]): string[] {
  if (tipe !== 'KO') return []
  // Atasan yang juga memegang rapor tanpa sudut pandang (mis. Kumik atas Koord. Ekstra) tidak diberi judul ini.
  if (lingkup.some(l => (peserta.rapor ?? []).includes(l) && !povLingkup(rapor, l))) return []
  const modul = modulPeserta(peserta as PkgPeserta)
  return [...new Set(lingkup.flatMap(l => {
    const x = povLingkup(rapor, l)
    if (!x || !(peserta.rapor ?? []).includes(x.rapor)) return []
    // Lingkup modul hanya bila modul itu memang diampu (bukan lampiran).
    if (adalahModul(l) && !modul.includes(l)) return []
    return [x.pov.label]
  }))]
}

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
  /** Definisi rapor periode (untuk atasan per sudut pandang). */
  rapor?: RaporDef[]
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
        kunci, kelompok: k.kode, judul: k.nama, komponen: k.komponen_sop, komponenKode: k.komponen,
        peran: i.peran ? namaPeran.get(i.peran) ?? i.peran : null, lingkup, butir: [],
      })
    }
    bagian.get(kunci)!.butir.push(i)
  }

  for (const l of p.lingkup) {
    const pov = p.tipe === 'KO' ? povLingkup(p.rapor, l) : null
    if (ph.rapor.includes(l)) {
      for (const i of butirRapor(p.items, ph, l)) {
        if (!bolehDijawab(i, p.tipe)) continue
        if (bersama(komponenDari.get(i.kelompok) ?? '') && l !== raporPertama) continue
        // Atasan sudut pandang (koordinator unit) hanya menilai modul miliknya.
        if (pov && adalahModul(i.peran) && !pov.pov.modul.includes(i.peran!)) continue
        masuk(i, l)
      }
    } else if (adalahModul(l)) {
      const berlaku = ph.modul.includes(l) || ph.lampiran.includes(l)
      if (!berlaku) continue
      if (pov && ph.modul.includes(l) && ph.rapor.includes(pov.rapor)) {
        // Atasan sudut pandang modul (Koord. Ekstra, SDM): modulnya + butir umum rapor itu.
        for (const i of butirRapor(p.items, ph, pov.rapor)) {
          if (!bolehDijawab(i, p.tipe) || bersama(komponenDari.get(i.kelompok) ?? '')) continue
          if (adalahModul(i.peran) && !pov.pov.modul.includes(i.peran!)) continue
          masuk(i, l)
        }
        continue
      }
      // Penilai lampiran: hanya butir modul itu.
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
  peserta: Pick<PkgPeserta, 'rapor'> & Partial<Pick<PkgPeserta, 'porsi_mengajar'>>, lingkup: string[],
  rapor?: RaporDef[],
): RefleksiBerlaku[] {
  // Rapor yang dipegang penilai → lingkup tempat jawabannya disimpan.
  const pegang = new Map<string, string>()
  for (const r of peserta.rapor ?? []) if (lingkup.includes(r)) pegang.set(r, r)
  if (tipe === 'KO') {
    // Atasan sudut pandang modul (Koord. Ekstra, SDM) ikut menulis komentar rapor Guru Qur'an.
    const modul = modulPeserta({ porsi_mengajar: peserta.porsi_mengajar ?? {} })
    for (const l of lingkup) {
      const x = povLingkup(rapor, l)
      if (x && adalahModul(l) && modul.includes(l) && (peserta.rapor ?? []).includes(x.rapor) && !pegang.has(x.rapor)) pegang.set(x.rapor, l)
    }
  }
  const raporSaya = [...pegang.keys()]
  if (raporSaya.length === 0) return []
  const hasil: RefleksiBerlaku[] = []
  for (const def of defs) {
    if (BUKAN_FORMULIR.has(def.kode) || !def.pengisi.includes(tipe)) continue
    const untuk = def.untuk.trim().toLowerCase()
    if (untuk === 'semua' || untuk === 'semua pegawai') {
      hasil.push({ def, lingkup: pegang.get(raporSaya[0])! })
      continue
    }
    const daftar = def.untuk.split(/[,;]/).map(s => s.trim())
    const cocok = raporSaya.find(r => daftar.includes(r))
    if (cocok) hasil.push({ def, lingkup: pegang.get(cocok)! })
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


// ── Form dasar (peer & atasan internal) ─────────────────────────

/**
 * Lingkup tempat isian form dasar seorang penilai disimpan: rapor pertama
 * peserta yang ia pegang, atau — bagi atasan sudut pandang modul (Koord.
 * Ekstra, SDM) — lingkup modul yang diampu. Null = formulirnya hanya modul
 * lampiran, jadi form dasar tidak berlaku (tetap pertanyaan rinci).
 */
export function cakupDasar(
  rapor: RaporDef[] | undefined, peserta: Pick<PkgPeserta, 'rapor'> & Partial<Pick<PkgPeserta, 'porsi_mengajar'>>,
  tipe: TipePenilai, lingkup: string[],
): string | null {
  if (tipe !== 'P' && tipe !== 'KO' && tipe !== 'K') return null
  const milik = lingkup.find(l => (peserta.rapor ?? []).includes(l))
  if (milik) return milik
  if (tipe !== 'KO') return null
  const modul = modulPeserta({ porsi_mengajar: peserta.porsi_mengajar ?? {} })
  return lingkup.find(l => {
    const x = povLingkup(rapor, l)
    return !!x && adalahModul(l) && modul.includes(l) && (peserta.rapor ?? []).includes(x.rapor)
  }) ?? null
}

/**
 * Uraian tingkat A–E dan petunjuk "yang diamati" bagi tipe ini (atasan: rumusan
 * SOP bila ada). Petunjuk KQ peer per jenis rekan dipilih menurut rapor yang dinilai.
 */
export function tingkatDasar(def: FormDasarDef, tipe: TipePenilai, rapor?: string | null): { tingkat: FormDasarDef['tingkat']; amati: string[] } {
  // Kepala RQ memakai uraian atasan (rumusan SOP berbasis target), sama dengan atasan internal.
  if ((tipe === 'KO' || tipe === 'K') && def.tingkat_ko) return { tingkat: def.tingkat_ko, amati: def.amati_ko ?? def.amati ?? [] }
  return { tingkat: def.tingkat, amati: amatiUntuk(def.amati ?? [], rapor) }
}

/** Jenis rekan menurut rapor yang dinilai: guru Qur'an, koordinator (termasuk Humas), atau manajemen. */
const JENIS_REKAN: Record<string, string> = { GR: 'guru', KU: 'koordinator', KE: 'koordinator', HM: 'koordinator', SM: 'manajemen', KK: 'manajemen', BD: 'manajemen' }

/** Baris "Sesama <jenis>: …" yang cocok; tanpa baris berawalan "Sesama" semua baris dipakai. */
export function amatiUntuk(baris: string[], rapor?: string | null): string[] {
  const jenis = rapor ? JENIS_REKAN[rapor] : undefined
  if (!jenis || !baris.some(b => /^sesama /i.test(b))) return baris
  const cocok = baris.filter(b => b.toLowerCase().startsWith(`sesama ${jenis}`))
  return cocok.length ? cocok.map(b => b.replace(/^sesama [^:]+:\s*/i, '')).flatMap(b => b.split(/\s*•\s*/)) : baris
}

/**
 * Komentar/contoh kejadian wajib bila nilai setara A (≥ 87,5% rentang) atau
 * D/E (≤ 37,5% rentang) — tab "form dasar peer & koor".
 */
export const BATAS_KOMENTAR_DASAR = { atas: 0.875, bawah: 0.375 }
export function komentarDasarWajib(nilai: number | null, maks: number): boolean {
  return nilai !== null && (nilai >= BATAS_KOMENTAR_DASAR.atas * maks || nilai <= BATAS_KOMENTAR_DASAR.bawah * maks)
}

/** Peer boleh menyatakan "tidak cukup mengamati" untuk komponen ini (KQ & Tanggung jawab). */
export const bolehTidakMengamati = (def: FormDasarDef, tipe: TipePenilai): boolean => tipe === 'P' && !!def.boleh_kosong

/** Angka form dasar sah: 0–maks, paling banyak dua desimal. */
export function nilaiDasarSah(nilai: number, maks: number): boolean {
  return Number.isFinite(nilai) && nilai >= 0 && nilai <= maks && Math.abs(Math.round(nilai * 100) - nilai * 100) < 1e-6
}

/**
 * Bagian pertanyaan rinci yang tetap ditanyakan. Form dasar menggantikan
 * butir rapor komponen yang memilihnya; modul LAMPIRAN (mis. GE pengurus yang
 * mengajar ekstra — tidak masuk nilai) tidak punya padanan form dasar, dan
 * komponen bersama (disiplin, mutaba'ah, …) tidak ada di form dasar: keduanya
 * tetap rinci. `bentuk` satu nilai = semua komponen; peta = per komponen.
 */
export function bagianBerlaku(
  bagian: BagianFormulir[], bentuk: BentukFormulir | Record<string, BentukFormulir>, lampiran: string[],
): BagianFormulir[] {
  const pilih = (k: string) => (typeof bentuk === 'string' ? bentuk : bentuk[k] ?? 'rinci')
  return bagian.filter(b => lampiran.includes(b.lingkup) || bersama(b.komponenKode) || pilih(b.komponenKode) === 'rinci')
}

/**
 * Yang masih kurang di form dasar: komponen belum diberi angka (atau "tidak
 * cukup mengamati" yang tidak diizinkan), atau nilai ekstrem tanpa komentar.
 */
export function kekuranganDasar(
  defs: FormDasarDef[], isian: Record<string, IsianDasar | undefined>, tipe: TipePenilai,
): { kode: string; sebab: 'belum' | 'komentar' }[] {
  const kurang: { kode: string; sebab: 'belum' | 'komentar' }[] = []
  for (const d of defs) {
    const x = isian[d.komponen]
    if (!x || (x.nilai === null && !bolehTidakMengamati(d, tipe))) kurang.push({ kode: d.komponen, sebab: 'belum' })
    else if (komentarDasarWajib(x.nilai, d.maks) && !x.komentar.trim()) kurang.push({ kode: d.komponen, sebab: 'komentar' })
  }
  return kurang
}

/**
 * Ringkasan yang masih kurang sebelum sebuah formulir boleh dikirim — satu
 * kalimat siap tampil, atau null bila sudah lengkap. Dipakai tombol Kirim di
 * formulir (simpanFormulirAction) dan di daftar tugas, jadi aturan "lengkap"
 * hanya ada di satu tempat.
 */
export function pesanKekurangan(p: {
  bagian: BagianFormulir[]
  jawaban: Record<string, IsianJawaban | undefined>
  refleksi: RefleksiBerlaku[]
  jawabanRefleksi: Record<string, string | undefined>
  formDasar: FormDasarDef[]
  jawabanDasar: Record<string, IsianDasar | undefined>
  tipe: TipePenilai
}): string | null {
  const kd = kekuranganDasar(p.formDasar, p.jawabanDasar, p.tipe)
  const kurangDasar = kd.filter(k => k.sebab === 'belum').length
  const kurangKomentar = kd.length - kurangDasar
  const kurang = kekuranganFormulir(p)
  const alasan = kurang.filter(k => k.sebab === 'alasan').length
  const belum = kurang.length - alasan
  if (kd.length + kurang.length === 0) return null
  return [
    kurangDasar && `${kurangDasar} komponen form dasar belum diberi nilai`,
    kurangKomentar && `${kurangKomentar} nilai tinggi/rendah belum diberi komentar`,
    belum && `${belum} butir/refleksi belum dijawab`,
    alasan && `${alasan} jawaban A/D/E belum beralasan`,
  ].filter(Boolean).join(', ')
}

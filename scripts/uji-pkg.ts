/**
 * Uji mesin PKG model final (docs/pkg-2026/final/BOBOT_PKG_final.xlsx).
 *
 * Jalankan: npm run uji:pkg
 *
 * Contoh hitung di bawah dihitung TANGAN dari aturan di tab "bobot internal dan
 * eksternal" (bagian 4. CARA MENGHITUNG), bukan dengan kode yang sama — kalau
 * tidak, ujinya tidak membuktikan apa pun.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  butirRapor, hitungPeserta, mencakup, nilaiSpiritual, pesertaHitung, skorKepalaSelf,
  type BankHitung, type JawabanHitung, type PesertaHitung,
} from '../lib/pkg/hitung'
import { usulanDS01, usulanTH01 } from '../lib/pkg/usulan'
import { ambangPeer, butirInputPeserta, periksaKesiapan } from '../lib/pkg/kesiapan'
import { labelMenuPkg } from '../lib/pkg/menu'
import { bankHitung, rataTipe, susunRapor, tandaiKalibrasi } from '../lib/pkg/rapor'
import { kompilasiKomentar } from '../lib/pkg/kompilasi'
import { panduanGE02, panduanGQ02, panduanGQ03, panduanKR01G, panduanTF01, panduanTH02, panduanTJ02 } from '../lib/pkg/panduan'
import {
  amatiUntuk, bagianBerlaku, bolehTidakMengamati, cakupDasar, kekuranganDasar, komentarDasarWajib, kekuranganFormulir, nilaiDasarSah, refleksiBerlaku, susunFormulir, tingkatDasar, wajibAlasan,
} from '../lib/pkg/formulir'
import { bentukKomponen, bentukPenugasan } from '../lib/pkg/types'
import type {
  FormDasarDef, KomponenDef, PkgItem, PkgKelompok, PkgPenugasan, PkgPeran, PkgPeriode, PkgPeserta, RaporDef, TipePenilai,
} from '../lib/pkg/types'

let gagal = 0
function cek(nama: string, ok: boolean, rincian = '') {
  if (!ok) gagal++
  console.log(`${ok ? '✓' : '✗'} ${nama}${rincian ? ` — ${rincian}` : ''}`)
}
const dekat = (a: number | null | undefined, b: number, eps = 1e-6) => typeof a === 'number' && Math.abs(a - b) < eps

const json = JSON.parse(readFileSync(resolve(process.cwd(), 'docs/pkg-2026/bank-item-pkg-2026.json'), 'utf8'))
const metode = (m: string) => (m === 'input_kepala+self' ? 'input_kepala_self' : m)
const komponen: KomponenDef[] = json.komponen
const raporDef: RaporDef[] = json.rapor
const kelompok: PkgKelompok[] = json.kelompok.map((k: Record<string, unknown>, i: number) => ({
  ...k, periode_id: 'x', urutan: i, poin_struktural: k.poin_dalam_komponen, poin_guru: k.poin_dalam_komponen,
  komponen_sop: komponen.find(c => c.kode === k.komponen)?.komponen_sop ?? '', metode: 'dinilai', gabung_multi_peran: '-', penilai: [],
}))
const items: PkgItem[] = json.item.map((i: PkgItem, n: number) => ({ ...i, id: i.kode, periode_id: 'x', urutan: n, metode: metode(i.metode) }))
const peran: PkgPeran[] = json.peran.map((r: PkgPeran) => ({ ...r, periode_id: 'x', urutan: 0, jenis: ['GQ', 'GE', 'GN', 'GK'].includes(r.kode) ? 'mengajar' : 'jabatan', pengisi_ko: '' }))
const bank: BankHitung = { kelompok, items, komponen, rapor: raporDef, predikat: json.predikat }

// ── 1. Bank soal final ───────────────────────────────────────────
console.log('— Bank soal —')
cek('152 butir', items.length === 152, String(items.length))
cek('kode butir unik', new Set(items.map(i => i.kode)).size === items.length)
cek('komponen berjumlah 100', komponen.reduce((a, k) => a + k.poin, 0) === 100)
cek('bobot tiap rapor berjumlah 100', raporDef.every(r => Object.values(r.bobot).reduce((a, b) => a + b, 0) === 100))
cek('7 rapor: SM KK BD KU KE HM GR', raporDef.map(r => r.kode).join() === 'SM,KK,BD,KU,KE,HM,GR')
cek('rapor KU: K60 KO10 E10 P10 S10', JSON.stringify(raporDef.find(r => r.kode === 'KU')!.bobot) === JSON.stringify({ K: 60, KO: 10, E: 10, P: 10, S: 10 }))
cek('Koord. Ekstra & Guru Qur\'an tanpa eksternal', raporDef.filter(r => ['KE', 'GR'].includes(r.kode)).every(r => r.bobot.E === 0 && r.bobot.KO === 20))
cek('rubrik 5 tingkat (Amalan Yaumiyah Bendahara 4: S/Sr/K/T)', items.every(i => i.rubrik.length === (i.kode.startsWith('MYB') ? 4 : 5)))
const kodeKel = new Set(kelompok.map(k => k.kode))
cek('tiap butir menunjuk sub-blok yang ada', items.every(i => kodeKel.has(i.kelompok)))
const kodePeran = new Set(peran.map(p => p.kode))
cek('tiap butir berperan menunjuk peran yang ada', items.every(i => i.peran === null || kodePeran.has(i.peran)))
cek('Dukungan Ekstra RQ: GN01–GN05 di Kualitas Mengajar', items.filter(i => i.peran === 'GN' && i.kelompok === 'KQ_MENGAJAR').length === 5)
cek('teks Excel: KU01 "Sistem Supervisi"', items.find(i => i.kode === 'KU01')!.teks.startsWith('Sistem Supervisi'))
cek('eksternal Bendahara: kesekretariatan (EBD07) di KQ, diskusi bendahara (EBD06) di perilaku',
  items.find(i => i.kode === 'EBD07')!.kelompok === 'KQ_EKSTERNAL' && items.find(i => i.kode === 'EBD06')!.kelompok === 'PERILAKU_EKSTERNAL')
cek('beban kerja manajemen K/P/S, lainnya K saja', items.find(i => i.kode === 'KB01M')!.penilai.join() === 'K,P,S' && items.find(i => i.kode === 'KB01')!.penilai.join() === 'K')
cek('tahsin/tahfidz = input Kepala RQ + self', items.filter(i => ['TAHSIN', 'TAHFIDZ'].includes(i.kelompok)).every(i => i.metode === 'input_kepala_self'))
cek('disiplin = 90% input Kepala RQ + 10% self (penilaian.xlsx)', items.filter(i => i.kelompok === 'DISIPLIN').every(i => i.metode === 'input_kepala_self' && i.penilai.join() === 'K,S'))
const povGr = raporDef.find(r => r.kode === 'GR')!.ko_pov!
cek('atasan Guru Qur\'an: koord. unit 10, Koord. Ekstra 5, SDM 5 (= KO 20)',
  povGr.GR.bobot === 10 && povGr.GE.bobot === 5 && povGr.GN.bobot === 5 && povGr.GK.bobot === 5 && raporDef.find(r => r.kode === 'GR')!.bobot.KO === 20)

// ── 2. Pembantu hitung ───────────────────────────────────────────
console.log('— Pembantu —')
cek('90% Kepala RQ + 10% self: 4 & 2 → 3,8', dekat(skorKepalaSelf(4, 2), 3.8))
cek('hanya Kepala RQ → skornya', skorKepalaSelf(3, null) === 3 && skorKepalaSelf(null, 2) === 2 && skorKepalaSelf(null, null) === null)
cek('spiritual standar: rata 3 → 6 dari 8', dekat(nilaiSpiritual([3, 3, 3], false, 9), 6))
cek('spiritual Bendahara: 12×4=48 → 8, 12×3=36 → 6, 12×2=24 → 4, 12×1=12 → 2',
  [4, 3, 2, 1].map(s => nilaiSpiritual(Array(12).fill(s), true, 12)).join() === '8,6,4,2')
cek('spiritual Bendahara: batas 37 → 8, 25 → 6, 13 → 4',
  nilaiSpiritual([...Array(11).fill(3), 4], true, 12) === 8 && nilaiSpiritual([...Array(11).fill(2), 3], true, 12) === 6 && nilaiSpiritual([...Array(11).fill(1), 2], true, 12) === 4)

// ── 3. Contoh hitung SDM (rapor SM: K60 E20 P10 S10) ──────────────
console.log('— Contoh hitung SDM —')
/*
 * Bersama:  Disiplin 3 butir skor 3 → 9; mutaba'ah 9 butir skor 3 → 6;
 *           Tahsin K 4 + self 2 → 3,8 → 3,8; Tahfidz K 2 + self 4 → 2,2 → 2,2.  Total 21.
 * Dinilai:  K semua 4 → 72; E semua 2 → 36; P semua 3 → 54; S semua 4 → 72.
 * Nilai:    K 93, E 57, P 75, S 93 → (93×60 + 57×20 + 75×10 + 93×10) ÷ 100 = 84.
 */
const sdm: PesertaHitung = { sapaan: 'ust', rapor: ['SM'], modul: [], lampiran: [] }
function jawabSemua(p: PesertaHitung, rapor: string, skor: Partial<Record<TipePenilai, number>>, lingkup = [rapor], penilai = 'x'): JawabanHitung[] {
  const out: JawabanHitung[] = []
  for (const i of butirRapor(items, p, rapor)) {
    if (i.metode === 'input_kepala' || i.metode === 'input_kepala_self' || i.metode === 'self') continue
    for (const t of i.penilai) {
      const s = skor[t]
      if (s !== undefined) out.push({ itemKode: i.kode, tipe: t, penilai: `${t}:${penilai}`, lingkup, skor: s })
    }
  }
  return out
}
function selfBersama(p: PesertaHitung, rapor: string, spiritual: number, tahsin: number, tahfidz: number): JawabanHitung[] {
  return butirRapor(items, p, rapor).filter(i => ['SPIRITUAL', 'TAHSIN', 'TAHFIDZ'].includes(i.kelompok)).map(i => ({
    itemKode: i.kode, tipe: 'S' as TipePenilai, penilai: 'S:diri', lingkup: [rapor],
    skor: i.kelompok === 'SPIRITUAL' ? spiritual : i.kelompok === 'TAHSIN' ? tahsin : tahfidz,
  }))
}
function inputKepala(p: PesertaHitung, rapor: string, disiplin: number, tahsin: number, tahfidz: number): Record<string, number | null> {
  return Object.fromEntries(butirRapor(items, p, rapor).filter(i => i.metode === 'input_kepala' || i.metode === 'input_kepala_self')
    .map(i => [i.kode, i.kelompok === 'DISIPLIN' ? disiplin : i.kelompok === 'TAHSIN' ? tahsin : tahfidz]))
}
const jawabSdm = [...jawabSemua(sdm, 'SM', { K: 4, E: 2, P: 3, S: 4 }), ...selfBersama(sdm, 'SM', 3, 2, 4)]
const hSdm = hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm, inputKepala: inputKepala(sdm, 'SM', 3, 4, 2), penyesuaian: [] })
const rSm = hSdm.rapor[0]
cek('komponen bersama: disiplin 9, spiritual 6, tahsin 3,8, tahfidz 2,2',
  ['DISIPLIN:9', 'SPIRITUAL:6', 'TAHSIN:3.8', 'TAHFIDZ:2.2'].every(x => { const [k, v] = x.split(':'); return dekat(rSm.komponen.find(c => c.kode === k)?.nilai, Number(v)) }))
cek('nilai per penilai: K 93, E 57, P 75, S 93',
  dekat(rSm.perTipe.K, 93) && dekat(rSm.perTipe.E, 57) && dekat(rSm.perTipe.P, 75) && dekat(rSm.perTipe.S, 93),
  JSON.stringify(rSm.perTipe))
cek('eksternal: KQ dari 6 butir instrumen BPH → 18 dari 36', dekat(rSm.komponen.find(c => c.kode === 'KQ')?.perTipe.E, 18))
cek('nilai rapor = Σ(bobot × nilai penilai) ÷ 100 = 84', dekat(rSm.nilai, 84), String(rSm.nilai))
cek('nilai akhir 84 → predikat B (84–87)', hSdm.akhir === 84 && hSdm.predikat?.huruf === 'B' && hSdm.lengkap)
cek('jumlah komponen = nilai rapor', dekat(hSdm.subtotal, 84))
const tanpaE = hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm.filter(j => j.tipe !== 'E'), inputKepala: inputKepala(sdm, 'SM', 3, 4, 2), penyesuaian: [] })
cek('eksternal belum mengisi → dibagi Σ bobot yang ada (80)', dekat(tanpaE.rapor[0].nilai, (93 * 60 + 75 * 10 + 93 * 10) / 80), String(tanpaE.rapor[0].nilai))
const tanpaInput = hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm, inputKepala: {}, penyesuaian: [] })
cek('input Kepala RQ kosong → tidak lengkap, bukan nol', !tanpaInput.lengkap && tanpaInput.komponen.find(k => k.kode === 'DISIPLIN')!.nilai === null)
const tf02na = hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm, inputKepala: { ...inputKepala(sdm, 'SM', 3, 4, 2), TF01: 4, TF02: null }, penyesuaian: [] })
cek('TF02 "tidak berlaku" → tahfidz dari TF01 saja (K4 + S4 → 4)', dekat(tf02na.komponen.find(k => k.kode === 'TAHFIDZ')?.nilai, 4) && tf02na.lengkap)
cek('penyesuaian SP I (−20) dan batas 0–100',
  hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm, inputKepala: inputKepala(sdm, 'SM', 3, 4, 2), penyesuaian: [{ poin: -20, jumlah: 1 }] }).akhir === 64 &&
  hitungPeserta({ peserta: sdm, bank, jawaban: jawabSdm, inputKepala: inputKepala(sdm, 'SM', 3, 4, 2), penyesuaian: [{ poin: 40, jumlah: 1 }] }).akhir === 100)
cek('predikat SOP: 96 A, 95 A-, 88 B+, 83 B-, 79 C+, 70 C-, 60 D, 59 E',
  [[96, 'A'], [95, 'A-'], [88, 'B+'], [83, 'B-'], [79, 'C+'], [70, 'C-'], [60, 'D'], [59, 'E']].every(([n, h]) => json.predikat.find((p: { min: number; maks: number }) => (n as number) >= p.min && (n as number) <= p.maks)?.huruf === h))

// ── 4. Guru Qur'an: modul & skala ulang ───────────────────────────
console.log('— Guru Qur\'an —')
const hendra: PesertaHitung = { sapaan: 'ust', rapor: ['GR'], modul: ['GQ', 'GN'], lampiran: [] }
cek('modul GN: Dukungan Ekstra berlaku, Guru Ekstra tidak',
  butirRapor(items, hendra, 'GR').some(i => i.peran === 'GN') && !butirRapor(items, hendra, 'GR').some(i => i.peran === 'GE'))
// K: GQ semua 4, GN semua 2 → modul rata (4+2)/2 = 3 → 9 dari 12.
const jawabGuru: JawabanHitung[] = butirRapor(items, hendra, 'GR').filter(i => i.kelompok === 'KQ_MENGAJAR')
  .map(i => ({ itemKode: i.kode, tipe: 'K' as TipePenilai, penilai: 'k', lingkup: ['GR'], skor: i.peran === 'GQ' ? 4 : 2 }))
const hGuru = hitungPeserta({ peserta: hendra, bank, jawaban: jawabGuru, inputKepala: {}, penyesuaian: [] })
const kqGuru = hGuru.rapor[0].subBlok.find(s => s.kelompok === 'KQ_MENGAJAR')
cek('Kualitas Mengajar = rata-rata modul (GQ 4, GN 2 → 3)', dekat(kqGuru?.skor, 3), String(kqGuru?.skor))
// Peer tidak menilai beban kerja (KB01 = K saja): sub-blok itu dikeluarkan, sisanya diskalakan ke 36.
const peerGuru = jawabSemua(hendra, 'GR', { P: 3 }, ['GR'], 'peer1')
const hPeer = hitungPeserta({ peserta: hendra, bank, jawaban: peerGuru, inputKepala: {}, penyesuaian: [] })
cek('peer tanpa beban kerja: KQ diskalakan → 27 dari 36', dekat(hPeer.rapor[0].komponen.find(k => k.kode === 'KQ')?.perTipe.P, 27))
cek('peer dua orang dirata-rata per butir', (() => {
  const dua = [...jawabSemua(hendra, 'GR', { P: 4 }, ['GR'], 'p1'), ...jawabSemua(hendra, 'GR', { P: 2 }, ['GR'], 'p2')]
  return dekat(hitungPeserta({ peserta: hendra, bank, jawaban: dua, inputKepala: {}, penyesuaian: [] }).rapor[0].komponen.find(k => k.kode === 'PERILAKU')?.perTipe.P, 18)
})())

// ── 5. Dua rapor (Humas + Guru Qur'an) ────────────────────────────
console.log('— Dua rapor —')
const sella: PesertaHitung = { sapaan: 'usth', rapor: ['HM', 'GR'], modul: ['GQ', 'GN'], lampiran: [] }
// K menjawab sekali (lingkup HM & GR) semua 4; peer manajemen (lingkup HM) 2; peer guru (lingkup GR) 4.
const jawabSella: JawabanHitung[] = []
const sudah = new Set<string>()
for (const r of ['HM', 'GR']) for (const j of jawabSemua(sella, r, { K: 4 }, ['HM', 'GR'], 'kepala')) {
  if (!sudah.has(j.itemKode)) { sudah.add(j.itemKode); jawabSella.push(j) }
}
jawabSella.push(...jawabSemua(sella, 'HM', { P: 2 }, ['HM'], 'manajemen'), ...jawabSemua(sella, 'GR', { P: 4 }, ['GR'], 'guru'))
const hSella = hitungPeserta({ peserta: sella, bank, jawaban: jawabSella, inputKepala: {}, penyesuaian: [] })
const perilaku = (r: string) => hSella.rapor.find(x => x.kode === r)!.komponen.find(k => k.kode === 'PERILAKU')!.perTipe
cek('jawaban Kepala RQ dipakai di kedua rapor', dekat(perilaku('HM').K, 24) && dekat(perilaku('GR').K, 24))
cek('peer manajemen hanya di rapor Humas, peer guru hanya di rapor Guru', dekat(perilaku('HM').P, 12) && dekat(perilaku('GR').P, 24))
const pr = (r: string) => hSella.rapor.find(x => x.kode === r)!.komponen.find(k => k.kode === 'PERILAKU')!.nilai!
cek('komponen akhir = rata-rata kedua rapor', dekat(hSella.komponen.find(k => k.kode === 'PERILAKU')?.nilai, (pr('HM') + pr('GR')) / 2))
cek('lingkup: butir modul dari penilai modul (GN) dihitung di rapor GR',
  mencakup(['GN'], 'GR', items.find(i => i.kode === 'GN01')!, 'KQ') && !mencakup(['GN'], 'GR', items.find(i => i.kode === 'PR01')!, 'PERILAKU'))

cek('lingkup: atasan sudut pandang (GN) juga menilai butir umum rapor GR', mencakup(['GN'], 'GR', items.find(i => i.kode === 'PR01')!, 'PERILAKU', povGr))
cek('lingkup: lampiran GE tidak masuk rapor SDM', !mencakup(['GE'], 'SM', items.find(i => i.kode === 'PR01')!, 'PERILAKU'))

// ── 5b. Atasan per sudut pandang (penilaian.xlsx) ─────────────────
console.log('— Atasan per sudut pandang —')
/*
 * Guru GQ+GN+GK. Perilaku: K 4 → 24, koord. unit 2 → 12, Koord. Ekstra 0 → 0, SDM 4 → 24.
 *   (60×24 + 10×12 + 5×0 + 5×24) ÷ 80 = 21.
 * KQ mengajar: koord. unit hanya GQ, Koord. Ekstra hanya GN, SDM hanya GK.
 */
const guru3: PesertaHitung = { sapaan: 'ust', rapor: ['GR'], modul: ['GQ', 'GN', 'GK'], lampiran: [] }
const semuaKO = (lingkup: string, skor: number, nama: string) => jawabSemua(guru3, 'GR', { KO: skor }, [lingkup], nama)
  .filter(j => { const i = items.find(x => x.kode === j.itemKode)!; return !i.peran || i.peran === povGr[lingkup].modul[0] })
const jawab3 = [...jawabSemua(guru3, 'GR', { K: 4 }, ['GR'], 'kepala'), ...semuaKO('GR', 2, 'koor'), ...semuaKO('GN', 0, 'ekstra'), ...semuaKO('GK', 4, 'sdm')]
const rPov = hitungPeserta({ peserta: guru3, bank, jawaban: jawab3, inputKepala: {}, penyesuaian: [] }).rapor[0]
const prPov = rPov.komponen.find(k => k.kode === 'PERILAKU')!
cek('perilaku = (60×24 + 10×12 + 5×0 + 5×24) ÷ 80 = 21', dekat(prPov.nilai, 21), String(prPov.nilai))
cek('tampilan atasan = rata-rata berbobot sudut pandang (10×12 + 5×0 + 5×24) ÷ 20 = 12', dekat(prPov.perTipe.KO, 12), String(prPov.perTipe.KO))
const salahModul = [...jawab3, ...jawabSemua(guru3, 'GR', { KO: 0 }, ['GR'], 'koor').filter(j => items.find(x => x.kode === j.itemKode)!.peran === 'GK')]
cek('jawaban koord. unit pada modul gukar diabaikan (bukan sudut pandangnya)',
  dekat(hitungPeserta({ peserta: guru3, bank, jawaban: salahModul, inputKepala: {}, penyesuaian: [] }).rapor[0].komponen.find(k => k.kode === 'KQ')!.nilai, rPov.komponen.find(k => k.kode === 'KQ')!.nilai!))
const tanpaSdm = hitungPeserta({ peserta: guru3, bank, jawaban: jawab3.filter(j => !j.penilai.endsWith('sdm')), inputKepala: {}, penyesuaian: [] }).rapor[0]
cek('SDM belum mengisi → dibagi Σ bobot yang ada (75)', dekat(tanpaSdm.komponen.find(k => k.kode === 'PERILAKU')!.nilai, (60 * 24 + 10 * 12) / 75))
const ikDs = { DS01: 4, DS02: 4, DS03: 4 }
const dsSelf: JawabanHitung[] = ['DS01', 'DS02', 'DS03'].map(k => ({ itemKode: k, tipe: 'S' as TipePenilai, penilai: 's', lingkup: ['GR'], skor: 0 }))
const ds = (j: JawabanHitung[]) => hitungPeserta({ peserta: guru3, bank, jawaban: j, inputKepala: ikDs, penyesuaian: [] }).rapor[0].komponen.find(k => k.kode === 'DISIPLIN')!.nilai
cek('disiplin: Kepala 4 + self 0 → 3,6 → 10,8 dari 12; tanpa self → 12', dekat(ds(dsSelf), 10.8) && dekat(ds([]), 12))

// ── 5c. Form dasar peer & atasan (tab "form dasar peer & koor") ───
console.log('— Form dasar —')
const fd: FormDasarDef[] = json.form_dasar
const komponenItem = (kode: string) => kelompok.find(k => k.kode === items.find(i => i.kode === kode)!.kelompok)!.komponen
const fariz0 = (): PesertaHitung => ({ sapaan: 'ust', rapor: ['SM'], modul: [], lampiran: ['GE'] })
cek('form dasar: 5 komponen dinilai, rentang = poin komponen',
  fd.map(d => `${d.komponen}/${d.maks}`).join() === 'KQ/36,PERILAKU/24,INISIATIF/4,KERJASAMA/4,TANGGUNG_JAWAB/4'
  && fd.every(d => d.maks === komponen.find(k => k.kode === d.komponen)!.poin))
cek('form dasar: tingkat A–E = maks, ¾, ½, ¼, 0', fd.every(d => d.tingkat.map(t => t.nilai).join() === [1, 0.75, 0.5, 0.25, 0].map(x => x * d.maks).join()))
const kqFd = fd.find(d => d.komponen === 'KQ')!
cek('KQ: uraian peer & uraian atasan (rumusan SOP) berbeda',
  !!kqFd.tingkat_ko && tingkatDasar(kqFd, 'KO').tingkat[0].deskriptor.includes('125%') && !tingkatDasar(kqFd, 'P').tingkat[0].deskriptor.includes('125%'))
cek('angka sah: 3,5 dari 4 ya; 4,5 dan 3,333 tidak', nilaiDasarSah(3.5, 4) && !nilaiDasarSah(4.5, 4) && !nilaiDasarSah(3.333, 4) && nilaiDasarSah(30, 36))
const isi = (nilai: number | null, komentar = '') => ({ nilai, komentar })
const kd = (x: Parameters<typeof kekuranganDasar>[1], t: TipePenilai = 'P') => kekuranganDasar(fd, x, t).map(k => `${k.kode}:${k.sebab}`).join()
cek('kekurangan form dasar = komponen belum diberi angka', kd({ KQ: isi(30), PERILAKU: isi(20) }) === 'INISIATIF:belum,KERJASAMA:belum,TANGGUNG_JAWAB:belum')
cek('tidak cukup mengamati: peer boleh di KQ & Tanggung jawab saja; atasan tidak',
  fd.filter(d => bolehTidakMengamati(d, 'P')).map(d => d.komponen).join() === 'KQ,TANGGUNG_JAWAB' && !fd.some(d => bolehTidakMengamati(d, 'KO'))
  && kd({ KQ: isi(null), PERILAKU: isi(null), INISIATIF: isi(3), KERJASAMA: isi(3), TANGGUNG_JAWAB: isi(null) }) === 'PERILAKU:belum'
  && kd({ KQ: isi(null), PERILAKU: isi(20), INISIATIF: isi(3), KERJASAMA: isi(3), TANGGUNG_JAWAB: isi(3) }, 'KO') === 'KQ:belum')
cek('komentar wajib bila ≥ 87,5% atau ≤ 37,5% rentang (KQ ≥ 31,5 / ≤ 13,5; 4-poin ≥ 3,5 / ≤ 1,5)',
  komentarDasarWajib(31.5, 36) && !komentarDasarWajib(31, 36) && komentarDasarWajib(13.5, 36) && !komentarDasarWajib(14, 36)
  && komentarDasarWajib(3.5, 4) && !komentarDasarWajib(3, 4) && komentarDasarWajib(1.5, 4) && !komentarDasarWajib(null, 4)
  && kd({ KQ: isi(36), PERILAKU: isi(20), INISIATIF: isi(1, 'pasif di rapat'), KERJASAMA: isi(3), TANGGUNG_JAWAB: isi(3) }) === 'KQ:komentar')
cek('petunjuk KQ peer per jenis rekan (guru / koordinator / manajemen)',
  tingkatDasar(kqFd, 'P', 'GR').amati.some(a => a.includes('halaqah')) && !tingkatDasar(kqFd, 'P', 'GR').amati.some(a => /munaqosyah/.test(a) && /agenda bersama/.test(a))
  && tingkatDasar(kqFd, 'P', 'KU').amati.some(a => a.includes('agenda bersama')) && tingkatDasar(kqFd, 'P', 'SM').amati.some(a => a.includes('menagih'))
  && amatiUntuk(['a', 'b']).length === 2)
cek('nasihat kejujuran ada di layar pembuka', /JUJUR/.test(json.teks?.nasihat ?? '') && /objektif/.test(json.teks.nasihat))
cek('bentuk: peer selalu dasar; atasan & Kepala RQ pilih (bawaan rinci); self & eksternal selalu rinci',
  bentukPenugasan({ tipe: 'P', bentuk: 'rinci' }) === 'dasar' && bentukPenugasan({ tipe: 'KO', bentuk: null }) === 'rinci'
  && bentukPenugasan({ tipe: 'KO', bentuk: 'dasar' }) === 'dasar' && bentukPenugasan({ tipe: 'K', bentuk: 'dasar' }) === 'dasar'
  && bentukPenugasan({ tipe: 'K', bentuk: null }) === 'rinci' && bentukPenugasan({ tipe: 'S', bentuk: 'dasar' }) === 'rinci' && bentukPenugasan({ tipe: 'E', bentuk: 'dasar' }) === 'rinci')
cek('Kepala RQ form dasar: uraian KQ versi atasan (rumusan SOP), tanpa "tidak cukup mengamati"',
  tingkatDasar(kqFd, 'K').tingkat[0].deskriptor.includes('125%') && !fd.some(d => bolehTidakMengamati(d, 'K')))

const isiDasar = (nilai: Record<string, number>, lingkup: string[], penilai: string, tipe: TipePenilai = 'P'): JawabanHitung[] =>
  Object.entries(nilai).map(([k, v]) => ({ itemKode: '', dasar: k, tipe, penilai, lingkup, skor: v }))
const penuh = (kq: number, pr: number, x: number) => ({ KQ: kq, PERILAKU: pr, INISIATIF: x, KERJASAMA: x, TANGGUNG_JAWAB: x })
const kepalaGr = jawabSemua(guru3, 'GR', { K: 4 }, ['GR'], 'kepala')
const rDasar = (j: JawabanHitung[]) => hitungPeserta({ peserta: guru3, bank, jawaban: j, inputKepala: {}, penyesuaian: [] }).rapor[0]
const komp = (r: ReturnType<typeof rDasar>, k: string) => r.komponen.find(x => x.kode === k)!
const r2peer = rDasar([...kepalaGr, ...isiDasar(penuh(30, 20, 3), ['GR'], 'p1'), ...isiDasar(penuh(18, 12, 2), ['GR'], 'p2')])
cek('dua peer form dasar: perilaku peer = (20 + 12) ÷ 2 = 16', dekat(komp(r2peer, 'PERILAKU').perTipe.P, 16), String(komp(r2peer, 'PERILAKU').perTipe.P))
cek('rapor: perilaku = (60×24 + 10×16) ÷ 70', dekat(komp(r2peer, 'PERILAKU').nilai, (60 * 24 + 10 * 16) / 70))
cek('peer form dasar punya nilai 0–100 utuh (72 isian + komponen bersama)', typeof r2peer.perTipe.P === 'number')
const pRinci = jawabSemua(guru3, 'GR', { P: 2 }, ['GR'], 'p3').filter(j => komponenItem(j.itemKode) === 'PERILAKU')
const rCampur = rDasar([...kepalaGr, ...isiDasar({ PERILAKU: 24 }, ['GR'], 'p1'), ...pRinci])
cek('peer dasar 24 + peer rinci (semua C → 12): rata per orang = 18', dekat(komp(rCampur, 'PERILAKU').perTipe.P, 18), String(komp(rCampur, 'PERILAKU').perTipe.P))
cek('angka di atas rentang dipotong ke poin', dekat(komp(rDasar([...kepalaGr, ...isiDasar({ INISIATIF: 9 }, ['GR'], 'p1')]), 'INISIATIF').perTipe.P, 4))
const rKoDasar = rDasar([...kepalaGr, ...isiDasar(penuh(36, 0, 4), ['GN'], 'ekstra', 'KO'), ...isiDasar(penuh(36, 24, 4), ['GE'], 'bukan', 'KO')])
cek('atasan Koord. Ekstra form dasar (lingkup GN) masuk slot sudut pandangnya: perilaku (60×24 + 5×0) ÷ 65',
  dekat(komp(rKoDasar, 'PERILAKU').nilai, (60 * 24) / 65), String(komp(rKoDasar, 'PERILAKU').nilai))
cek('form dasar lingkup modul yang tidak diampu (GE) diabaikan', dekat(komp(rKoDasar, 'PERILAKU').perTipe.KO, 0))
// Butir baru Excel 14 Des 2026.
const kodeRapor = (r: string, p: PesertaHitung = guru3) => butirRapor(items, p, r).map(i => i.kode)
const manajer: PesertaHitung = { sapaan: 'ust', rapor: ['SM'], modul: [], lampiran: [] }
cek('Guru Qur\'an: KR01G & Y01G menggantikan KR01 & Y01; Y05 & DS04 & DS05 ada',
  ['KR01G', 'Y01G', 'Y05', 'DS04', 'DS05'].every(k => kodeRapor('GR').includes(k)) && !kodeRapor('GR').includes('KR01') && !kodeRapor('GR').includes('Y01'))
cek('rapor jabatan: KR01, Y01, Y05, DS05; tanpa KR01G, Y01G, DS04',
  ['KR01', 'Y01', 'Y05', 'DS05'].every(k => kodeRapor('SM', manajer).includes(k)) && !['KR01G', 'Y01G', 'DS04'].some(k => kodeRapor('SM', manajer).includes(k)))
const disGuru = (ik: Record<string, number | null>) => hitungPeserta({ peserta: guru3, bank, jawaban: [], inputKepala: ik, penyesuaian: [] }).rapor[0].komponen.find(k => k.kode === 'DISIPLIN')!.nilai
cek('disiplin guru 5 butir × 2,4: semua A kecuali DS05 = C → (4+4+4+4+2)/5 × 3 = 10,8',
  dekat(disGuru({ DS01: 4, DS02: 4, DS03: 4, DS04: 4, DS05: 2 }), 10.8))
cek('DS04 "tidak berlaku" (tak pernah izin terencana) → diskalakan dari 4 butir: (4+4+4+2)/4 × 3 = 10,5',
  dekat(disGuru({ DS01: 4, DS02: 4, DS03: 4, DS04: null, DS05: 2 }), 10.5))
// GQ07 & GQ08 (notulen rapat, 14 Des 2026): blok Qur'an reguler 8 × 1,5 — total tetap 12 & 100.
const gq = items.filter(i => i.peran === 'GQ').map(i => i.kode)
cek('blok Qur\'an reguler: 8 butir GQ01–GQ08', gq.join() === 'GQ01,GQ02,GQ03,GQ04,GQ05,GQ06,GQ07,GQ08')
const kqK = (p: PesertaHitung, ubah: Record<string, number> = {}) => hitungPeserta({
  peserta: p, bank, inputKepala: {}, penyesuaian: [],
  jawaban: jawabSemua(p, 'GR', { K: 4 }, ['GR'], 'kepala').map(j => j.itemKode in ubah ? { ...j, skor: ubah[j.itemKode] } : j),
}).rapor[0].komponen.find(k => k.kode === 'KQ')!.nilai
const guru2: PesertaHitung = { sapaan: 'ust', rapor: ['GR'], modul: ['GQ', 'GK'], lampiran: [] }
cek('semua A → KQ tetap 36 (maksimum tidak berubah)', dekat(kqK(guru3), 36) && dekat(kqK(guru2), 36))
cek('GQ07 = E, guru 3 modul: Qur\'an 3,5 → kualitas mengajar 11,5 dari 12 → KQ turun 0,5',
  dekat(kqK(guru3, { GQ07: 0 }), 35.5), String(kqK(guru3, { GQ07: 0 })))
cek('GQ08 = E, guru 2 modul (Qur\'an + gukar): KQ turun 0,75', dekat(kqK(guru2, { GQ08: 0 }), 35.25), String(kqK(guru2, { GQ08: 0 })))
cek('GQ07 & GQ08 = E bersama, guru 3 modul: turun 1 (masing-masing 1,5 ÷ 3 modul)', dekat(kqK(guru3, { GQ07: 0, GQ08: 0 }), 35))
const komp100 = bank.komponen.reduce((a, k) => a + k.poin, 0)
cek('jumlah poin komponen tetap 100', komp100 === 100, String(komp100))
const rKDasar = rDasar([...isiDasar(penuh(27, 18, 3), ['GR'], 'kepala', 'K'), ...isiDasar(penuh(36, 24, 4), ['GR'], 'p1')])
cek('Kepala RQ form dasar masuk slot K: perilaku (60×18 + 10×24) ÷ 70', dekat(komp(rKDasar, 'PERILAKU').nilai, (60 * 18 + 10 * 24) / 70) && dekat(komp(rKDasar, 'PERILAKU').perTipe.K, 18))
// Satu orang mencampur: KQ rinci (semua B), Perilaku form dasar 12.
const kepalaKqRinci = jawabSemua(guru3, 'GR', { K: 3 }, ['GR'], 'kepala').filter(j => komponenItem(j.itemKode) === 'KQ')
const rCampurK = rDasar([...kepalaKqRinci, ...isiDasar({ PERILAKU: 12, INISIATIF: 4, KERJASAMA: 4, TANGGUNG_JAWAB: 4 }, ['GR'], 'kepala', 'K')])
cek('campur dalam satu formulir Kepala RQ: KQ dari rinci (B → 27), Perilaku dari form dasar (12)',
  dekat(komp(rCampurK, 'KQ').perTipe.K, 27) && dekat(komp(rCampurK, 'PERILAKU').perTipe.K, 12) && typeof rCampurK.perTipe.K === 'number')
cek('form dasar tidak mengubah lampiran', hitungPeserta({ peserta: fariz0(), bank, jawaban: [...isiDasar(penuh(36, 24, 4), ['SM'], 'p1')], inputKepala: {}, penyesuaian: [] }).lampiran[0].skor === null)

// ── 6. Lampiran ekstra ────────────────────────────────────────────
console.log('— Lampiran —')
const fariz: PesertaHitung = { sapaan: 'ust', rapor: ['SM'], modul: [], lampiran: ['GE'] }
const jawabGe: JawabanHitung[] = items.filter(i => i.peran === 'GE').flatMap(i => [
  { itemKode: i.kode, tipe: 'KO' as TipePenilai, penilai: 'ko', lingkup: ['GE'], skor: 4 },
  { itemKode: i.kode, tipe: 'S' as TipePenilai, penilai: 's', lingkup: ['SM', 'GE'], skor: 2 },
])
const hFariz = hitungPeserta({ peserta: fariz, bank, jawaban: [...jawabSdm, ...jawabGe], inputKepala: inputKepala(sdm, 'SM', 3, 4, 2), penyesuaian: [] })
cek('lampiran GE: (12×20 + 6×10) ÷ 30 = 10', dekat(hFariz.lampiran[0]?.skor, 10), String(hFariz.lampiran[0]?.skor))
cek('lampiran tidak mengubah nilai rapor SDM', hFariz.akhir === hSdm.akhir)

// ── 7. Formulir penilai ───────────────────────────────────────────
console.log('— Formulir —')
const pSella = { sapaan: 'usth', rapor: ['HM', 'GR'], porsi_mengajar: { GQ: 1, GN: 1 }, lampiran: [] as string[] }
const form = (peserta: typeof pSella, tipe: TipePenilai, lingkup: string[]) => susunFormulir({ kelompok, items, peran, peserta, tipe, lingkup })
const butir = (b: ReturnType<typeof form>) => b.flatMap(x => x.butir)
const diri = form(pSella, 'S', ['HM', 'GR'])
cek('self dua rapor: tiap butir sekali saja', butir(diri).length === new Set(butir(diri).map(i => i.id)).size)
cek('self: mutaba\'ah akhwat (MY01b) di lingkup rapor pertama', diri.some(b => b.kelompok === 'SPIRITUAL' && b.lingkup === 'HM') && butir(diri).some(i => i.kode === 'MY01b') && !butir(diri).some(i => i.kode === 'MY01'))
cek('self: tahsin/tahfidz (10% self) ditanyakan', butir(diri).some(i => i.kode === 'TH01') && butir(diri).some(i => i.kode === 'TF02'))
cek('self: butir Humas, GQ, dan Dukungan Ekstra ada', ['HM01', 'GQ01', 'GN01'].every(k => butir(diri).some(i => i.kode === k)))
const kepalaF = form(pSella, 'K', ['HM', 'GR'])
cek('Kepala RQ: tanpa mutaba\'ah, tahsin/tahfidz, disiplin (diinput di halaman Input)', !butir(kepalaF).some(i => ['SPIRITUAL', 'TAHSIN', 'TAHFIDZ', 'DISIPLIN'].includes(i.kelompok)))
cek('Kepala RQ: tanpa butir eksternal', !butir(kepalaF).some(i => i.metode === 'eksternal'))
const eksF = form(pSella, 'E', ['HM'])
cek('BPH Humas: 9 butir EHM + 8 inisiatif/kerjasama/tanggung jawab', butir(eksF).length === 17 && butir(eksF).filter(i => i.kode.startsWith('EHM')).length === 9)
cek('tanpa definisi rapor (model lama): penilai modul hanya butir modulnya', butir(form(pSella, 'KO', ['GN'])).map(i => i.kode).join() === 'GN01,GN02,GN03,GN04,GN05')
const pSella3 = { ...pSella, porsi_mengajar: { GQ: 1, GN: 1, GK: 1 } as Record<string, number> }
const formPov = (lingkup: string[], peserta: Omit<typeof pSella3, 'porsi_mengajar'> & { porsi_mengajar: Record<string, number> } = pSella3) => butir(susunFormulir({ kelompok, items, peran, peserta, tipe: 'KO', lingkup, rapor: raporDef }))
const koEkstra = formPov(['GN'])
cek('Koord. Ekstra: Dukungan Ekstra + butir umum (perilaku, inisiatif, kerjasama, tanggung jawab, karya, yayasan)',
  ['GN01', 'PR01', 'IN01', 'KS01', 'TJ01', 'KR01G', 'Y01G', 'Y05'].every(k => koEkstra.some(i => i.kode === k)))
cek('Koord. Ekstra: tanpa modul lain, beban kerja, butir Humas, disiplin',
  !koEkstra.some(i => ['GQ', 'GK', 'HM'].includes(i.peran ?? '') || ['KQ_BEBAN', 'DISIPLIN'].includes(i.kelompok)))
cek('SDM (lingkup GK): modul gukar + butir umum', formPov(['GK']).some(i => i.kode === 'GK01') && formPov(['GK']).some(i => i.kode === 'PR01') && !formPov(['GK']).some(i => i.peran === 'GN'))
cek('koordinator unit (lingkup GR): Qur\'an reguler saja, tanpa GN/GK', formPov(['GR']).some(i => i.kode === 'GQ01') && !formPov(['GR']).some(i => ['GN', 'GK'].includes(i.peran ?? '')))
cek('form dasar disimpan di: peer → rapor pertama (HM); Koord. Ekstra → lingkup GN',
  cakupDasar(raporDef, pSella3, 'P', ['HM', 'GR']) === 'HM' && cakupDasar(raporDef, pSella3, 'KO', ['GN']) === 'GN')
const pNisa = { sapaan: 'usth', rapor: ['KE'], porsi_mengajar: { GQ: 1, GK: 1 } as Record<string, number>, lampiran: ['GE'] }
const formKumik = susunFormulir({ kelompok, items, peran, peserta: pNisa, tipe: 'KO', lingkup: ['KE', 'GE'], rapor: raporDef })
const tetap = bagianBerlaku(formKumik, 'dasar', pNisa.lampiran)
cek('form dasar: butir rapor diganti, modul lampiran GE tetap rinci (Kumik → Nisa)',
  tetap.length > 0 && tetap.every(b => b.lingkup === 'GE') && bagianBerlaku(formKumik, 'rinci', pNisa.lampiran).length === formKumik.length)
const pilihCampur = { KQ: 'rinci', PERILAKU: 'dasar', INISIATIF: 'dasar', KERJASAMA: 'rinci', TANGGUNG_JAWAB: 'dasar' } as const
const campur = bagianBerlaku(formKumik, pilihCampur, pNisa.lampiran)
cek('per komponen: Perilaku/Inisiatif/TJ form dasar → bagiannya hilang; KQ & Kerjasama rinci tetap; lampiran GE tetap',
  !campur.some(b => ['PERILAKU', 'INISIATIF', 'TANGGUNG_JAWAB'].includes(b.komponenKode) && b.lingkup !== 'GE')
  && campur.some(b => b.komponenKode === 'KQ' && b.lingkup === 'KE') && campur.some(b => b.komponenKode === 'KERJASAMA')
  && campur.some(b => b.lingkup === 'GE'))
cek('bentuk per komponen: pilihan menang atas bawaan; peer selalu dasar; self selalu rinci',
  bentukKomponen({ tipe: 'KO', bentuk: null, bentuk_komponen: { PERILAKU: 'dasar' } }, 'PERILAKU') === 'dasar'
  && bentukKomponen({ tipe: 'KO', bentuk: null, bentuk_komponen: { PERILAKU: 'dasar' } }, 'KQ') === 'rinci'
  && bentukKomponen({ tipe: 'K', bentuk: 'dasar', bentuk_komponen: { KQ: 'rinci' } }, 'KQ') === 'rinci'
  && bentukKomponen({ tipe: 'K', bentuk: 'dasar', bentuk_komponen: { KQ: 'rinci' } }, 'PERILAKU') === 'dasar'
  && bentukKomponen({ tipe: 'P', bentuk: null, bentuk_komponen: { KQ: 'rinci' } }, 'KQ') === 'dasar'
  && bentukKomponen({ tipe: 'S', bentuk: null, bentuk_komponen: { KQ: 'dasar' } }, 'KQ') === 'rinci')
cek('form dasar tidak berlaku: penilai lampiran, self',
  cakupDasar(raporDef, { rapor: ['SM'], porsi_mengajar: {} }, 'KO', ['GE']) === null
  && cakupDasar(raporDef, pSella3, 'S', ['HM', 'GR']) === null)
cek('form dasar Kepala RQ disimpan di rapor pertama (HM)', cakupDasar(raporDef, pSella3, 'K', ['HM', 'GR']) === 'HM')
cek('lampiran (bukan modul rapor): tetap hanya butir modulnya', formPov(['GE'], { ...pSella3, rapor: ['SM'], porsi_mengajar: {}, lampiran: ['GE'] }).every(i => i.peran === 'GE'))
cek('self: disiplin ditanyakan (10% self)', butir(diri).some(i => i.kode === 'DS01'))
const peerGr = form(pSella, 'P', ['GR'])
cek('peer guru: tanpa butir Humas & tanpa beban kerja', !butir(peerGr).some(i => i.peran === 'HM' || i.kelompok === 'KQ_BEBAN') && butir(peerGr).some(i => i.kode === 'GQ04'))
cek('sapaan kosong: kedua varian mutaba\'ah hilang', (() => { const b = butir(form({ ...pSella, sapaan: null as unknown as string }, 'S', ['HM', 'GR'])); return !b.some(i => i.kode === 'MY01' || i.kode === 'MY01b') })())

const defs = json.refleksi
const rf = (tipe: TipePenilai, lingkup: string[], rapor = pSella.rapor) => refleksiBerlaku(defs, tipe, { rapor }, lingkup).map(r => `${r.def.kode}@${r.lingkup}`).join()
cek('refleksi self: RF03, RF04 di rapor pertama; RF05 (keberatan) tidak', rf('S', ['HM', 'GR']) === 'RF03@HM,RF04@HM')
cek('refleksi eksternal BPH Humas: RF02@HM', rf('E', ['HM']) === 'RF02@HM')
cek('refleksi peer: RF01A–C', rf('P', ['GR']) === 'RF01A@GR,RF01B@GR,RF01C@GR')
cek('tanpa definisi rapor: penilai satu modul tanpa refleksi', rf('KO', ['GN']) === '')
cek('Koord. Ekstra sudut pandang: menulis RF01A–C, tersimpan di lingkup GN',
  refleksiBerlaku(defs, 'KO', pSella3, ['GN'], raporDef).map(r => `${r.def.kode}@${r.lingkup}`).join() === 'RF01A@GN,RF01B@GN,RF01C@GN')

cek('alasan wajib untuk A, D, E saja', [4, 3, 2, 1, 0].map(wajibAlasan).join() === 'true,false,false,true,true')
const butirPeer = butir(peerGr)
const jwb = (skor: number, alasan = '') => Object.fromEntries(butirPeer.map(i => [i.id, { skor, alasan }]))
const kurangDari = (j: Record<string, { skor: number | null; alasan: string }>, jr: Record<string, string> = {}) =>
  kekuranganFormulir({ bagian: peerGr, jawaban: j, refleksi: refleksiBerlaku(defs, 'P', pSella, ['GR']), jawabanRefleksi: jr })
cek('kosong: semua butir + refleksi wajib kurang', kurangDari({}).length === butirPeer.length + 2)
cek('semua B + refleksi: lengkap', kurangDari(jwb(3), { RF01A: 'ok', RF01B: 'ok' }).length === 0)
cek('semua A tanpa alasan: kurang alasan', kurangDari(jwb(4), { RF01A: 'ok', RF01B: 'ok' }).length === butirPeer.length)

// ── 8. Kesiapan ───────────────────────────────────────────────────
console.log('— Kesiapan —')
const mk = (o: Partial<PkgPeserta>): PkgPeserta => ({
  id: 'p1', periode_id: 'x', pegawai_jenis: 'teacher', pegawai_id: 't1', user_id: null, nama: 'Fulan', sapaan: 'ust',
  rapor: ['GR'], porsi_mengajar: { GQ: 1 }, lampiran: [], jabatan: [], status: 'aktif', catatan: '', ...o,
})
const tg = (tipe: TipePenilai, lingkup: string, n = 0): PkgPenugasan => ({
  id: `${tipe}${lingkup}${n}`, periode_id: 'x', peserta_id: 'p1', penilai_jenis: 'user', penilai_id: `u${n}`, tipe, lingkup, status: 'belum', dikirim_at: null,
})
const ks = (pes: PkgPeserta, pen: PkgPenugasan[]) => periksaKesiapan({ peserta: [pes], penugasan: pen, items, peran, rapor: raporDef, inputKepala: [] })[0]
const dasarGr = [tg('K', 'GR'), tg('S', 'GR'), tg('KO', 'GR')]
cek('guru lengkap K/S/KO: tanpa masalah', ks(mk({}), dasarGr).masalah.length === 0, ks(mk({}), dasarGr).masalah.join('; '))
cek('rapor SDM tanpa eksternal: masalah', ks(mk({ rapor: ['SM'], porsi_mengajar: {} }), [tg('K', 'SM'), tg('S', 'SM')]).masalah.some(m => m.includes('eksternal')))
cek('Guru Ekstra + Dukungan Ekstra bersamaan: masalah', ks(mk({ porsi_mengajar: { GQ: 1, GE: 1, GN: 1 } }), dasarGr).masalah.some(m => m.includes('bersamaan')))
cek('rapor kosong: masalah', ks(mk({ rapor: [] }), []).masalah.some(m => m.includes('Rapor belum')))
cek('butir input Kepala RQ guru = 9 (disiplin 5 + tahsin 2 + tahfidz 2)', butirInputPeserta(items, mk({})).length === 9)
const inputBd = butirInputPeserta(items, mk({ rapor: ['BD'], porsi_mengajar: {} })).map(i => i.kode).filter(k => /^T[HF]/.test(k)).join()
cek('butir tahsin/tahfidz Bendahara: TH01B & TF01B saja', inputBd === 'TH01B,TF01B', inputBd)
cek('pesertaHitung membaca modul dari porsi_mengajar', pesertaHitung(mk({ porsi_mengajar: { GQ: 1, GN: 1 } })).modul.join() === 'GQ,GN')

// ── 9. Usulan & menu ──────────────────────────────────────────────
console.log('— Usulan & menu —')
cek('DS01 Jan–Nov: 200=A 201=B 300=B 301=C 400=C 401=D 500=D 501=E',
  [200, 201, 300, 301, 400, 401, 500, 501].map(m => usulanDS01(m, 11).skor).join() === '4,3,3,2,2,1,1,0')
const th = (k: string[], s: string[] = []) => usulanTH01(k.map(name => ({ name })), s).skor
cek('TH01: kosong E, 1 D, 2 C, 3–4 B, 5 A', usulanTH01(null, null).skor === 0 && th(['a']) === 1 && th(['a', 'b']) === 2 && th(['a', 'b', 'c', 'd']) === 3 && th(['a', 'b', 'c', 'd', 'e']) === 4)
cek('TH01: UMMI tidak dihitung, sanad langsung A', th(['Sertifikat UMMI']) === 0 && th([], ['Sanad Hafs']) === 4)
const per = (tahun: number, status: PkgPeriode['status'], finalAt: string | null = null): PkgPeriode => ({
  id: String(tahun), tahun, nama: `PKG ${tahun}`, versi_bank: '', mulai: '', selesai: '', status, buka_isi: null, tutup_isi: null,
  tutup_ko: null, cutoff_data: null, konfigurasi: {}, final_at: finalAt,
})
const kini = new Date('2027-03-01T00:00:00Z')
cek('menu: periode berjalan → nama periode', labelMenuPkg([per(2027, 'draft'), per(2026, 'final', '2026-12-31T00:00:00Z')], kini) === 'PKG 2027')
cek('menu: final > 90 hari → hilang', labelMenuPkg([per(2026, 'final', '2026-11-01T00:00:00Z')], kini) === null)

// ── 10. Rapor & kalibrasi ─────────────────────────────────────────
console.log('— Rapor —')
const konfigurasi = { rapor: raporDef, komponen, predikat: json.predikat, penyesuaian: json.penyesuaian, refleksi: json.refleksi, modul_guru: json.modul_guru }
const periodeRapor = { nama: 'PKG 2026', tahun: 2026, mulai: '2026-01-01', selesai: '2026-12-31', konfigurasi }
cek('bankHitung dari konfigurasi periode', bankHitung(periodeRapor, kelompok, items).rapor.length === 7)
const pesSdm = mk({ rapor: ['SM'], porsi_mengajar: {}, lampiran: ['GE'] })
const rapor = (o: { peer?: number; ditugaskan?: number; jawaban?: JawabanHitung[] } = {}) => susunRapor({
  periode: periodeRapor, peserta: pesSdm, kelompok, items, peran,
  jawaban: o.jawaban ?? [...jawabSdm, ...jawabGe], inputKepala: inputKepala(sdm, 'SM', 3, 4, 2),
  penyesuaian: [{ id: 'z', periode_id: 'x', peserta_id: 'p1', kode: 'PH_UNIT', jumlah: 1, catatan: '' }],
  refleksi: [{ kode: 'RF01', tipe: 'P', teks: 'Rajin' }, { kode: 'RF01', tipe: 'K', teks: 'Tepat waktu' }], peerTerkirim: o.peer ?? 3, peerDitugaskan: o.ditugaskan,
})
const r3 = rapor()
cek('rapor: 84 + penghargaan 10 = 94 → A-', r3.akhir === 94 && r3.predikat?.huruf === 'A-', `${r3.akhir} ${r3.predikat?.huruf}`)
cek('rapor: satu bagian SDM dengan bobot K/E/P/S', r3.rapor.length === 1 && Object.keys(r3.rapor[0].bobot).join() === 'K,E,P,S')
cek('rapor: lampiran Guru Ekstra 10/12 bernama', r3.lampiran[0]?.nama === 'Guru Ekstra' && dekat(r3.lampiran[0]?.skor, 10))
cek('rapor: butir memuat huruf rubrik', r3.rapor[0].subBlok.flatMap(s => s.butir).filter(b => b.skor !== null).every(b => b.huruf !== null))
const r2 = rapor({ peer: 2 })
cek('peer 2 orang → disembunyikan, nilai tetap', r2.rapor[0].perTipe.P === null && r2.akhir === r3.akhir)
cek('ambang peer: 1→2, 2→2, 3→3, 5→3', [1, 2, 3, 5].map(ambangPeer).join() === '2,2,3,3')
cek('rekan hanya 2 & keduanya kirim → peer tampil', rapor({ peer: 2, ditugaskan: 2 }).rapor[0].perTipe.P !== null && rapor({ peer: 2, ditugaskan: 2 }).peer.minimal === 2)
cek('rekan hanya 2, baru 1 kirim → disembunyikan', rapor({ peer: 1, ditugaskan: 2 }).rapor[0].perTipe.P === null)
cek('rekan 4, baru 2 kirim → tetap disembunyikan (minimal 3)', rapor({ peer: 2, ditugaskan: 4 }).rapor[0].perTipe.P === null)
cek('rekan ditugaskan 1 → tidak pernah tampil', rapor({ peer: 1, ditugaskan: 1 }).rapor[0].perTipe.P === null)
cek('komentar refleksi tidak masuk rapor pegawai (ditahan; tampil lewat narasi Kepala RQ)', r3.refleksi.length === 0 && r2.refleksi.length === 0)
cek('rataTipe Kepala RQ = 93', dekat(rataTipe(r3, 'K'), 93))
cek('kalibrasi: K 4 vs E 2 (selisih ≥ 25% poin) ditandai', tandaiKalibrasi(r3).some(t => t.kode.endsWith(':E')))
cek('kalibrasi: K = S tidak ditandai', !tandaiKalibrasi(r3).some(t => t.kode.endsWith(':S')))
cek('rapor bisa diserialisasi ke JSON dan kembali sama', JSON.stringify(JSON.parse(JSON.stringify(r3))) === JSON.stringify(r3))

// ── Kompilasi komentar (Kepala RQ) ───────────────────────────────
const km = kompilasiKomentar(defs, [
  { kode: 'RF01A', tipe: 'P', teks: 'Sabar', penilai: 'teacher:b' },
  { kode: 'RF01B', tipe: 'P', teks: 'Sering telat', penilai: 'teacher:a' },
  { kode: 'RF01A', tipe: 'P', teks: 'Ramah', penilai: 'teacher:a' },
  { kode: 'RF01A', tipe: 'K', teks: 'Adab baik', penilai: 'user:k' },
  { kode: 'RF02', tipe: 'E', teks: 'Lebih inisiatif', penilai: 'user:e' },
  { kode: 'RF03', tipe: 'S', teks: 'Target saya', penilai: 'teacher:s' },
  { kode: 'RF01C', tipe: 'KO', teks: '  ', penilai: 'user:ko' },
])
cek('kompilasi: kelebihan urut Kepala RQ dulu, rekan bernomor', km.kelebihan.map(x => x.dari).join() === 'Kepala RQ,Rekan 1,Rekan 2', km.kelebihan.map(x => x.dari).join())
cek('kompilasi: nomor rekan tetap untuk orang yang sama', km.kekurangan[0]?.dari === km.kelebihan.find(x => x.teks === 'Ramah')?.dari)
cek('kompilasi: RF02 eksternal masuk Masukan', km.masukan.length === 1 && km.masukan[0].tipe === 'E')
cek('kompilasi: refleksi diri ke "lainnya", jawaban kosong dibuang', km.lainnya.length === 1 && km.lainnya[0].kode === 'RF03' && km.penulis === 5)

// ── Panduan data sistem (14–15 Des 2026) ─────────────────────────
console.log('— Panduan data sistem —')
cek('GQ02: 9/10 lulus → A, 7/10 → C; 3 siswa saja → tanpa usulan', panduanGQ02(9, 10, 'x').skor === 4 && panduanGQ02(7, 10, 'x').skor === 2 && panduanGQ02(3, 3, 'x').skor === null)
cek('GQ03: 0 → A, 5 → B, 6 → C, 31 → E', [0, 5, 6, 31].map(n => panduanGQ03(n, 60, 'x').skor).join() === '4,3,2,0')
cek('GE02: semua hari yang sama → A; banyak lewat 2 pekan → D', panduanGE02([0, 0, 0], 'x').skor === 4 && panduanGE02([20, 20, 0, 1], 'x').skor === 1)
cek('KR01G: 3 bentuk tercatat → C; 0 → tanpa usulan', panduanKR01G([{ nama: 'a', jumlah: 1 }, { nama: 'b', jumlah: 2 }, { nama: 'c', jumlah: 1 }], 'x').skor === 2 && panduanKR01G([{ nama: 'a', jumlah: 0 }], 'x').skor === null)
cek('TF01 target SD 3: 5 → A, 3 → B, 2 → C, 1 → D, 0,5 → E', [5, 3, 2, 1, 0.5].map(j => panduanTF01(j, 3, 'x').skor).join() === '4,3,2,1,0')
cek('TH02: 61 → A, 46 → B, 15 → E', [61, 46, 15].map(b => panduanTH02(b, 'x').skor).join() === '4,3,0')
cek('TJ02: informasi saja, tanpa usulan tingkat (data tugas belum lengkap)', panduanTJ02({ tepat: 19, telat: 1, lewatBelum: 0, dikembalikan: 0 }).skor === null)
cek('panduan menyebut periodenya', /periode-uji/.test(panduanGQ03(1, 10, 'periode-uji').keterangan) && /periode-uji/.test(panduanGQ02(9, 10, 'periode-uji').keterangan))

console.log(gagal === 0 ? '\nSemua pemeriksaan lolos.' : `\n${gagal} pemeriksaan GAGAL.`)
process.exit(gagal === 0 ? 0 : 1)

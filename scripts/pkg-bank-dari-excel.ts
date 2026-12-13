/**
 * Membangun bank soal PKG dari Excel final Kepala RQ.
 *
 *     npx tsx scripts/pkg-bank-dari-excel.ts
 *
 * Masukan : docs/pkg-2026/final/BOBOT_PKG_final.xlsx  (teks soal, rubrik A–E, penilai)
 *           docs/pkg-2026/v3/bank-item-pkg-2026-v3.json (kerangka: kelompok, rapor, bukti, catatan)
 * Keluaran: docs/pkg-2026/bank-item-pkg-2026.json      (sumber `npm run seed:pkg`)
 *
 * Teks soal & rubrik SELALU diambil dari Excel; JSON v3 hanya menyumbang
 * metadata yang tidak ada di Excel. Butir yang ada di v3 tapi tidak di Excel
 * dibuang, butir baru di Excel (mis. GN01–GN05 Dukungan Ekstra RQ) ditambahkan.
 */
import XLSX from 'xlsx'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const DIR = resolve(process.cwd(), 'docs/pkg-2026')
const wb = XLSX.readFile(resolve(DIR, 'final/BOBOT_PKG_final.xlsx'))
const v3 = JSON.parse(readFileSync(resolve(DIR, 'v3/bank-item-pkg-2026-v3.json'), 'utf8'))

type Baris = string[]
/**
 * Baris sebuah tab, indeks 0 = kolom B. Kolom A selalu kosong (margin), tapi
 * range tab bisa mulai di A atau B tergantung siapa yang terakhir menyimpan
 * (Excel memangkasnya ke B) — jadi diselaraskan menurut range, bukan isi sel.
 */
const baris = (sheet: string): Baris[] => {
  const ws = wb.Sheets[sheet]
  const geser = 1 - XLSX.utils.decode_range(ws['!ref']!).s.c
  return (XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: '' }) as unknown[][])
    .map(r => r.map(v => String(v ?? '').trim()))
    .map(r => (geser > 0 ? r.slice(geser) : [...Array<string>(-geser).fill(''), ...r]))
}

interface Soal { kode: string; teks: string; rubrik: string[]; penilai: string[] | null; sumber: string | null }
const soal = new Map<string, Soal>()
const TIPE = /^(K|KO|E|P|S)(\s*,\s*(K|KO|E|P|S))*$/

/** Baris soal: kolom A nomor ("1", atau "1G" = varian khusus Guru Qur'an), B teks, C–G rubrik A–E, H "KODE • penilai • sumber". */
function bacaSoal(r: Baris, kodeCadangan?: string): Soal | null {
  if (!/^\d+G?$/.test(r[0]) || !r[1]) return null
  const h = r[7] ? r[7].split('•').map(s => s.trim()) : []
  const kode = h[0] && /^[A-Z]{1,4}\d{2}[A-Za-z]?$/.test(h[0]) ? h[0] : kodeCadangan
  if (!kode) return null
  const penilai = h[1] && TIPE.test(h[1]) ? h[1].split(',').map(s => s.trim()) : null
  return { kode, teks: r[1].replace(/\s+/g, ' ').trim(), rubrik: r.slice(2, 7), penilai, sumber: h.slice(2).join(' • ') || null }
}

// Tab soal = semua tab sesudah rekap, kecuali form dasar (bukan butir soal).
const TAB_FORM_DASAR = 'form dasar peer & koor'
for (const nama of wb.SheetNames.slice(2).filter(n => n !== TAB_FORM_DASAR)) {
  let bagian = ''
  for (const r of baris(nama)) {
    const judul = r[0].toLowerCase()
    if (!/^\d+G?$/.test(r[0]) && r[0]) {
      if (judul.startsWith('pertanyaan internal')) bagian = 'internal'
      else if (judul.startsWith('pertanyaan eksternal')) bagian = 'eksternal'
      else if (judul.startsWith('c. inisiatif')) bagian = 'umum'
      continue
    }
    // Tab bendahara tidak mencantumkan kode: dinomori menurut bagiannya.
    let cadangan: string | undefined
    if (nama.startsWith('bendahara')) {
      const n = r[0].padStart(2, '0')
      cadangan = bagian === 'internal' ? `BD${n}` : bagian === 'eksternal' ? `EBD${n}` : undefined
    }
    const s = bacaSoal(r, cadangan)
    if (s && !soal.has(s.kode)) soal.set(s.kode, s)
  }
}

// Kelompok eksternal Bendahara mengikuti baris bobot di bawah tiap soal (×6 = KQ, ×8 = perilaku).
const kelompokEbd = new Map<string, string>()
{
  const rs = baris(wb.SheetNames.find(n => n.startsWith('bendahara'))!)
  let eks = false
  for (let i = 0; i < rs.length; i++) {
    if (rs[i][0].toLowerCase().startsWith('pertanyaan eksternal')) eks = true
    if (eks && /^\d+$/.test(rs[i][0]) && Number(rs[i][0]) <= 9) {
      const bobot = rs[i + 1]?.[1] ?? ''
      kelompokEbd.set(`EBD${rs[i][0].padStart(2, '0')}`, /perilaku/i.test(bobot) ? 'PERILAKU_EKSTERNAL' : 'KQ_EKSTERNAL')
    }
  }
}

const HURUF = ['A', 'B', 'C', 'D', 'E']
function rubrik(kode: string, teks: string[]) {
  // Amalan Yaumiyah Bendahara: empat tingkat S/Sr/K/T bernilai 4–1, tanpa E.
  if (kode.startsWith('MYB')) {
    return teks.slice(0, 4).map((d, n) => ({ huruf: HURUF[n], skor: 4 - n, deskriptor: d }))
  }
  return teks.map((d, n) => ({ huruf: HURUF[n], skor: 4 - n, deskriptor: d }))
}

const SEMUA_RAPOR = ['SM', 'KK', 'BD', 'KU', 'KE', 'HM', 'GR']
const lama = new Map<string, Record<string, unknown>>(v3.item.map((i: Record<string, unknown>) => [i.kode as string, i]))
const item: Record<string, unknown>[] = []
const dipakai = new Set<string>()

// Keputusan Kepala RQ 13 Des 2026: tahsin/tahfidz Bendahara tanpa kehadiran
// mentoring gukar (TH02B) dan mutu hafalan (TF02B) — cukup level & total hafalan.
const DIBUANG = new Set(['TH02B', 'TF02B'])

for (const it of v3.item as Record<string, unknown>[]) {
  const kode = it.kode as string
  if (DIBUANG.has(kode)) continue
  // KB01M (manajemen) memakai teks KB01; varian MY01b memakai baris "awal waktu" di Excel.
  const s = soal.get(kode) ?? (kode === 'KB01M' ? soal.get('KB01') : undefined)
  if (!s) { console.warn(`× ${kode} tidak ada di Excel — dibuang`); continue }
  dipakai.add(s.kode)
  const baru: Record<string, unknown> = { ...it, teks: s.teks, rubrik: rubrik(kode, s.rubrik) }
  // Penilai dari Excel bila tercantum, kecuali KB01/KB01M yang dibedakan per rapor di v3.
  if (s.penilai && !kode.startsWith('KB01')) baru.penilai = s.penilai
  if (kode.startsWith('EBD')) baru.kelompok = kelompokEbd.get(kode) ?? it.kelompok
  // Sumber data di Excel lebih baru dari v3 (mis. DS01 kini Jan–Nov).
  if (s.sumber) baru.sumber_data = s.sumber
  item.push(baru)
}

// Butir baru Excel 14 Des 2026. Varian "G" khusus rapor Guru Qur'an menggantikan
// butir umumnya di rapor itu (KR01 → KR01G, Y01 → Y01G); Y05 & DS05 berlaku semua rapor.
const RAPOR_NON_GURU = SEMUA_RAPOR.filter(r => r !== 'GR')
const BUTIR_BARU: Record<string, { kelompok: string; rapor: string[]; setelah: string; peran?: string; catatan?: string }> = {
  // Dari notulen rapat 2026 (keputusan Kepala RQ 14 Des): blok Qur'an reguler kini 8 × 1,5.
  GQ07: { kelompok: 'KQ_MENGAJAR', peran: 'GQ', rapor: ['GR'], setelah: 'GQ06', catatan: 'Notulen 7 & 10 Sep 2026: kekerasan & keselamatan siswa.' },
  GQ08: { kelompok: 'KQ_MENGAJAR', peran: 'GQ', rapor: ['GR'], setelah: 'GQ07', catatan: 'Notulen 13 & 27 Sep, 4 Okt 2026: kesiapan siswa sebelum ujian.' },
  KR01G: { kelompok: 'KQ_KARYA', rapor: ['GR'], setelah: 'KR01', catatan: 'Khusus rapor Guru Qur\'an — pengganti KR01.' },
  Y01G: { kelompok: 'KQ_YAYASAN', rapor: ['GR'], setelah: 'Y01', catatan: 'Khusus rapor Guru Qur\'an — pengganti Y01.' },
  Y05: { kelompok: 'KQ_YAYASAN', rapor: SEMUA_RAPOR, setelah: 'Y04' },
  DS04: { kelompok: 'DISIPLIN', rapor: ['GR'], setelah: 'DS03', catatan: 'Khusus Guru Qur\'an. Tidak pernah izin terencana → tandai "tidak berlaku".' },
  DS05: { kelompok: 'DISIPLIN', rapor: SEMUA_RAPOR, setelah: 'DS04' },
}
const PENGGANTI_GURU: Record<string, string> = { KR01: 'KR01G', Y01: 'Y01G' }
for (const it of item) if (PENGGANTI_GURU[it.kode as string]) it.rapor = RAPOR_NON_GURU

// Butir baru dari Excel yang belum ada di v3.
for (const s of soal.values()) {
  if (dipakai.has(s.kode) || lama.has(s.kode)) continue
  const b = BUTIR_BARU[s.kode]
  if (b) {
    const n = item.findIndex(i => i.kode === b.setelah)
    item.splice(n < 0 ? item.length : n + 1, 0, {
      kode: s.kode, kelompok: b.kelompok, peran: b.peran ?? null, rapor: b.rapor,
      // Awalan "KHUSUS GURU QUR'AN (pengganti …) —" catatan penyusun Excel, bukan untuk pengisi.
      teks: s.teks.replace(/^KHUSUS GURU QUR'AN(\s*\([^)]*\))?\s*—\s*/i, ''),
      bukti: s.sumber ?? '', sumber_data: s.sumber, penilai: s.penilai ?? ['K', 'KO', 'P', 'S'], bobot: 1, varian_gender: null,
      metode: 'dinilai', catatan: b.catatan ?? null, rubrik: rubrik(s.kode, s.rubrik),
    })
    console.log(`+ ${s.kode} ditambahkan`)
  } else if (s.kode.startsWith('GN')) {
    item.push({
      kode: s.kode, kelompok: 'KQ_MENGAJAR', peran: 'GN', rapor: ['GR'], teks: s.teks,
      bukti: 'Masukan Koordinator Ekstra, data pendaftar ekstra, laporan orang tua',
      sumber_data: s.sumber, penilai: s.penilai ?? ['K', 'KO', 'P', 'S'], bobot: 1, varian_gender: null,
      metode: 'dinilai', catatan: 'Dukungan terhadap Ekstra RQ — pengganti blok Guru Ekstra bagi guru yang tidak mengampu ekstra.',
      rubrik: rubrik(s.kode, s.rubrik),
    })
    console.log(`+ ${s.kode} ditambahkan`)
  } else if (!['IN01', 'IN02', 'IN03', 'IN04', 'KS01', 'KS02', 'TJ01', 'TJ02'].includes(s.kode)) {
    console.warn(`? ${s.kode} ada di Excel tapi tak punya tempat di kerangka — dilewati`)
  }
}

// Urutan: GN tepat sesudah GE.
const urut = (k: string) => k.startsWith('GN') ? item.findIndex(i => String(i.kode).startsWith('GK')) - 0.5 : item.findIndex(i => i.kode === k)
item.sort((a, b) => urut(a.kode as string) - urut(b.kode as string))

const peran = [...v3.peran]
if (!peran.some((p: { kode: string }) => p.kode === 'GN')) {
  const n = peran.findIndex((p: { kode: string }) => p.kode === 'GK')
  peran.splice(n, 0, { kode: 'GN', nama: 'Dukungan terhadap Ekstra RQ', user_role_terkait: [], penilai_eksternal: '-' })
}

const kelompok = v3.kelompok.map((k: Record<string, unknown>) => k.kode === 'KQ_MENGAJAR'
  ? { ...k, nama: 'Kualitas — pekerjaan guru (rata-rata modul: Qur\'an, Ekstra/Dukungan Ekstra, Gukar)' } : k)

// RF01 (satu kotak "dihargai + diperbaiki") dipecah 13 Des 2026 agar komentar
// bisa dikompilasi per kolom (Kelebihan / Perlu diperbaiki / Masukan) untuk rapor.
const PENILAI_RF01 = ['K', 'KO', 'P']
const refleksi = [
  { kode: 'RF01A', untuk: 'semua', pengisi: PENILAI_RF01, kategori: 'kelebihan', wajib: true,
    pertanyaan: 'Kelebihan: sebutkan 1–2 hal yang paling Antum hargai dari rekan ini, dengan contoh kejadian.' },
  { kode: 'RF01B', untuk: 'semua', pengisi: PENILAI_RF01, kategori: 'kekurangan', wajib: true,
    pertanyaan: 'Perlu diperbaiki: sebutkan 1–2 hal yang paling perlu ia perbaiki, dengan contoh kejadian.' },
  { kode: 'RF01C', untuk: 'semua', pengisi: PENILAI_RF01, kategori: 'masukan', wajib: false,
    pertanyaan: 'Masukan: saran konkret agar kinerjanya di 2027 lebih baik.' },
  ...(v3.refleksi as { kode: string }[]).filter(r => r.kode !== 'RF01')
    .map(r => r.kode === 'RF02' ? { ...r, kategori: 'masukan' } : r),
]

// penilaian.xlsx (Kepala RQ, 13 Des 2026) — bobot per komponen:
//   • Disiplin = 90% input Kepala RQ + 10% self (seperti tahsin/tahfidz).
//   • Atasan Guru Qur'an dibagi per sudut pandang: koordinator unit 10 (Qur'an
//     reguler), Koord. Ekstra 5 (ekstra/dukungan ekstra), SDM 5 (mentoring gukar).
//     Tiap atasan menilai modulnya + butir umum (perilaku, kerjasama, …) dari amanah itu.
//   • Peer Humas = tiga koordinator saja.
for (const r of item) {
  if (r.kelompok === 'DISIPLIN') { r.metode = 'input_kepala+self'; r.penilai = ['K', 'S'] }
}
const komponen = (v3.komponen as { kode: string; jenis: string }[]).map(k =>
  k.kode === 'DISIPLIN' ? { ...k, jenis: 'bersama — 90% input Kepala RQ + 10% self' } : k)
const rapor = (v3.rapor as Record<string, unknown>[]).map(r => {
  if (r.kode === 'GR') {
    return {
      ...r,
      ko_pov: {
        GR: { label: 'Atasan Qur\'an reguler (koordinator unit)', bobot: 10, modul: ['GQ'] },
        GE: { label: 'Koordinator Ekstra', bobot: 5, modul: ['GE'] },
        GN: { label: 'Koordinator Ekstra', bobot: 5, modul: ['GN'] },
        GK: { label: 'SDM (mentoring gukar)', bobot: 5, modul: ['GK'] },
      },
      penilai_KO: 'Koordinator unit 10 (Qur\'an reguler) • Koord. Ekstra 5 (ekstra/dukungan ekstra) • SDM 5 (mentoring gukar)',
    }
  }
  if (r.kode === 'HM') return { ...r, penilai_P: 'Koord. SD, Koord. SMP, Koord. Ekstra' }
  return r
})

// Form dasar peer & atasan (tab "form dasar peer & koor"): baris judul komponen
// (kolom B nama, C rentang, D–H nilai A–E, J "yang diamati", K "tidak cukup
// mengamati?" — kosong = boleh, "Wajib diisi"/"–" = tidak) diikuti baris uraian D–H.
// KQ punya dua versi: PEER (uraian dari sudut rekan) dan KOORDINATOR/ATASAN (rumusan SOP).
const KOMPONEN_DASAR: [RegExp, string][] = [
  [/^kualitas/i, 'KQ'], [/^perilaku/i, 'PERILAKU'], [/^inisiatif/i, 'INISIATIF'],
  [/^kerjasama/i, 'KERJASAMA'], [/^tanggung jawab/i, 'TANGGUNG_JAWAB'],
]

const formDasar = new Map<string, Record<string, unknown>>()
{
  const rs = baris(TAB_FORM_DASAR)
  for (let n = 0; n < rs.length - 1; n++) {
    const r = rs[n]
    const kode = KOMPONEN_DASAR.find(([re]) => re.test(r[0]))?.[1]
    if (!kode || !/^\d+\s*[–-]\s*\d+$/.test(r[1])) continue
    const uraian = rs[n + 1]
    const tingkat = HURUF.map((huruf, k) => ({ huruf, nilai: Number(r[2 + k]), deskriptor: uraian[2 + k] }))
    if (tingkat.some(t => !Number.isFinite(t.nilai) || !t.deskriptor)) throw new Error(`Form dasar ${kode}: tingkat A–E tidak lengkap`)
    const atasan = /atasan|koordinator/i.test(r[0])
    const lama = formDasar.get(kode) ?? {
      komponen: kode, nama: (komponenDari(kode)), maks: Number(r[1].split(/[–-]/)[1]),
    }
    const amati = r[8] ? r[8].split('\n').map(x => x.replace(/^\d+\.\s*/, '').trim()).filter(Boolean) : undefined
    if (atasan && /versi/i.test(r[0])) Object.assign(lama, { tingkat_ko: tingkat, amati_ko: amati })
    else Object.assign(lama, { tingkat, amati, boleh_kosong: r[9] === '' })
    formDasar.set(kode, lama)
  }
  for (const [, kode] of KOMPONEN_DASAR) if (!formDasar.get(kode)?.tingkat) throw new Error(`Form dasar: komponen ${kode} tidak ditemukan`)
}
function komponenDari(kode: string): string {
  return (v3.komponen as { kode: string; komponen_sop: string }[]).find(k => k.kode === kode)?.komponen_sop ?? kode
}
const form_dasar = KOMPONEN_DASAR.map(([, kode]) => formDasar.get(kode)!)

// Layar pembuka formulir (permintaan Kepala RQ 14 Des 2026): nasihat mengisi
// dengan jujur & objektif, disetujui penilai sebelum mulai.
const teks = {
  pembuka: '',
  nasihat: [
    'Penilaian ini adalah amanah dan persaksian yang kelak dimintai pertanggungjawaban di hadapan Allah. Isilah dengan JUJUR dan sungguh-sungguh — jangan asal-asalan, jangan sekadar mengejar selesai.',
    'Menilai secara objektif adalah salah satu tanda kejujuran: nilailah sesuai yang benar-benar Antum lihat dan alami, bukan karena suka atau tidak suka, sungkan, kasihan, atau ingin menyenangkan. Bila tidak cukup tahu, katakan tidak tahu; bila ragu, pilih yang paling mendekati kenyataan, bukan yang paling aman.',
    'Allah Ta\'ala berfirman: "Dan janganlah kebencianmu terhadap suatu kaum mendorong kamu untuk berlaku tidak adil. Berlakulah adil, karena (adil) itu lebih dekat kepada takwa." (QS. Al-Mā\'idah: 8)',
    'Penilaian yang jujur adalah hadiah bagi yang dinilai: dari situ ia tahu apa yang sudah baik dan apa yang perlu diperbaiki.',
  ].join('\n\n'),
  penutup: 'Jazākumullāhu khairan. Penilaian Antum sudah kami terima dan menjadi bahan rapor serta pembinaan. Semoga Allah menjadikannya amal yang menolong kita semua menjadi lebih baik.',
}

const bank = {
  ...v3, versi: 'PKG-2026-final', kelompok, peran, item, refleksi, komponen, rapor, form_dasar, teks,
  sumber: 'BOBOT_PKG_final.xlsx (Kepala RQ, Desember 2026)',
  modul_guru: { GQ: 'Guru Qur\'an reguler', GE: 'Guru Ekstra', GN: 'Dukungan terhadap Ekstra RQ', GK: 'Mentor Qur\'an gukar' },
}
for (const r of item) if (!(r.rapor as string[])?.length) r.rapor = SEMUA_RAPOR
writeFileSync(resolve(DIR, 'bank-item-pkg-2026.json'), JSON.stringify(bank, null, 2) + '\n')
console.log(`${item.length} butir, ${peran.length} peran → docs/pkg-2026/bank-item-pkg-2026.json`)

/**
 * Panduan data sistem PKG dalam bentuk Word — pengantar + satu halaman per peserta.
 *
 *     npm run pkg:panduan-word            # → docs/pkg-2026/final/Panduan-Data-Sistem-PKG-2026.docx
 *     npm run pkg:panduan-word -- 2027    # tahun lain
 *
 * Angka dari lib/data/pkg-panduan.ts (ambang rubrik di lib/pkg/panduan.ts).
 * Keputusan Kepala RQ 15 Des 2026: panduan dibagikan lewat Word, TIDAK tampil
 * di formulir. Berkasnya berisi data kinerja per orang — jangan di-commit.
 */
import { config } from 'dotenv'; config({ path: '.env.local', quiet: true })
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, LevelFormat, Packer, PageBreak, PageNumber,
  Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx'
import { getPanduanPeserta } from '../lib/data/pkg-panduan'
import { butirRapor, pesertaHitung } from '../lib/pkg/hitung'
import type { PkgItem, PkgPeserta, TipePenilai } from '../lib/pkg/types'

const tahun = Number(process.argv[2] ?? 2026)
// KELUARAN=… menulis ke tempat lain (mis. bila berkas lama sedang terbuka di Word).
const KELUARAN = process.env.KELUARAN ?? resolve(process.cwd(), `docs/pkg-${tahun}/final/Panduan-Data-Sistem-PKG-${tahun}.docx`)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const tanggal = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const LABEL: Record<TipePenilai, string> = { K: 'Kepala RQ', KO: 'Atasan', E: 'Eksternal', P: 'Peer', S: 'Self' }

interface Baris { kode: string; teks: string; penilai: TipePenilai[]; huruf: string | null; keterangan: string }
interface Halaman { nama: string; rapor: string[]; baris: Baris[] }

async function ambil(): Promise<Halaman[]> {
  const { data: per, error } = await db.from('pkg_periode').select('id, konfigurasi').eq('tahun', tahun).single()
  if (error || !per) throw new Error(`PKG ${tahun} tidak ditemukan`)
  const { data: pes } = await db.from('pkg_peserta').select('*').eq('periode_id', per.id).eq('status', 'aktif').order('nama')
  const { data: items } = await db.from('pkg_item').select('*').eq('periode_id', per.id).order('urutan')
  const namaRapor = new Map<string, string>((per.konfigurasi.rapor ?? []).map((r: { kode: string; nama: string }) => [r.kode, r.nama]))
  const hasil: Halaman[] = []
  for (const p of (pes ?? []) as PkgPeserta[]) {
    const ph = pesertaHitung(p)
    const berlaku = new Set(ph.rapor.flatMap(r => butirRapor(items as PkgItem[], ph, r).map(i => i.kode)))
    const pd = await getPanduanPeserta(p, tahun)
    hasil.push({
      nama: p.nama, rapor: ph.rapor.map(r => namaRapor.get(r) ?? r),
      baris: (items as PkgItem[]).filter(i => pd[i.kode] && berlaku.has(i.kode)).map(i => ({
        kode: i.kode, teks: i.teks, penilai: i.penilai, keterangan: pd[i.kode].keterangan,
        huruf: pd[i.kode].skor === null ? null : i.rubrik.find(r => r.skor === pd[i.kode].skor)?.huruf ?? null,
      })),
    })
  }
  return hasil
}

// ── Penyusun dokumen (A4, Arial) ────────────────────────────────────
const LEBAR = 9638
const garis = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' }
const tepi = { top: garis, bottom: garis, left: garis, right: garis }

function sel(teks: string | string[], w: number, o: { isi?: string; tebal?: boolean; tengah?: boolean } = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA }, borders: tepi, margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: o.isi ? { type: ShadingType.CLEAR, color: 'auto', fill: o.isi } : undefined,
    children: (Array.isArray(teks) ? teks : [teks]).map(t => new Paragraph({
      alignment: o.tengah ? AlignmentType.CENTER : undefined, children: [new TextRun({ text: t, bold: o.tebal, size: 18 })],
    })),
  })
}

function tabel(kolom: number[], baris: (string | string[])[][], kepala: string[], arahTengah = false) {
  return new Table({
    width: { size: LEBAR, type: WidthType.DXA }, columnWidths: kolom,
    rows: [
      new TableRow({ tableHeader: true, children: kepala.map((k, n) => sel(k, kolom[n], { tebal: true, isi: 'E7EEF5' })) }),
      ...baris.map(b => new TableRow({
        cantSplit: true,
        children: b.map((t, n) => sel(t, kolom[n], { tebal: n === 0, tengah: arahTengah && n === kolom.length - 1 })),
      })),
    ],
  })
}

const par = (t: string, o: { italics?: boolean; color?: string } = {}) => new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: t, ...o })] })
const poin = (t: string) => new Paragraph({ numbering: { reference: 'poin', level: 0 }, spacing: { after: 60 }, children: [new TextRun(t)] })
const judul = (t: string) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] })

function susun(data: Halaman[]): Document {
  const isi: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Panduan Data Sistem — PKG RQ LHI ${tahun}`)] }),
    par(`Bahan bantu bagi penilai (Kepala RQ, atasan, dan yang bersangkutan untuk penilaian diri) · ${tanggal}`, { italics: true, color: '595959' }),
    judul('Cara memakai'),
    poin('Dokumen ini memuat angka dari sistem RQ untuk butir PKG yang jawabannya bisa dibaca dari data. Ini panduan, bukan nilai: pilih tingkat sesuai yang Antum ketahui, dan pakai angka ini bila Antum tidak tahu angkanya.'),
    poin('Kolom "Arah" adalah tingkat yang ditunjuk angka itu menurut rubrik. Tanda "–" berarti datanya terlalu sedikit atau rubriknya tidak bisa dibaca dari angka saja.'),
    poin('Data harian sistem baru ada sejak 26 Agustus 2026, sedangkan rubrik menilai setahun. Setiap baris menyebut periodenya.'),
    poin('Peer mengisi form dasar (satu angka per komponen), jadi tidak memerlukan dokumen ini.'),
    judul('Butir yang dibantu dan sumbernya'),
    tabel([1100, 5338, 3200], [
      ['GQ02', 'Kualitas bacaan siswa: persentase siswa yang didaftarkan ujian tahsin dan lulus', 'Ujian tahsin (min. 5 siswa)'],
      ['GQ03', 'Ketepatan input setoran: hari setoran yang diinput sesudah hari setornya', 'Log setoran tahfidz & tahsin'],
      ['GE02', 'Ketepatan input setoran ekstra', 'Log setoran ekstra'],
      ['KR01G', 'Tugas tambahan: menjadi penguji tahsin/jilid, juz\'iyah, tasmi\'', 'Data ujian (nama penguji)'],
      ['TF01, TH02', 'Total hafalan tersetor dan bait Tuhfatul Athfal', 'Setoran guru terakhir'],
      ['TJ02, KR01', 'Tugas di sistem: tepat tenggat dan yang selesai (informasi saja)', 'Daftar tugas'],
    ], ['Butir', 'Yang dibaca', 'Sumber']),
    judul('Yang tidak bisa dibaca sistem'),
    poin('KPI bulanan (buka-tutup halaqah, lapor grup ortu, buku pegangan, seragam, pengganti): baru Agustus–September dan hampir semua barisnya masih draf berisi nilai bawaan yang sama untuk semua guru, sehingga tidak dipakai.'),
    poin('Kehadiran rapat: nama peserta rapat ditulis bebas, tidak bisa dicocokkan dengan andal.'),
    poin('Catatan supervisi, Quality Time, rapor ATS/akhir, media ajar, kepanitiaan, dan menggantikan halaqah tidak tercatat di sistem.'),
    poin('Tugas di sistem baru mencakup sebagian amanah dan statusnya kadang tidak diperbarui; amanah di luar sistem tetap dihitung.'),
  ]
  for (const o of data) {
    isi.push(new Paragraph({ children: [new PageBreak()] }), judul(o.nama), par(`Rapor: ${o.rapor.join(' + ')}`, { color: '595959' }))
    isi.push(o.baris.length === 0
      ? par('Belum ada butir yang bisa dibantu data sistem.')
      : tabel([900, 2900, 5038, 800], o.baris.map(b => [
          b.kode, [b.teks, `Penilai: ${b.penilai.filter(x => x !== 'P').map(x => LABEL[x]).join(', ')}`], b.keterangan, b.huruf ?? '–',
        ]), ['Butir', 'Pertanyaan', 'Data sistem', 'Arah'], true))
  }
  return new Document({
    creator: 'RQ LHI', title: `Panduan Data Sistem PKG ${tahun}`,
    styles: {
      default: { document: { run: { font: 'Arial', size: 21 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: 'Arial', size: 36, bold: true, color: '1F3864' }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: 'Arial', size: 28, bold: true, color: '1F3864' }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
      ],
    },
    numbering: { config: [{ reference: 'poin', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Terbatas — hanya untuk penilai PKG terkait', size: 16, color: '808080' })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Halaman ', PageNumber.CURRENT], size: 16, color: '808080' })] })] }) },
      children: isi,
    }],
  })
}

ambil()
  .then(async data => {
    writeFileSync(KELUARAN, await Packer.toBuffer(susun(data)))
    console.log(`${data.length} peserta → ${KELUARAN}`)
    process.exit(0)
  })
  .catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

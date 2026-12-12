/**
 * Smoke test pengisian PKG pada periode uji coba (PKG 2025).
 *
 *     npm run uji:pkg-isi              # isi sisa penugasan lalu periksa semuanya
 *     npm run uji:pkg-isi -- --baca-saja   # hanya periksa, tidak menulis apa pun
 *
 * Yang diperiksa — tiap formulir (peserta × penilai × tipe) dibaca balik dari
 * database dan dicocokkan dengan aturan yang sama dengan layar & aksi simpan:
 *   1. semua butir yang tampil terjawab, skor 0–4, jawaban A/D/E beralasan
 *   2. semua refleksi wajib terjawab, tak ada jawaban di luar formulir
 *   3. semua penugasan berstatus terkirim
 *   4. rapor semua peserta bisa dihitung: lengkap, nilai akhir 0–100, ada predikat
 *   5. mengisi ulang tidak mengubah apa pun (idempoten)
 *
 * Tidak memakai server action (butuh sesi login) — yang diuji adalah data dan
 * aturan di baliknya. Menolak berjalan di periode yang bukan "uji coba".
 */
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import { resolve } from 'path'
import { kekuranganFormulir, refleksiBerlaku, susunFormulir, wajibAlasan, type IsianJawaban } from '../lib/pkg/formulir'
import { hitungSemuaRapor } from '../lib/data/pkg-hasil'
import type { PkgPeriode, TipePenilai } from '../lib/pkg/types'
import { cek, isiInputKepalaDummy, isiPenugasanDummy, kelompokkan, muatBahan, semua } from './pkg-dummy'

dotenv.config({ path: resolve(process.cwd(), '.env.local') })
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

let gagal = 0
function periksa(nama: string, ok: boolean, rincian = '') {
  if (!ok) gagal++
  console.log(`${ok ? '✓' : '✗'} ${nama}${rincian ? ` — ${rincian}` : ''}`)
}

async function main() {
  const bacaSaja = process.argv.includes('--baca-saja')
  const periode = cek(await db.from('pkg_periode').select('*').eq('tahun', 2025).maybeSingle(), 'baca PKG 2025') as PkgPeriode | null
  if (!periode) throw new Error('PKG 2025 belum ada. Jalankan: npm run seed:pkg-2025')
  if (!periode.nama.includes('uji coba')) throw new Error(`Menolak: "${periode.nama}" bukan periode uji coba.`)
  if (periode.status === 'final') throw new Error('Periode sudah final — tak bisa diisi/diuji.')

  if (!bacaSaja) {
    const isi = await isiPenugasanDummy(db, periode.id)
    const input = await isiInputKepalaDummy(db, periode.id)
    console.log(`Mengisi sisa: ${isi.formulir} formulir, ${isi.jawaban} jawaban, ${isi.refleksi} refleksi, ${input} input Kepala RQ.\n`)
  }

  const b = await muatBahan(db, periode.id)
  periksa('semua penugasan terkirim', b.penugasan.every(t => t.status === 'terkirim'),
    `${b.penugasan.filter(t => t.status !== 'terkirim').length} belum dari ${b.penugasan.length}`)

  const idPen = b.penugasan.map(t => t.id)
  const jawabanDb: { penugasan_id: string; item_id: string; skor: number; alasan: string }[] = []
  const refleksiDb: { penugasan_id: string; kode: string; jawaban: string }[] = []
  for (let i = 0; i < idPen.length; i += 80) {
    const potong = idPen.slice(i, i + 80)
    // Supabase memotong hasil di 1.000 baris diam-diam — baca per halaman.
    for (let dari = 0; ; dari += 1000) {
      const r = cek(await db.from('pkg_jawaban').select('id,penugasan_id,item_id,skor,alasan').in('penugasan_id', potong).order('id').range(dari, dari + 999), 'baca jawaban') ?? []
      jawabanDb.push(...r)
      if (r.length < 1000) break
    }
    for (let dari = 0; ; dari += 1000) {
      const r = cek(await db.from('pkg_refleksi_jawaban').select('id,penugasan_id,kode,jawaban').in('penugasan_id', potong).order('id').range(dari, dari + 999), 'baca refleksi') ?? []
      refleksiDb.push(...r)
      if (r.length < 1000) break
    }
  }

  const grup = kelompokkan(b.penugasan)
  const rusak: string[] = []
  let skorLuar = 0
  let diLuarFormulir = 0
  for (const rows of grup.values()) {
    const p = b.peserta.get(rows[0].peserta_id)
    if (!p) continue
    const tipe = rows[0].tipe as TipePenilai
    const lingkup = rows.map(r => r.lingkup)
    const idGrup = new Set(rows.map(r => r.id))
    const bagian = susunFormulir({ kelompok: b.kelompok, items: b.items, peran: b.peran, peserta: p, tipe, lingkup })
    const refleksi = refleksiBerlaku(b.refleksiDef, tipe, p, lingkup)

    const jawaban: Record<string, IsianJawaban> = {}
    for (const j of jawabanDb.filter(x => idGrup.has(x.penugasan_id))) {
      jawaban[j.item_id] = { skor: j.skor, alasan: j.alasan }
      if (!Number.isInteger(j.skor) || j.skor < 0 || j.skor > 4) skorLuar++
    }
    const sah = new Set(bagian.flatMap(x => x.butir.map(i => i.id)))
    diLuarFormulir += Object.keys(jawaban).filter(id => !sah.has(id)).length
    const jr: Record<string, string> = {}
    for (const r of refleksiDb.filter(x => idGrup.has(x.penugasan_id))) jr[r.kode] = r.jawaban
    const sahRefleksi = new Set(refleksi.map(r => r.def.kode))
    diLuarFormulir += Object.keys(jr).filter(k => !sahRefleksi.has(k)).length

    const kurang = kekuranganFormulir({ bagian, jawaban, refleksi, jawabanRefleksi: jr })
    if (kurang.length) rusak.push(`${p.nama} ← ${tipe} (${rows[0].penilai_id.slice(0, 8)}): ${kurang.length} kurang`)
  }
  periksa(`semua ${grup.size} formulir lengkap`, rusak.length === 0, rusak.slice(0, 5).join('; '))
  periksa('semua skor bilangan bulat 0–4', skorLuar === 0, `${skorLuar} di luar rentang`)
  periksa('tak ada jawaban di luar formulir', diLuarFormulir === 0, `${diLuarFormulir} butir/refleksi nyasar`)
  periksa('jawaban A/D/E semuanya beralasan', jawabanDb.every(j => !wajibAlasan(j.skor) || j.alasan.trim() !== ''),
    `${jawabanDb.filter(j => wajibAlasan(j.skor) && !j.alasan.trim()).length} tanpa alasan`)

  const kepala = await semua<{ peserta_id: string }>(db, 'pkg_input_kepala', 'periode_id', periode.id)
  const butirKepala = b.items.filter(i => i.metode === 'input_kepala' || i.metode === 'input_kepala_self').length
  periksa('input Kepala RQ terisi untuk semua peserta', [...b.peserta.keys()].every(id => kepala.some(k => k.peserta_id === id)),
    `${kepala.length} baris, ${butirKepala} butir input di bank`)

  const rapor = await hitungSemuaRapor(periode)
  periksa(`rapor ${rapor.length} peserta terhitung`, rapor.length === b.peserta.size)
  // Peserta tanpa rapor memang tak bisa dihitung — itu peringatan data, bukan kegagalan pengisian.
  const tanpaRapor = (r: (typeof rapor)[number]) => (r.peserta.rapor ?? []).length === 0
  const tidakLengkap = rapor.filter(r => !r.rapor.lengkap && !tanpaRapor(r)).map(r => r.peserta.nama)
  periksa('semua rapor lengkap (kecuali tanpa rapor)', tidakLengkap.length === 0, tidakLengkap.join(', '))
  const dikecualikan = rapor.filter(r => tanpaRapor(r)).map(r => r.peserta.nama)
  if (dikecualikan.length) console.log(`  catatan: rapor belum dipilih → ${dikecualikan.join(', ')}`)
  periksa('nilai akhir 0–100 dan berupa angka', rapor.every(r => Number.isFinite(r.rapor.akhir) && r.rapor.akhir >= 0 && r.rapor.akhir <= 100))
  periksa('semua peserta punya predikat', rapor.every(r => r.rapor.predikat !== null))
  console.log('\nNilai akhir:')
  for (const r of rapor.sort((a, c) => c.rapor.akhir - a.rapor.akhir)) console.log(`  ${String(r.rapor.akhir).padStart(3)}  ${r.rapor.predikat?.huruf ?? '-'}  ${r.peserta.nama}`)

  if (!bacaSaja) {
    const ulang = await isiPenugasanDummy(db, periode.id)
    periksa('mengisi ulang tidak menulis apa pun (idempoten)', ulang.formulir === 0 && ulang.jawaban === 0)
  }

  console.log(gagal === 0 ? '\nSemua pemeriksaan pengisian lolos.' : `\n${gagal} pemeriksaan GAGAL.`)
  process.exit(gagal === 0 ? 0 : 1)
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

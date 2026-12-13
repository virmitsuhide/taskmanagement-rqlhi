/**
 * Mengisi bank item PKG dari berkas JSON ke tabel pkg_* (drizzle/0129).
 *
 *     npm run seed:pkg                 # PKG 2026, docs/pkg-2026/bank-item-pkg-2026.json
 *     npm run seed:pkg -- 2027         # PKG 2027, docs/pkg-2027/bank-item-pkg-2027.json
 *     npm run seed:pkg -- 2027 jalur\ lain.json
 *
 * Aman diulang selama periodenya masih berstatus `draft`: kelompok, peran, dan
 * item dibuat ulang dari JSON. Setelah periode dibuka (isi/kalibrasi/final)
 * skrip menolak berjalan — menimpa soal di tengah pengisian akan memutus
 * jawaban yang sudah masuk.
 *
 * Isi soal TIDAK disalin ke kode; JSON-lah sumber kebenarannya.
 */
import * as dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

dotenv.config({ path: resolve(process.cwd(), '.env.local'), quiet: true } as dotenv.DotenvConfigOptions)

async function main() {
  const { createClient } = await import('@supabase/supabase-js')
  const tahun = Number(process.argv[2] ?? 2026)
  if (!Number.isInteger(tahun) || tahun < 2000) throw new Error(`Tahun tidak valid: ${process.argv[2]}`)
  const berkas = resolve(process.cwd(), process.argv[3] ?? `docs/pkg-${tahun}/bank-item-pkg-${tahun}.json`)
  const bank = JSON.parse(readFileSync(berkas, 'utf8'))
  if (!bank.kelompok?.length || !bank.item?.length) throw new Error(`Bank kosong atau rusak: ${berkas}`)

  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const cek = <T>(r: { data: T; error: { message: string } | null }, apa: string): T => {
    if (r.error) throw new Error(`${apa}: ${r.error.message}`)
    return r.data
  }

  const metode = (m: string) => (m === 'input_kepala+self' ? 'input_kepala_self' : m)
  const MODUL = ['GQ', 'GE', 'GN', 'GK']
  const konfigurasi = {
    rapor: bank.rapor,
    gabung_rapor: bank.gabung_rapor,
    komponen: bank.komponen,
    modul_guru: bank.modul_guru,
    spiritual_konversi: bank.spiritual_konversi,
    tipe_penilai: bank.tipe_penilai,
    predikat: bank.predikat,
    penyesuaian: bank.penyesuaian,
    refleksi: bank.refleksi,
    form_dasar: bank.form_dasar,
    teks: bank.teks,
    rumus: bank.rumus,
    sumber: bank.sumber,
  }
  type Item = { kode: string; kelompok: string; metode: string; penilai: string[] }
  const butirKel = (k: string) => (bank.item as Item[]).filter(i => i.kelompok === k)

  const ada = cek(await db.from('pkg_periode').select('id, status').eq('tahun', tahun).maybeSingle(), 'baca periode')
  let periodeId: string
  if (ada) {
    if (ada.status !== 'draft') {
      throw new Error(`PKG ${tahun} sudah berstatus "${ada.status}" — seed ulang ditolak agar jawaban yang masuk tidak terputus.`)
    }
    periodeId = ada.id
    cek(await db.from('pkg_periode').update({
      nama: `PKG ${tahun}`, versi_bank: bank.versi, mulai: bank.periode.mulai, selesai: bank.periode.selesai,
      konfigurasi, updated_at: new Date().toISOString(),
    }).eq('id', periodeId), 'perbarui periode')
    // Bank dibangun ulang dari nol; peserta/penugasan (yang tak bergantung pada
    // teks soal) dibiarkan. Item dihapus lewat kelompok (ON DELETE CASCADE).
    cek(await db.from('pkg_kelompok').delete().eq('periode_id', periodeId), 'hapus kelompok lama')
    cek(await db.from('pkg_peran').delete().eq('periode_id', periodeId), 'hapus peran lama')
  } else {
    const baru = cek(await db.from('pkg_periode').insert({
      tahun, nama: `PKG ${tahun}`, versi_bank: bank.versi, mulai: bank.periode.mulai, selesai: bank.periode.selesai,
      status: 'draft', konfigurasi,
    }).select('id').single(), 'buat periode')
    if (!baru) throw new Error('buat periode: tidak ada baris yang kembali')
    periodeId = baru.id
  }

  cek(await db.from('pkg_peran').insert(bank.peran.map((p: Record<string, unknown>, i: number) => ({
    periode_id: periodeId, kode: p.kode, nama: p.nama, jenis: p.jenis ?? (MODUL.includes(p.kode as string) ? 'mengajar' : 'jabatan'),
    pengisi_ko: p.pengisi_ko ?? '',
    user_role_terkait: p.user_role_terkait ?? [], urutan: i,
  }))), 'isi peran')

  cek(await db.from('pkg_kelompok').insert(bank.kelompok.map((k: Record<string, unknown>, i: number) => {
    const butir = butirKel(k.kode as string)
    const poin = Number(k.poin_dalam_komponen ?? k.poin_struktural)
    return {
      periode_id: periodeId, kode: k.kode, komponen: k.komponen ?? '',
      komponen_sop: (bank.komponen ?? []).find((c: { kode: string }) => c.kode === k.komponen)?.komponen_sop ?? k.komponen_sop ?? '',
      nama: k.nama, poin_struktural: poin, poin_guru: poin,
      metode: metode(butir[0]?.metode ?? k.metode ?? 'dinilai'),
      gabung_multi_peran: '-', penilai: [...new Set(butir.flatMap(b => b.penilai))], urutan: i,
    }
  })), 'isi kelompok')

  cek(await db.from('pkg_item').insert(bank.item.map((it: Record<string, unknown>, i: number) => ({
    periode_id: periodeId, kode: it.kode, kelompok: it.kelompok, peran: it.peran ?? null, teks: it.teks,
    rapor: it.rapor ?? [], bukti: it.bukti ?? '', bobot: it.bobot, metode: metode(it.metode as string), penilai: it.penilai,
    varian_gender: it.varian_gender ?? null, sumber_data: it.sumber_data ?? null, catatan: it.catatan ?? null,
    rubrik: it.rubrik, urutan: i,
  }))), 'isi item')

  console.log(`PKG ${tahun} (${bank.versi}): ${bank.peran.length} peran, ${bank.kelompok.length} kelompok, ${bank.item.length} item → status draft.`)
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

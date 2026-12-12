/**
 * Periode uji coba "PKG 2025": salinan PKG 2026 (bank soal, peserta, porsi,
 * penugasan) berstatus `isi`, lengkap dengan jawaban DUMMY agar alur penilaian,
 * rapor, dan kalibrasi bisa dicoba tanpa menyentuh PKG 2026.
 *
 *     npm run seed:pkg-2025                 # buat (ditolak bila 2025 sudah ada)
 *     npm run seed:pkg-2025 -- --ulang      # hapus 2025 lalu buat ulang
 *     npm run seed:pkg-2025 -- --lengkap    # isi juga penugasan Koordinator Ekstra
 *
 * Tanpa --lengkap, penugasan yang penilainya Koordinator Ekstra (Nisa) sengaja
 * DIBIARKAN KOSONG supaya ada formulir yang bisa diisi sungguhan dari akunnya.
 * Kepala RQ bisa mengosongkan semua isian lewat "Reset isian" di /pkg, dan
 * menghapus periodenya lewat "Hapus periode".
 */
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import { resolve } from 'path'
import { cek, isiInputKepalaDummy, isiPenugasanDummy, semua } from './pkg-dummy'
import type { PkgItem, PkgKelompok, PkgPenugasan, PkgPeran, PkgPeserta } from '../lib/pkg/types'

dotenv.config({ path: resolve(process.cwd(), '.env.local') })

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

async function main() {
  const ulang = process.argv.includes('--ulang')
  const lengkap = process.argv.includes('--lengkap')
  const TAHUN_BARU = 2025

  const sumber = cek(await db.from('pkg_periode').select('*').eq('tahun', 2026).single(), 'baca PKG 2026')
  const ada = cek(await db.from('pkg_periode').select('id').eq('tahun', TAHUN_BARU).maybeSingle(), 'baca PKG 2025')
  if (ada) {
    if (!ulang) throw new Error('PKG 2025 sudah ada. Jalankan dengan --ulang untuk menghapus dan membuat ulang.')
    cek(await db.from('pkg_periode').delete().eq('id', ada.id), 'hapus PKG 2025 lama')
  }

  const baru = cek(await db.from('pkg_periode').insert({
    tahun: TAHUN_BARU, nama: 'PKG 2025 (uji coba)', versi_bank: sumber.versi_bank,
    mulai: '2025-01-01', selesai: '2025-12-31', status: 'isi', konfigurasi: sumber.konfigurasi,
  }).select('id').single(), 'buat periode')
  const pid: string = baru!.id

  // ── Bank soal ──
  const kelompok = await semua<PkgKelompok>(db, 'pkg_kelompok', 'periode_id', sumber.id)
  const peran = await semua<PkgPeran>(db, 'pkg_peran', 'periode_id', sumber.id)
  const itemLama = await semua<PkgItem>(db, 'pkg_item', 'periode_id', sumber.id)
  cek(await db.from('pkg_peran').insert(peran.map(p => ({ ...p, periode_id: pid }))), 'salin peran')
  cek(await db.from('pkg_kelompok').insert(kelompok.map(k => ({ ...k, periode_id: pid }))), 'salin kelompok')
  cek(await db.from('pkg_item').insert(itemLama.map(({ id: _id, ...i }) => ({ ...i, periode_id: pid }))), 'salin item')

  // ── Peserta & penugasan ──
  const pesertaLama = (await semua<PkgPeserta>(db, 'pkg_peserta', 'periode_id', sumber.id)).filter(p => p.status === 'aktif')
  const petaPeserta = new Map<string, PkgPeserta>()
  for (const p of pesertaLama) {
    const { id, created_at: _c, updated_at: _u, ...sisa } = p as PkgPeserta & Record<string, unknown>
    const b = cek(await db.from('pkg_peserta').insert({ ...sisa, periode_id: pid }).select('*').single(), `salin peserta ${p.nama}`)
    petaPeserta.set(id, b as PkgPeserta)
  }
  const penugasanLama = await semua<PkgPenugasan>(db, 'pkg_penugasan', 'periode_id', sumber.id)
  const baris = penugasanLama.filter(t => petaPeserta.has(t.peserta_id)).map(t => ({
    periode_id: pid, peserta_id: petaPeserta.get(t.peserta_id)!.id, penilai_jenis: t.penilai_jenis,
    penilai_id: t.penilai_id, tipe: t.tipe, lingkup: t.lingkup, status: 'belum',
  }))
  cek(await db.from('pkg_penugasan').insert(baris), 'salin penugasan')

  // ── Dummy ──
  const ke = [...petaPeserta.values()].find(p => (p.rapor ?? []).includes('KE'))
  const dibiarkan = (t: PkgPenugasan) => !lengkap && !!ke && ((t.penilai_jenis === ke.pegawai_jenis && t.penilai_id === ke.pegawai_id) || (t.penilai_jenis === 'user' && t.penilai_id === ke.user_id))
  const isi = await isiPenugasanDummy(db, pid, dibiarkan)
  const input = await isiInputKepalaDummy(db, pid)

  console.log(`PKG 2025 (uji coba) dibuat, status isi: ${petaPeserta.size} peserta, ${baris.length} penugasan, ` +
    `${isi.formulir} formulir (${isi.jawaban} jawaban, ${isi.refleksi} refleksi), ${input} input Kepala RQ.`)
  if (!lengkap && ke) console.log(`Dibiarkan kosong (untuk dicoba): penugasan milik ${ke.nama}. Isi semua dengan --lengkap.`)
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

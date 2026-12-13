'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { identitasDari, muatFormulir, PREFIX_PORTAL, type Identitas, type Portal } from '@/lib/data/pkg-saya'
import { bagianBerlaku, bolehTidakMengamati, kekuranganDasar, kekuranganFormulir, lingkupButir, nilaiDasarSah, type IsianJawaban } from '@/lib/pkg/formulir'
import { TIPE_PENILAI, type BentukFormulir, type IsianDasar, type TipePenilai } from '@/lib/pkg/types'

/**
 * Menyimpan formulir penilaian PKG oleh penilai — draf atau kirim.
 *
 * Yang dipercaya dari klien hanya jawabannya. Siapa penilainya diambil dari
 * sesi, dan butir mana yang boleh dijawab dihitung ulang di server dari
 * penugasan (susunFormulir) — bukan dari daftar yang dikirim formulir.
 */

type Hasil = { error: string } | { success: true; status: 'draf' | 'terkirim' }

export interface InputFormulir {
  portal: Portal
  pesertaId: string
  tipe: TipePenilai
  jawaban: { itemId: string; skor: number | null; alasan: string }[]
  refleksi: { kode: string; jawaban: string }[]
  kirim: boolean
  /** Pilihan atasan internal; diabaikan bagi tipe lain (peer selalu dasar). */
  bentuk?: BentukFormulir
  /** Isian form dasar per komponen; isian null = dihapus, nilai null = tidak cukup mengamati. */
  dasar?: { komponen: string; isian: IsianDasar | null }[]
}

async function identitasSesi(portal: Portal): Promise<Identitas | null> {
  if (portal === 'user') {
    const s = await getSession()
    return s ? identitasDari('user', s.userId, s.displayName) : null
  }
  if (portal === 'teacher') {
    const s = await getTeacherSession()
    return s ? identitasDari('teacher', s.teacherId, s.fullName) : null
  }
  if (portal === 'employee') {
    const s = await getEmployeeSession()
    return s ? identitasDari('employee', s.employeeId, s.fullName) : null
  }
  return null
}

export async function simpanFormulirAction(i: InputFormulir): Promise<Hasil> {
  if (!['user', 'teacher', 'employee'].includes(i.portal) || !TIPE_PENILAI.includes(i.tipe)) return { error: 'Permintaan tidak sah.' }
  const identitas = await identitasSesi(i.portal)
  if (!identitas) return { error: 'Sesi Anda sudah berakhir. Masuk lagi, lalu kirim ulang — isian di layar tidak hilang.' }

  const m = await muatFormulir(identitas, i.pesertaId, i.tipe)
  if (!m) return { error: 'Penilaian ini tidak ditugaskan kepada Anda, atau periodenya sudah ditutup.' }
  if (!m.terbuka) return { error: 'Pengisian untuk penilaian ini sudah ditutup.' }
  if (m.sapaanKosong) return { error: 'Sapaan (ust/usth) Anda belum diisi, jadi butir mutabaah belum bisa ditampilkan. Minta Kepala RQ atau SDM melengkapinya.' }

  const bentuk: BentukFormulir = m.bisaPilihBentuk && (i.bentuk === 'dasar' || i.bentuk === 'rinci') ? i.bentuk : m.bentuk
  const dasar = bentuk === 'dasar'
  // Form dasar menggantikan butir rapor; butir modul lampiran tetap rinci.
  const bagian = bagianBerlaku(m.bagian, bentuk, m.peserta.lampiran ?? [])

  // Butir yang boleh dijawab → penugasan tempat jawabannya disimpan.
  const penugasanPerLingkup = new Map(m.penugasan.map(p => [p.lingkup, p.id]))
  const butir = new Map(bagian.flatMap(b => b.butir).map(x => [x.id, x]))
  const lingkupDari = lingkupButir(bagian)
  const refleksiSah = new Map(m.refleksi.map(r => [r.def.kode, r]))

  // Satu bentuk saja yang disimpan per pengiriman; isian bentuk lain dibiarkan
  // (tidak dihitung) supaya atasan yang beralih bolak-balik tidak kehilangan isiannya.
  const jawabanMasuk = dasar ? i.jawaban.filter(j => butir.has(j.itemId)) : i.jawaban
  const dasarMasuk = dasar ? i.dasar ?? [] : []

  const defDasar = new Map(m.formDasar.map(d => [d.komponen, d]))
  const gabungDasar: Record<string, IsianDasar> = { ...m.jawabanDasar }
  for (const d of dasarMasuk) {
    const def = defDasar.get(d.komponen)
    if (!def) return { error: 'Ada komponen yang tidak termasuk form dasar.' }
    if (d.isian === null) { delete gabungDasar[d.komponen]; continue }
    const { nilai } = d.isian
    if (nilai === null && !bolehTidakMengamati(def, i.tipe)) return { error: `${def.nama} wajib diberi nilai.` }
    if (nilai !== null && !nilaiDasarSah(nilai, def.maks)) return { error: `Nilai ${def.nama} harus 0–${def.maks} (boleh desimal, mis. 3,5).` }
    gabungDasar[d.komponen] = { nilai, komentar: (d.isian.komentar ?? '').trim().slice(0, 2000) }
  }

  const lama = m.jawaban
  const gabung: Record<string, IsianJawaban> = { ...lama }
  for (const j of jawabanMasuk) {
    if (!butir.has(j.itemId)) return { error: 'Ada butir yang tidak termasuk formulir ini.' }
    if (j.skor !== null && (!Number.isInteger(j.skor) || j.skor < 0 || j.skor > 4)) return { error: 'Skor harus A–E.' }
    if (j.skor === null) delete gabung[j.itemId]
    else gabung[j.itemId] = { skor: j.skor, alasan: j.alasan.trim().slice(0, 1000) }
  }
  const gabungRefleksi: Record<string, string> = { ...m.jawabanRefleksi }
  for (const r of i.refleksi) {
    if (!refleksiSah.has(r.kode)) return { error: 'Ada pertanyaan refleksi yang tidak termasuk formulir ini.' }
    gabungRefleksi[r.kode] = r.jawaban.trim().slice(0, 2000)
  }

  // Penugasan yang sudah terkirim hanya boleh disunting dengan mengirim ulang
  // secara utuh — draf setengah jadi tak boleh menggantikan jawaban yang sudah sah.
  const kirim = i.kirim || m.status === 'terkirim'
  if (kirim) {
    if (dasar) {
      const kd = kekuranganDasar(m.formDasar, gabungDasar, i.tipe)
      const kurangDasar = kd.filter(k => k.sebab === 'belum').length
      const kurangKomentar = kd.length - kurangDasar
      const kurangRefleksi = kekuranganFormulir({ bagian: [], jawaban: {}, refleksi: m.refleksi, jawabanRefleksi: gabungRefleksi }).length
        + kekuranganFormulir({ bagian, jawaban: gabung, refleksi: [], jawabanRefleksi: {} }).length
      if (kd.length + kurangRefleksi > 0) {
        return { error: `Belum bisa dikirim: ${[
          kurangDasar && `${kurangDasar} komponen belum diberi nilai`,
          kurangKomentar && `${kurangKomentar} nilai tinggi/rendah belum diberi komentar`,
          kurangRefleksi && `${kurangRefleksi} butir/refleksi wajib belum lengkap`,
        ].filter(Boolean).join(', ')}.` }
      }
    }
    const kurang = dasar ? [] : kekuranganFormulir({ bagian: m.bagian, jawaban: gabung, refleksi: m.refleksi, jawabanRefleksi: gabungRefleksi })
    if (kurang.length > 0) {
      const alasan = kurang.filter(k => k.sebab === 'alasan').length
      const belum = kurang.length - alasan
      return { error: `Belum bisa dikirim: ${belum > 0 ? `${belum} butir belum dijawab` : ''}${belum > 0 && alasan > 0 ? ' dan ' : ''}${alasan > 0 ? `${alasan} jawaban A/D/E belum beralasan` : ''}.` }
    }
  }

  const db = createServerClient()
  const sekarang = new Date().toISOString()
  const baris = jawabanMasuk.filter(j => j.skor !== null).map(j => ({
    penugasan_id: penugasanPerLingkup.get(lingkupDari.get(j.itemId)!)!, item_id: j.itemId,
    skor: j.skor as number, alasan: gabung[j.itemId].alasan, updated_at: sekarang,
  }))
  if (baris.some(b => !b.penugasan_id)) return { error: 'Penugasan untuk butir ini tidak ditemukan.' }
  if (baris.length) {
    const { error } = await db.from('pkg_jawaban').upsert(baris, { onConflict: 'penugasan_id,item_id' })
    if (error) return { error: error.message }
  }
  for (const j of jawabanMasuk.filter(x => x.skor === null)) {
    await db.from('pkg_jawaban').delete().eq('item_id', j.itemId).in('penugasan_id', m.penugasan.map(p => p.id))
  }
  if (dasarMasuk.length) {
    const penugasanDasar = m.lingkupDasar ? penugasanPerLingkup.get(m.lingkupDasar) : undefined
    if (!penugasanDasar) return { error: 'Form dasar tidak berlaku untuk penilaian ini.' }
    const isi = dasarMasuk.filter(d => d.isian !== null).map(d => ({
      penugasan_id: penugasanDasar, komponen: d.komponen,
      nilai: gabungDasar[d.komponen].nilai, komentar: gabungDasar[d.komponen].komentar, updated_at: sekarang,
    }))
    if (isi.length) {
      const { error } = await db.from('pkg_jawaban_dasar').upsert(isi, { onConflict: 'penugasan_id,komponen' })
      if (error) return { error: error.message }
    }
    const hapus = dasarMasuk.filter(d => d.isian === null).map(d => d.komponen)
    if (hapus.length) await db.from('pkg_jawaban_dasar').delete().eq('penugasan_id', penugasanDasar).in('komponen', hapus)
  }
  const barisRefleksi = i.refleksi.map(r => ({
    penugasan_id: penugasanPerLingkup.get(refleksiSah.get(r.kode)!.lingkup)!, kode: r.kode,
    jawaban: gabungRefleksi[r.kode], updated_at: sekarang,
  }))
  if (barisRefleksi.length) {
    const { error } = await db.from('pkg_refleksi_jawaban').upsert(barisRefleksi, { onConflict: 'penugasan_id,kode' })
    if (error) return { error: error.message }
  }

  const adaIsi = Object.keys(gabung).length > 0 || (dasar && Object.keys(gabungDasar).length > 0)
  const status = kirim ? 'terkirim' : adaIsi || Object.values(gabungRefleksi).some(Boolean) ? 'draf' : 'belum'
  const { error } = await db.from('pkg_penugasan').update({
    status, dikirim_at: kirim ? (m.status === 'terkirim' ? undefined : sekarang) : null, updated_at: sekarang,
    // Pilihan bentuk atasan internal ikut tersimpan (peer & tipe lain tetap NULL = bawaan).
    ...(m.bisaPilihBentuk ? { bentuk } : {}),
  }).in('id', m.penugasan.map(p => p.id))
  if (error) return { error: error.message }

  revalidatePath(PREFIX_PORTAL[i.portal], 'layout')
  revalidatePath('/pkg', 'layout')
  return { success: true, status: status === 'terkirim' ? 'terkirim' : 'draf' }
}

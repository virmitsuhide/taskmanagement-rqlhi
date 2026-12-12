'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { identitasDari, muatFormulir, PREFIX_PORTAL, type Identitas, type Portal } from '@/lib/data/pkg-saya'
import { kekuranganFormulir, lingkupButir, type IsianJawaban } from '@/lib/pkg/formulir'
import { TIPE_PENILAI, type TipePenilai } from '@/lib/pkg/types'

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

  // Butir yang boleh dijawab → penugasan tempat jawabannya disimpan.
  const penugasanPerLingkup = new Map(m.penugasan.map(p => [p.lingkup, p.id]))
  const butir = new Map(m.bagian.flatMap(b => b.butir).map(x => [x.id, x]))
  const lingkupDari = lingkupButir(m.bagian)
  const refleksiSah = new Map(m.refleksi.map(r => [r.def.kode, r]))

  const lama = m.jawaban
  const gabung: Record<string, IsianJawaban> = { ...lama }
  for (const j of i.jawaban) {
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
    const kurang = kekuranganFormulir({ bagian: m.bagian, jawaban: gabung, refleksi: m.refleksi, jawabanRefleksi: gabungRefleksi })
    if (kurang.length > 0) {
      const alasan = kurang.filter(k => k.sebab === 'alasan').length
      const belum = kurang.length - alasan
      return { error: `Belum bisa dikirim: ${belum > 0 ? `${belum} butir belum dijawab` : ''}${belum > 0 && alasan > 0 ? ' dan ' : ''}${alasan > 0 ? `${alasan} jawaban A/D/E belum beralasan` : ''}.` }
    }
  }

  const db = createServerClient()
  const sekarang = new Date().toISOString()
  const baris = i.jawaban.filter(j => j.skor !== null).map(j => ({
    penugasan_id: penugasanPerLingkup.get(lingkupDari.get(j.itemId)!)!, item_id: j.itemId,
    skor: j.skor as number, alasan: gabung[j.itemId].alasan, updated_at: sekarang,
  }))
  if (baris.some(b => !b.penugasan_id)) return { error: 'Penugasan untuk butir ini tidak ditemukan.' }
  if (baris.length) {
    const { error } = await db.from('pkg_jawaban').upsert(baris, { onConflict: 'penugasan_id,item_id' })
    if (error) return { error: error.message }
  }
  for (const j of i.jawaban.filter(x => x.skor === null)) {
    await db.from('pkg_jawaban').delete().eq('item_id', j.itemId).in('penugasan_id', m.penugasan.map(p => p.id))
  }
  const barisRefleksi = i.refleksi.map(r => ({
    penugasan_id: penugasanPerLingkup.get(refleksiSah.get(r.kode)!.lingkup)!, kode: r.kode,
    jawaban: gabungRefleksi[r.kode], updated_at: sekarang,
  }))
  if (barisRefleksi.length) {
    const { error } = await db.from('pkg_refleksi_jawaban').upsert(barisRefleksi, { onConflict: 'penugasan_id,kode' })
    if (error) return { error: error.message }
  }

  const status = kirim ? 'terkirim' : Object.keys(gabung).length > 0 || Object.values(gabungRefleksi).some(Boolean) ? 'draf' : 'belum'
  const { error } = await db.from('pkg_penugasan').update({
    status, dikirim_at: kirim ? (m.status === 'terkirim' ? undefined : sekarang) : null, updated_at: sekarang,
  }).in('id', m.penugasan.map(p => p.id))
  if (error) return { error: error.message }

  revalidatePath(PREFIX_PORTAL[i.portal], 'layout')
  revalidatePath('/pkg', 'layout')
  return { success: true, status: status === 'terkirim' ? 'terkirim' : 'draf' }
}

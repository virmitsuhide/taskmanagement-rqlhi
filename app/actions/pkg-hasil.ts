'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { getTeacherSession } from '@/lib/auth/teacher-session'
import { getEmployeeSession } from '@/lib/auth/employee-session'
import { canManagePkg } from '@/lib/auth/permissions'
import { identitasDari, getRaporSaya, PREFIX_PORTAL, type Identitas, type Portal, type RaporSaya } from '@/lib/data/pkg-saya'
import type { PkgPeriode, PkgPeserta } from '@/lib/pkg/types'

/**
 * Aksi sesudah penilaian terkumpul: catatan kalibrasi & pembagian rapor
 * (Kepala RQ), lalu tanda tangan dan keberatan (pegawai) — SOP poin 8–12.
 */

type Hasil = { error: string } | { success: true }

async function pastikanKepala(): Promise<string | null> {
  const s = await getSession()
  return s && canManagePkg(s.role) ? null : 'Hanya Kepala RQ yang dapat melakukan ini.'
}

async function bacaPeserta(id: string): Promise<(PkgPeserta & { periode: PkgPeriode }) | null> {
  const db = createServerClient()
  const { data } = await db.from('pkg_peserta').select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const { data: periode } = await db.from('pkg_periode').select('*').eq('id', (data as PkgPeserta).periode_id).maybeSingle()
  return periode ? { ...(data as PkgPeserta), periode: periode as PkgPeriode } : null
}

function segarkan() {
  revalidatePath('/pkg', 'layout')
  revalidatePath('/guru/pkg', 'layout')
  revalidatePath('/karyawan/pkg', 'layout')
}

// ── Kepala RQ ────────────────────────────────────────────────────

export async function simpanCatatanKalibrasiAction(pesertaId: string, catatan: string): Promise<Hasil> {
  const tolak = await pastikanKepala()
  if (tolak) return { error: tolak }
  const p = await bacaPeserta(pesertaId)
  if (!p) return { error: 'Peserta tidak ditemukan.' }
  if (p.periode.status === 'final') return { error: 'PKG periode ini sudah final.' }
  const { error } = await createServerClient().from('pkg_peserta')
    .update({ catatan_kalibrasi: catatan.trim().slice(0, 2000), updated_at: new Date().toISOString() }).eq('id', pesertaId)
  if (error) return { error: error.message.includes('catatan_kalibrasi') ? 'Kolom catatan belum ada: jalankan drizzle/0130_pkg_hasil_PASTE_TO_SUPABASE.sql.' : error.message }
  segarkan()
  return { success: true }
}

/**
 * Narasi rapor (capaian & saran, target periode depan) yang ditulis Kepala RQ
 * dari kompilasi komentar. Tetap draf — boleh diubah — sampai periode final,
 * lalu ikut dibekukan ke foto rapor.
 */
export async function simpanNarasiRaporAction(pesertaId: string, capaian: string, target: string): Promise<Hasil> {
  const tolak = await pastikanKepala()
  if (tolak) return { error: tolak }
  const p = await bacaPeserta(pesertaId)
  if (!p) return { error: 'Peserta tidak ditemukan.' }
  if (p.periode.status === 'final') return { error: 'PKG periode ini sudah final.' }
  const narasi_rapor = { capaian: capaian.trim().slice(0, 4000), target: target.trim().slice(0, 4000) }
  const { error } = await createServerClient().from('pkg_peserta')
    .update({ narasi_rapor, updated_at: new Date().toISOString() }).eq('id', pesertaId)
  if (error) return { error: error.message.includes('narasi_rapor') ? 'Kolom narasi belum ada: jalankan drizzle/0135_pkg_narasi_rapor_PASTE_TO_SUPABASE.sql di Supabase.' : error.message }
  segarkan()
  return { success: true }
}

/** Membagikan rapor ke pegawai; `pesertaIds` kosong = semua peserta yang sudah punya hasil terkunci. */
export async function bagikanRaporAction(periodeId: string, pesertaIds: string[]): Promise<Hasil & { jumlah?: number }> {
  const tolak = await pastikanKepala()
  if (tolak) return { error: tolak }
  const db = createServerClient()
  const { data: periode } = await db.from('pkg_periode').select('status').eq('id', periodeId).maybeSingle()
  if (periode?.status !== 'final') return { error: 'Rapor baru bisa dibagikan setelah periode difinalkan.' }

  const { data: hasil } = await db.from('pkg_hasil').select('peserta_id').eq('periode_id', periodeId)
  const punya = new Set((hasil ?? []).map(h => h.peserta_id as string))
  const sasaran = (pesertaIds.length ? pesertaIds : [...punya]).filter(id => punya.has(id))
  if (sasaran.length === 0) return { error: 'Tidak ada hasil terkunci untuk dibagikan.' }

  // Hanya yang BELUM dibagikan: membagikan ulang tidak boleh menghapus tanda tangan atau keberatan.
  const { data: ada } = await db.from('pkg_persetujuan').select('peserta_id, dibagikan_at').eq('periode_id', periodeId)
  const sudah = new Set((ada ?? []).filter(a => a.dibagikan_at).map(a => a.peserta_id as string))
  const baru = sasaran.filter(id => !sudah.has(id))
  if (baru.length === 0) return { error: 'Semua rapor yang dipilih sudah dibagikan.' }

  const sekarang = new Date().toISOString()
  const { error } = await db.from('pkg_persetujuan').upsert(
    baru.map(id => ({ periode_id: periodeId, peserta_id: id, dibagikan_at: sekarang, updated_at: sekarang })),
    { onConflict: 'peserta_id' },
  )
  if (error) return { error: error.message }
  segarkan()
  return { success: true, jumlah: baru.length }
}

export async function tanggapiKeberatanAction(pesertaId: string, tanggapan: string): Promise<Hasil> {
  const tolak = await pastikanKepala()
  if (tolak) return { error: tolak }
  const teks = tanggapan.trim().slice(0, 2000)
  if (teks.length < 5) return { error: 'Tulis tanggapan Kepala RQ.' }
  const db = createServerClient()
  const { data } = await db.from('pkg_persetujuan').select('keberatan').eq('peserta_id', pesertaId).maybeSingle()
  if (!data?.keberatan) return { error: 'Pegawai ini tidak mengajukan keberatan.' }
  const sekarang = new Date().toISOString()
  const { error } = await db.from('pkg_persetujuan').update({ tanggapan: teks, tanggapan_at: sekarang, updated_at: sekarang }).eq('peserta_id', pesertaId)
  if (error) return { error: error.message }
  segarkan()
  return { success: true }
}

// ── Pegawai ──────────────────────────────────────────────────────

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

/** Rapor milik sesi ini, hanya bila sudah dibagikan — rujukan tunggal untuk dua aksi di bawah. */
async function raporPemilik(portal: Portal): Promise<{ error: string } | { identitas: Identitas; rapor: RaporSaya }> {
  if (!['user', 'teacher', 'employee'].includes(portal)) return { error: 'Permintaan tidak sah.' }
  const identitas = await identitasSesi(portal)
  if (!identitas) return { error: 'Sesi Anda sudah berakhir. Masuk lagi, lalu coba kembali.' }
  const rapor = await getRaporSaya(identitas)
  if (!rapor) return { error: 'Rapor Anda belum dibagikan.' }
  return { identitas, rapor }
}

/** Pegawai menandatangani (menyatakan telah menerima dan membaca) rapornya. */
export async function tandatanganRaporAction(portal: Portal): Promise<Hasil> {
  const r = await raporPemilik(portal)
  if ('error' in r) return { error: r.error }
  if (r.rapor.persetujuan.ttd_at) return { error: 'Rapor ini sudah Anda tandatangani.' }
  const sekarang = new Date().toISOString()
  const { error } = await createServerClient().from('pkg_persetujuan')
    .update({ ttd_at: sekarang, ttd_oleh: r.rapor.peserta.nama, updated_at: sekarang }).eq('peserta_id', r.rapor.peserta.id)
  if (error) return { error: error.message }
  revalidatePath(PREFIX_PORTAL[portal], 'layout')
  segarkan()
  return { success: true }
}

/** Keberatan atas hasil — diajukan sekali; tanggapannya dari Kepala RQ. */
export async function ajukanKeberatanAction(portal: Portal, teks: string): Promise<Hasil> {
  const r = await raporPemilik(portal)
  if ('error' in r) return { error: r.error }
  if (r.rapor.persetujuan.keberatan) return { error: 'Keberatan sudah pernah diajukan. Tanggapan Kepala RQ akan muncul di rapor.' }
  const isi = teks.trim().slice(0, 2000)
  if (isi.length < 10) return { error: 'Jelaskan keberatan Anda dengan sedikitnya satu kalimat.' }
  const sekarang = new Date().toISOString()
  const { error } = await createServerClient().from('pkg_persetujuan')
    .update({ keberatan: isi, keberatan_at: sekarang, updated_at: sekarang }).eq('peserta_id', r.rapor.peserta.id)
  if (error) return { error: error.message }
  revalidatePath(PREFIX_PORTAL[portal], 'layout')
  segarkan()
  return { success: true }
}

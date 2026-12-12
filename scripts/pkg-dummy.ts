/**
 * Pengisi data DUMMY untuk periode PKG uji coba — dipakai seed-pkg-2025.ts dan
 * uji-pkg-isi.ts. Meniru apa yang dilakukan penilai: soal diambil dari
 * susunFormulir/refleksiBerlaku (sama dengan layar & aksi simpan), jawaban
 * A/D/E diberi alasan, lalu penugasan ditandai terkirim.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { refleksiBerlaku, susunFormulir, wajibAlasan } from '../lib/pkg/formulir'
import { butirInputPeserta } from '../lib/pkg/kesiapan'
import type { PkgItem, PkgKelompok, PkgPenugasan, PkgPeran, PkgPeserta, RefleksiDef, TipePenilai } from '../lib/pkg/types'

export function cek<T>(r: { data: T; error: { message: string } | null }, apa: string): T {
  if (r.error) throw new Error(`${apa}: ${r.error.message}`)
  return r.data
}

/** Pengacak deterministik: hasil sama tiap dijalankan, jadi rapor bisa dibandingkan. */
export function acak(benih: string): () => number {
  let h = 2166136261
  for (const c of benih) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000 }
}
/** Skor 0–4 condong ke 3 (B): beberapa 4, sedikit 2, jarang 1. */
export const skorDummy = (r: () => number) => { const x = r(); return x < 0.2 ? 4 : x < 0.75 ? 3 : x < 0.95 ? 2 : 1 }

export const ALASAN_TINGGI = 'Dummy: konsisten dan menjadi teladan, ada bukti dokumentasi.'
export const ALASAN_RENDAH = 'Dummy: masih perlu pendampingan, ada catatan kejadian.'

export async function semua<T>(db: SupabaseClient, tabel: string, kolom: string, nilai: string): Promise<T[]> {
  const out: T[] = []
  for (let i = 0; ; i += 1000) {
    const r = cek(await db.from(tabel).select('*').eq(kolom, nilai).range(i, i + 999), `baca ${tabel}`) as T[]
    out.push(...r)
    if (r.length < 1000) break
  }
  return out
}

export interface Bahan {
  kelompok: PkgKelompok[]
  peran: PkgPeran[]
  items: PkgItem[]
  peserta: Map<string, PkgPeserta>
  penugasan: PkgPenugasan[]
  refleksiDef: RefleksiDef[]
}

export async function muatBahan(db: SupabaseClient, periodeId: string): Promise<Bahan> {
  const periode = cek(await db.from('pkg_periode').select('konfigurasi').eq('id', periodeId).single(), 'baca periode') as { konfigurasi: { refleksi?: RefleksiDef[] } }
  const [kelompok, peran, items, peserta, penugasan] = await Promise.all([
    semua<PkgKelompok>(db, 'pkg_kelompok', 'periode_id', periodeId),
    semua<PkgPeran>(db, 'pkg_peran', 'periode_id', periodeId),
    semua<PkgItem>(db, 'pkg_item', 'periode_id', periodeId),
    semua<PkgPeserta>(db, 'pkg_peserta', 'periode_id', periodeId),
    semua<PkgPenugasan>(db, 'pkg_penugasan', 'periode_id', periodeId),
  ])
  return {
    kelompok, peran, items, penugasan, refleksiDef: periode.konfigurasi.refleksi ?? [],
    peserta: new Map(peserta.filter(p => p.status === 'aktif').map(p => [p.id, p])),
  }
}

export const kunciGrup = (t: PkgPenugasan) => `${t.peserta_id}|${t.penilai_jenis}|${t.penilai_id}|${t.tipe}`

/** Penugasan dikelompokkan per (peserta, penilai, tipe) — satu formulir = satu kelompok. */
export function kelompokkan(penugasan: PkgPenugasan[]): Map<string, PkgPenugasan[]> {
  const grup = new Map<string, PkgPenugasan[]>()
  for (const t of penugasan) grup.set(kunciGrup(t), [...(grup.get(kunciGrup(t)) ?? []), t])
  return grup
}

/**
 * Mengisi dan mengirim semua penugasan yang BELUM terkirim (kecuali yang
 * `lewati`). Mengembalikan jumlah formulir, jawaban, dan refleksi yang ditulis.
 */
export async function isiPenugasanDummy(
  db: SupabaseClient, periodeId: string, lewati: (t: PkgPenugasan) => boolean = () => false,
): Promise<{ formulir: number; jawaban: number; refleksi: number }> {
  const b = await muatBahan(db, periodeId)
  const sisa = b.penugasan.filter(t => t.status !== 'terkirim' && !lewati(t) && b.peserta.has(t.peserta_id))
  const jawaban: { penugasan_id: string; item_id: string; skor: number; alasan: string }[] = []
  const refleksi: { penugasan_id: string; kode: string; jawaban: string }[] = []
  const grup = kelompokkan(sisa)

  for (const [kunci, rows] of grup) {
    const p = b.peserta.get(rows[0].peserta_id)!
    const tipe = rows[0].tipe as TipePenilai
    const lingkup = rows.map(r => r.lingkup)
    const perLingkup = new Map(rows.map(r => [r.lingkup, r.id]))
    const r = acak(kunci)
    for (const bag of susunFormulir({ kelompok: b.kelompok, items: b.items, peran: b.peran, peserta: p, tipe, lingkup })) {
      for (const i of bag.butir) {
        const skor = skorDummy(r)
        jawaban.push({
          penugasan_id: perLingkup.get(bag.lingkup)!, item_id: i.id, skor,
          alasan: wajibAlasan(skor) ? (skor === 4 ? ALASAN_TINGGI : ALASAN_RENDAH) : '',
        })
      }
    }
    for (const rf of refleksiBerlaku(b.refleksiDef, tipe, p, lingkup)) {
      refleksi.push({ penugasan_id: perLingkup.get(rf.lingkup)!, kode: rf.def.kode, jawaban: `Dummy (${rf.def.kode}): jawaban contoh dari penilai.` })
    }
  }
  for (let i = 0; i < jawaban.length; i += 500) {
    cek(await db.from('pkg_jawaban').upsert(jawaban.slice(i, i + 500), { onConflict: 'penugasan_id,item_id' }), 'isi jawaban')
  }
  for (let i = 0; i < refleksi.length; i += 500) {
    cek(await db.from('pkg_refleksi_jawaban').upsert(refleksi.slice(i, i + 500), { onConflict: 'penugasan_id,kode' }), 'isi refleksi')
  }
  const sekarang = new Date().toISOString()
  const ids = sisa.map(t => t.id)
  for (let i = 0; i < ids.length; i += 200) {
    cek(await db.from('pkg_penugasan').update({ status: 'terkirim', dikirim_at: sekarang, updated_at: sekarang }).in('id', ids.slice(i, i + 200)), 'tandai terkirim')
  }
  return { formulir: grup.size, jawaban: jawaban.length, refleksi: refleksi.length }
}

/** Mengisi input Kepala RQ untuk peserta yang butirnya belum ada. */
export async function isiInputKepalaDummy(db: SupabaseClient, periodeId: string): Promise<number> {
  const b = await muatBahan(db, periodeId)
  const ada = await semua<{ peserta_id: string; item_id: string }>(db, 'pkg_input_kepala', 'periode_id', periodeId)
  const sudah = new Set(ada.map(a => `${a.peserta_id}|${a.item_id}`))
  const baris: Record<string, unknown>[] = []
  for (const p of b.peserta.values()) {
    const r = acak(`input|${p.id}`)
    for (const i of butirInputPeserta(b.items, p)) {
      if (sudah.has(`${p.id}|${i.id}`)) continue
      baris.push({ periode_id: periodeId, peserta_id: p.id, item_id: i.id, skor: skorDummy(r), nilai_mentah: '', sumber: 'manual', catatan: 'Dummy' })
    }
  }
  for (let i = 0; i < baris.length; i += 500) cek(await db.from('pkg_input_kepala').insert(baris.slice(i, i + 500)), 'isi input Kepala RQ')
  return baris.length
}

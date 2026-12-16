import { createServerClient } from '@/lib/supabase/server'
import { getBank, getPeriodeTerbuka, kunciPegawai, type BankPkg } from '@/lib/data/pkg'
import { bagianBerlaku, cakupDasar, pesanKekurangan, povPenilai, refleksiBerlaku, susunFormulir, type BagianFormulir, type IsianJawaban, type RefleksiBerlaku } from '@/lib/pkg/formulir'
import { bentukKomponen, genderDariSapaan } from '@/lib/pkg/types'
import type {
  BentukFormulir, FormDasarDef, IsianDasar, JenisPegawai, PkgPenugasan, PkgPeriode, PkgPersetujuan, PkgPeserta, StatusPenugasan, TipePenilai,
} from '@/lib/pkg/types'

/**
 * Sisi PENILAI PKG: penugasan apa yang dipegang seseorang dan bagaimana
 * formulirnya.
 *
 * Satu orang bisa punya hingga tiga akun (guru, karyawan, pengurus — tertaut
 * lewat linked_user_id) dan penugasannya tersimpan atas nama akun mana pun yang
 * dipilih Kepala RQ saat menugaskan. Karena itu "milik saya" berarti penugasan
 * atas salah satu akun TERTAUT, bukan hanya akun yang sedang dipakai masuk.
 */

export type Portal = 'user' | 'teacher' | 'employee'

export interface Identitas {
  portal: Portal
  nama: string
  /** Kunci ("jenis:id") semua akun tertaut, termasuk yang sedang dipakai. */
  kunci: string[]
}

export const PREFIX_PORTAL: Record<Portal, string> = { user: '/pkg/isi', teacher: '/guru/pkg', employee: '/karyawan/pkg' }

/** Mengumpulkan akun tertaut milik satu sesi. */
export async function identitasDari(portal: Portal, id: string, nama: string): Promise<Identitas> {
  const db = createServerClient()
  const kunci = new Set<string>([kunciPegawai(portal as JenisPegawai, id)])
  if (portal === 'user') {
    const [g, k] = await Promise.all([
      db.from('teachers').select('id').eq('linked_user_id', id).is('deleted_at', null),
      db.from('employees').select('id').eq('linked_user_id', id).is('deleted_at', null),
    ])
    for (const r of g.data ?? []) kunci.add(kunciPegawai('teacher', r.id))
    for (const r of k.data ?? []) kunci.add(kunciPegawai('employee', r.id))
  } else {
    const { data } = await db.from(portal === 'teacher' ? 'teachers' : 'employees').select('linked_user_id').eq('id', id).maybeSingle()
    const u = data?.linked_user_id as string | null | undefined
    if (u) {
      kunci.add(kunciPegawai('user', u))
      // Akun pengurus yang sama bisa tertaut ke baris lain (guru sekaligus karyawan).
      const [g, k] = await Promise.all([
        db.from('teachers').select('id').eq('linked_user_id', u).is('deleted_at', null),
        db.from('employees').select('id').eq('linked_user_id', u).is('deleted_at', null),
      ])
      for (const r of g.data ?? []) kunci.add(kunciPegawai('teacher', r.id))
      for (const r of k.data ?? []) kunci.add(kunciPegawai('employee', r.id))
    }
  }
  return { portal, nama, kunci: [...kunci] }
}

const TABEL_HILANG = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205')

/** Penugasan atas salah satu akun tertaut, pada periode itu. */
async function penugasanSaya(identitas: Identitas, periodeId: string): Promise<PkgPenugasan[]> {
  const syarat = identitas.kunci.map(k => {
    const [jenis, id] = k.split(':')
    return `and(penilai_jenis.eq.${jenis},penilai_id.eq.${id})`
  })
  const { data, error } = await createServerClient().from('pkg_penugasan').select('*')
    .eq('periode_id', periodeId).or(syarat.join(','))
  if (error) {
    if (TABEL_HILANG(error)) return []
    throw new Error(`PKG: gagal membaca penugasan — ${error.message}`)
  }
  return (data ?? []) as PkgPenugasan[]
}

/** Periode terbuka bagi penilai: isi untuk semua tipe, kalibrasi hanya untuk Kepala RQ (K). */
export const jendelaTerbuka = (periode: PkgPeriode, tipe: TipePenilai): boolean =>
  periode.status === 'isi' || (periode.status === 'kalibrasi' && tipe === 'K')

export interface Tugas {
  peserta: PkgPeserta
  tipe: TipePenilai
  penugasan: PkgPenugasan[]
  status: StatusPenugasan
  terbuka: boolean
}

function statusGabungan(p: PkgPenugasan[]): StatusPenugasan {
  if (p.every(x => x.status === 'terkirim')) return 'terkirim'
  return p.some(x => x.status !== 'belum') ? 'draf' : 'belum'
}

/** Semua tugas penilaian seseorang pada periode yang sedang terbuka; null bila tak ada periode terbuka. */
export async function getTugasSaya(identitas: Identitas): Promise<{ periode: PkgPeriode; tugas: Tugas[] } | null> {
  const periode = await getPeriodeTerbuka()
  if (!periode) return null
  const milik = await penugasanSaya(identitas, periode.id)
  if (milik.length === 0) return { periode, tugas: [] }

  const { data } = await createServerClient().from('pkg_peserta').select('*')
    .in('id', [...new Set(milik.map(m => m.peserta_id))]).eq('status', 'aktif')
  const peserta = new Map(((data ?? []) as PkgPeserta[]).map(p => [p.id, p]))

  const grup = new Map<string, PkgPenugasan[]>()
  for (const m of milik) {
    if (!peserta.has(m.peserta_id)) continue
    const k = `${m.peserta_id}|${m.tipe}`
    grup.set(k, [...(grup.get(k) ?? []), m])
  }
  const tugas: Tugas[] = [...grup.values()].map(pen => ({
    peserta: peserta.get(pen[0].peserta_id)!, tipe: pen[0].tipe, penugasan: pen,
    status: statusGabungan(pen), terbuka: jendelaTerbuka(periode, pen[0].tipe),
  }))
  // Diri sendiri lebih dulu, lalu menurut nama — urutan yang konsisten antar muat ulang.
  const urutTipe: Record<TipePenilai, number> = { S: 0, K: 1, KO: 2, E: 3, P: 4 }
  tugas.sort((a, b) => urutTipe[a.tipe] - urutTipe[b.tipe] || a.peserta.nama.localeCompare(b.peserta.nama, 'id'))
  return { periode, tugas }
}

/** Jumlah tugas yang masih menunggu dikirim — untuk lencana menu. */
export async function hitungTugasMenunggu(identitas: Identitas): Promise<{ nama: string; menunggu: number; ada: boolean } | null> {
  const [r, rapor] = await Promise.all([getTugasSaya(identitas).catch(() => null), getRaporSaya(identitas).catch(() => null)])
  const tugas = r && r.tugas.length > 0 ? r : null
  const raporBaru = rapor && raporMasihBaru(rapor) ? rapor : null
  if (!tugas && !raporBaru) return null
  // Rapor yang belum ditandatangani ikut dihitung sebagai satu hal yang menunggu.
  const menunggu = (tugas?.tugas.filter(t => t.terbuka && t.status !== 'terkirim').length ?? 0)
    + (raporBaru && !raporBaru.persetujuan.ttd_at ? 1 : 0)
  return { nama: (tugas?.periode ?? raporBaru!.periode).nama, ada: true, menunggu }
}

export interface MuatanFormulir {
  periode: PkgPeriode
  bank: BankPkg
  peserta: PkgPeserta
  tipe: TipePenilai
  penugasan: PkgPenugasan[]
  bagian: BagianFormulir[]
  refleksi: RefleksiBerlaku[]
  /** Kunci = id item. */
  jawaban: Record<string, IsianJawaban>
  /** Kunci = kode refleksi. */
  jawabanRefleksi: Record<string, string>
  status: StatusPenugasan
  terbuka: boolean
  /** Penilai sedang menilai dirinya sendiri. */
  untukDiriSendiri: boolean
  /**
   * Self tanpa sapaan (ust/usth) yang dikenali: mutaba'ah tak bisa memilih
   * varian ikhwan/akhwat, dan formulir akan kekurangan satu butir tanpa ada
   * yang tahu. Diblokir sampai sapaannya dilengkapi.
   */
  sapaanKosong: boolean
  /** Sudut pandang atasan (mis. "Koordinator Ekstra") — judul formulir; kosong bila tidak berlaku. */
  pov: string[]
  /**
   * Bentuk tiap komponen dinilai (KQ, PERILAKU, …) yang berlaku sekarang —
   * peer: semua dasar; atasan internal & Kepala RQ: pilihannya per komponen.
   */
  pilihanKomponen: Record<string, BentukFormulir>
  /** Atasan internal & Kepala RQ boleh memilih form dasar atau rinci di awal tiap komponen. */
  bisaPilihBentuk: boolean
  /** Definisi form dasar (kosong bila tidak berlaku bagi formulir ini). */
  formDasar: FormDasarDef[]
  /** Lingkup penugasan tempat isian form dasar disimpan. */
  lingkupDasar: string | null
  /** Isian form dasar per kode komponen (nilai null = tidak cukup mengamati). */
  jawabanDasar: Record<string, IsianDasar>
  /** Rapor yang dinilai lewat form dasar — memilih petunjuk "yang diamati" per jenis rekan. */
  raporDasar: string | null
}

/** Bahan formulir untuk satu (pegawai, tipe); null bila penilai tak ditugaskan atau periode tidak terbuka. */
export async function muatFormulir(identitas: Identitas, pesertaId: string, tipe: TipePenilai): Promise<MuatanFormulir | null> {
  const periode = await getPeriodeTerbuka()
  if (!periode) return null
  const milik = (await penugasanSaya(identitas, periode.id)).filter(p => p.peserta_id === pesertaId && p.tipe === tipe)
  if (milik.length === 0) return null

  const db = createServerClient()
  const { data: pes } = await db.from('pkg_peserta').select('*').eq('id', pesertaId).eq('status', 'aktif').maybeSingle()
  if (!pes) return null
  const peserta = pes as PkgPeserta

  // Urutan lingkup: rapor menurut urutan di peserta (jabatan dulu, lalu Guru Qur'an), lalu modul.
  const bank = await getBank(periode.id)
  const urut = (l: string) => { const n = (peserta.rapor ?? []).indexOf(l); return n >= 0 ? n : 50 + (peserta.lampiran ?? []).indexOf(l) }
  const penugasan = [...milik].sort((a, b) => urut(a.lingkup) - urut(b.lingkup))
  const lingkup = penugasan.map(p => p.lingkup)

  const raporDef = periode.konfigurasi.rapor ?? []
  const bagian = susunFormulir({ kelompok: bank.kelompok, items: bank.items, peran: bank.peran, peserta, tipe, lingkup, rapor: raporDef })
  const refleksi = refleksiBerlaku(periode.konfigurasi.refleksi ?? [], tipe, peserta, lingkup, raporDef)
  const pov = povPenilai(raporDef, peserta, tipe, lingkup)
  const lingkupDasar = cakupDasar(raporDef, peserta, tipe, lingkup)
  const formDasar = lingkupDasar ? periode.konfigurasi.form_dasar ?? [] : []
  const pilihanKomponen: Record<string, BentukFormulir> = Object.fromEntries(
    formDasar.map(d => [d.komponen, bentukKomponen(penugasan[0], d.komponen)]))

  const ids = penugasan.map(p => p.id)
  const [j, r, d] = await Promise.all([
    db.from('pkg_jawaban').select('item_id, skor, alasan').in('penugasan_id', ids),
    db.from('pkg_refleksi_jawaban').select('penugasan_id, kode, jawaban').in('penugasan_id', ids),
    db.from('pkg_jawaban_dasar').select('komponen, nilai, komentar').in('penugasan_id', ids),
  ])
  if (d.error && !TABEL_HILANG(d.error)) throw new Error(`PKG: gagal membaca isian form dasar — ${d.error.message}`)
  const jawabanDasar: Record<string, IsianDasar> = {}
  for (const x of d.data ?? []) jawabanDasar[x.komponen] = { nilai: x.nilai === null ? null : Number(x.nilai), komentar: x.komentar ?? '' }
  // Lingkup modul (Koord. Ekstra/SDM) → rapor Guru Qur'an.
  const raporDasar = lingkupDasar ? (peserta.rapor ?? []).includes(lingkupDasar) ? lingkupDasar : 'GR' : null
  const jawaban: Record<string, IsianJawaban> = {}
  for (const x of j.data ?? []) jawaban[x.item_id] = { skor: x.skor, alasan: x.alasan }
  const jawabanRefleksi: Record<string, string> = {}
  for (const x of r.data ?? []) jawabanRefleksi[x.kode] = x.jawaban

  return {
    periode, bank, peserta, tipe, penugasan, bagian, refleksi, jawaban, jawabanRefleksi, pov,
    pilihanKomponen, bisaPilihBentuk: (tipe === 'KO' || tipe === 'K') && formDasar.length > 0, formDasar, lingkupDasar, jawabanDasar, raporDasar,
    status: statusGabungan(penugasan), terbuka: jendelaTerbuka(periode, tipe),
    untukDiriSendiri: tipe === 'S',
    sapaanKosong: tipe === 'S' && !genderDariSapaan(peserta.sapaan),
  }
}

/**
 * Yang masih kurang dari isian TERSIMPAN sebuah formulir — aturan yang sama
 * dengan tombol Kirim (pesanKekurangan), memakai bentuk per komponen yang
 * tersimpan. null = lengkap, siap dikirim apa adanya.
 */
export function kekuranganTersimpan(m: MuatanFormulir): string | null {
  return pesanKekurangan({
    bagian: bagianBerlaku(m.bagian, m.pilihanKomponen, m.peserta.lampiran ?? []),
    jawaban: m.jawaban, refleksi: m.refleksi, jawabanRefleksi: m.jawabanRefleksi,
    formDasar: m.formDasar.filter(d => m.pilihanKomponen[d.komponen] === 'dasar'),
    jawabanDasar: m.jawabanDasar, tipe: m.tipe,
  })
}

/**
 * Kelengkapan tiap tugas berstatus draf yang masih terbuka — untuk tombol
 * Kirim langsung di daftar tugas. Kunci = "pesertaId|tipe"; nilai = null bila
 * lengkap, atau kalimat kekurangannya. Formulir yang gagal dimuat dilewati.
 */
export async function kelengkapanDraf(identitas: Identitas, tugas: Tugas[]): Promise<Map<string, string | null>> {
  const draf = tugas.filter(t => t.terbuka && t.status === 'draf')
  const hasil = await Promise.all(draf.map(async t => {
    try {
      const m = await muatFormulir(identitas, t.peserta.id, t.tipe)
      if (!m || m.sapaanKosong) return null
      return [`${t.peserta.id}|${t.tipe}`, kekuranganTersimpan(m)] as const
    } catch { return null }
  }))
  return new Map(hasil.filter(x => x !== null))
}

// ── Rapor saya (sesudah final) ───────────────────────────────────

/** Berapa lama sesudah final rapor masih memunculkan menu & lencana. */
const HARI_RAPOR_TERLIHAT = 180

export interface RaporSaya {
  periode: PkgPeriode
  peserta: PkgPeserta
  persetujuan: PkgPersetujuan
}

/**
 * Rapor PKG milik seseorang pada periode final terbaru — hanya bila sudah
 * DIBAGIKAN Kepala RQ. Sebelum itu pegawai tak melihat angkanya sama sekali.
 */
export async function getRaporSaya(identitas: Identitas): Promise<RaporSaya | null> {
  const db = createServerClient()
  const { data: per, error } = await db.from('pkg_periode').select('*').eq('status', 'final')
    .order('tahun', { ascending: false }).limit(1)
  if (error) {
    if (TABEL_HILANG(error)) return null
    throw new Error(`PKG: gagal membaca periode final — ${error.message}`)
  }
  const periode = per?.[0] as PkgPeriode | undefined
  if (!periode) return null

  const { data: pes } = await db.from('pkg_peserta').select('*').eq('periode_id', periode.id).eq('status', 'aktif')
  const peserta = ((pes ?? []) as PkgPeserta[]).find(p => identitas.kunci.includes(kunciPegawai(p.pegawai_jenis, p.pegawai_id)))
  if (!peserta) return null

  const { data: per2, error: e2 } = await db.from('pkg_persetujuan').select('*').eq('peserta_id', peserta.id).maybeSingle()
  if (e2 && !TABEL_HILANG(e2)) throw new Error(`PKG: gagal membaca persetujuan — ${e2.message}`)
  const persetujuan = per2 as PkgPersetujuan | null
  if (!persetujuan?.dibagikan_at) return null
  return { periode, peserta, persetujuan }
}

/** Rapor masih cukup baru untuk dimunculkan di menu. */
export const raporMasihBaru = (r: RaporSaya, sekarang = new Date()): boolean =>
  !!r.periode.final_at && sekarang.getTime() - new Date(r.periode.final_at).getTime() < HARI_RAPOR_TERLIHAT * 86_400_000

'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { canManagePkg } from '@/lib/auth/permissions'
import { getBank, getCalonPeserta, getKepalaRq, getSemuaPegawai, kunciPegawai } from '@/lib/data/pkg'
import { bekukanHasil } from '@/lib/data/pkg-hasil'
import { MODUL_GURU, RAPOR_GURU, URUTAN_STATUS, diinputKepala } from '@/lib/pkg/types'
import type { JenisPegawai, PkgPenugasan, PkgPeriode, PkgPeserta, StatusPeriode } from '@/lib/pkg/types'

/**
 * Aksi Kepala RQ untuk PKG: periode, peserta & porsi peran, penugasan penilai,
 * dan input data (beban kerja, disiplin, tahsin, tahfidz, penyesuaian).
 *
 * Semua aksi memeriksa dirinya sendiri — halaman yang menyembunyikan tombol
 * bukan pengaman. Setelah periode `final`, tak ada yang boleh diubah.
 */

type Hasil = { error: string } | { success: true }

const JENIS: JenisPegawai[] = ['teacher', 'employee', 'user']

async function pastikanKepala(): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSession()
  if (!session || !canManagePkg(session.role)) return { ok: false, error: 'Hanya Kepala RQ yang dapat mengelola PKG.' }
  return { ok: true }
}

function segarkan() {
  revalidatePath('/pkg', 'layout')
}

async function bacaPeriode(id: string): Promise<PkgPeriode | null> {
  const { data } = await createServerClient().from('pkg_periode').select('*').eq('id', id).maybeSingle()
  return (data as PkgPeriode | null) ?? null
}

async function bacaPeserta(id: string): Promise<(PkgPeserta & { periode: PkgPeriode }) | null> {
  const db = createServerClient()
  const { data } = await db.from('pkg_peserta').select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const periode = await bacaPeriode((data as PkgPeserta).periode_id)
  return periode ? { ...(data as PkgPeserta), periode } : null
}

const TERKUNCI = 'PKG periode ini sudah final — tidak bisa diubah lagi.'

// ── Periode ──────────────────────────────────────────────────────

/**
 * Memajukan (atau memundurkan satu tahap) status periode.
 *   draft → isi        butuh ≥1 peserta aktif — pegawai baru melihat menunya
 *   isi ⇄ kalibrasi    kalibrasi = penilai sudah tidak mengisi, Kepala RQ meninjau
 *   kalibrasi → final  mengunci seluruh hasil; tak ada jalan kembali
 */
export async function ubahStatusPeriodeAction(periodeId: string, ke: StatusPeriode): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (periode.status === 'final') return { error: TERKUNCI }
  if (!URUTAN_STATUS.includes(ke)) return { error: 'Status tidak dikenal.' }

  const dari = URUTAN_STATUS.indexOf(periode.status)
  const tujuan = URUTAN_STATUS.indexOf(ke)
  if (Math.abs(tujuan - dari) !== 1) return { error: 'Status hanya bisa bergeser satu tahap.' }
  if (periode.status === 'isi' && ke === 'draft') return { error: 'Periode yang sudah dibuka tidak bisa dikembalikan ke persiapan.' }

  const db = createServerClient()
  if (ke === 'isi') {
    const { count } = await db.from('pkg_peserta').select('id', { count: 'exact', head: true })
      .eq('periode_id', periodeId).eq('status', 'aktif')
    if (!count) return { error: 'Tambahkan sedikitnya satu peserta sebelum membuka pengisian.' }
  }
  // Final = foto rapor semua peserta diambil SEKARANG dan tidak dihitung ulang
  // lagi. Bila foto gagal dibuat, status tidak boleh berubah.
  if (ke === 'final') {
    const beku = await bekukanHasil(periode)
    if ('error' in beku) return { error: beku.error }
  }
  const { error } = await db.from('pkg_periode').update({
    status: ke,
    final_at: ke === 'final' ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq('id', periodeId)
  if (error) return { error: error.message }
  segarkan()
  return { success: true }
}

/**
 * Mengosongkan SEMUA isian satu periode: jawaban penilai (rinci & form dasar), refleksi, input
 * Kepala RQ, penyesuaian, dan catatan kalibrasi. Penugasan kembali ke "belum".
 * Peserta, porsi, penilai, bank soal, jadwal, dan tahap periode tidak berubah.
 * Periode final tidak bisa direset — hasilnya sudah dibekukan.
 */
export async function resetIsianPeriodeAction(periodeId: string, konfirmasiNama: string): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (periode.status === 'final') return { error: TERKUNCI }
  if (konfirmasiNama.trim() !== periode.nama) return { error: 'Nama periode yang diketik tidak cocok — reset dibatalkan.' }

  const db = createServerClient()
  const { data: pen, error: e0 } = await db.from('pkg_penugasan').select('id').eq('periode_id', periodeId)
  if (e0) return { error: e0.message }
  const idPen = (pen ?? []).map(p => p.id as string)

  for (let i = 0; i < idPen.length; i += 200) {
    const potong = idPen.slice(i, i + 200)
    const a = await db.from('pkg_jawaban').delete().in('penugasan_id', potong)
    if (a.error) return { error: a.error.message }
    const b = await db.from('pkg_refleksi_jawaban').delete().in('penugasan_id', potong)
    if (b.error) return { error: b.error.message }
    const c = await db.from('pkg_jawaban_dasar').delete().in('penugasan_id', potong)
    if (c.error && c.error.code !== '42P01' && c.error.code !== 'PGRST205') return { error: c.error.message }
  }
  for (const tabel of ['pkg_input_kepala', 'pkg_penyesuaian', 'pkg_persetujuan', 'pkg_hasil']) {
    const r = await db.from(tabel).delete().eq('periode_id', periodeId)
    if (r.error) return { error: r.error.message }
  }
  const sekarang = new Date().toISOString()
  const p = await db.from('pkg_penugasan').update({ status: 'belum', dikirim_at: null, bentuk: null, bentuk_komponen: null, updated_at: sekarang }).eq('periode_id', periodeId)
  if (p.error) return { error: p.error.message }
  const k = await db.from('pkg_peserta').update({ catatan_kalibrasi: '', updated_at: sekarang }).eq('periode_id', periodeId)
  if (k.error) return { error: k.error.message }

  segarkan()
  revalidatePath('/guru', 'layout')
  revalidatePath('/karyawan', 'layout')
  return { success: true }
}

/**
 * Menghapus SATU periode beserta seluruh turunannya (bank soal, peserta,
 * penugasan, jawaban, input Kepala RQ, hasil beku, persetujuan) — semuanya
 * ON DELETE CASCADE. Tak bisa dibatalkan, jadi nama periode harus diketik
 * persis. Periode final pun boleh dihapus (mis. sisa uji coba), dengan
 * peringatan lebih keras di layar karena rapor yang sudah dibagikan ikut hilang.
 */
export async function hapusPeriodeAction(periodeId: string, konfirmasiNama: string): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (konfirmasiNama.trim() !== periode.nama) return { error: 'Nama periode yang diketik tidak cocok — penghapusan dibatalkan.' }

  const { error } = await createServerClient().from('pkg_periode').delete().eq('id', periodeId)
  if (error) return { error: error.message }
  segarkan()
  revalidatePath('/guru', 'layout')
  revalidatePath('/karyawan', 'layout')
  return { success: true }
}

export interface InputJadwal {
  buka_isi: string | null
  tutup_isi: string | null
  tutup_ko: string | null
  cutoff_data: string | null
}

export async function simpanJadwalAction(periodeId: string, j: InputJadwal): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (periode.status === 'final') return { error: TERKUNCI }
  const rapi = (t: string | null) => (t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null)
  const { error } = await createServerClient().from('pkg_periode').update({
    buka_isi: rapi(j.buka_isi), tutup_isi: rapi(j.tutup_isi), tutup_ko: rapi(j.tutup_ko), cutoff_data: rapi(j.cutoff_data),
    updated_at: new Date().toISOString(),
  }).eq('id', periodeId)
  if (error) return { error: error.message }
  segarkan()
  return { success: true }
}

// ── Peserta ──────────────────────────────────────────────────────

export async function tambahPesertaAction(periodeId: string, pilihan: { jenis: JenisPegawai; id: string }[]): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (periode.status === 'final') return { error: TERKUNCI }
  if (pilihan.length === 0) return { error: 'Pilih sedikitnya satu pegawai.' }

  const [pegawai, bank] = await Promise.all([getCalonPeserta(), getBank(periodeId)])
  const peta = new Map(pegawai.map(p => [kunciPegawai(p.jenis, p.id), p]))
  // Role pengurus → kode peran jabatan (mis. kumik → KK), diambil dari bank periode ini.
  const peranDariRole = new Map<string, string>()
  for (const r of bank.peran) for (const role of r.user_role_terkait) peranDariRole.set(role, r.kode)
  const gabung = periode.konfigurasi.gabung_rapor ?? {}

  const db = createServerClient()
  const { data: ada } = await db.from('pkg_peserta').select('pegawai_jenis, pegawai_id').eq('periode_id', periodeId)
  const sudah = new Set((ada ?? []).map(a => kunciPegawai(a.pegawai_jenis, a.pegawai_id)))

  const baris = []
  for (const { jenis, id } of pilihan) {
    if (!JENIS.includes(jenis)) continue
    const p = peta.get(kunciPegawai(jenis, id))
    if (!p || sudah.has(kunciPegawai(jenis, id))) continue
    const peranJabatan = p.role ? peranDariRole.get(p.role) : undefined
    // Usulan awal, bisa diubah di tab Peserta: pengurus → rapor jabatannya
    // (+ Guru Qur'an bila jabatannya merangkap guru, mis. Humas & Koord. Ekstra);
    // guru biasa → rapor Guru Qur'an dengan modul Qur'an reguler.
    const rapor = peranJabatan ? (gabung[peranJabatan] ?? [peranJabatan]) : jenis === 'teacher' ? [RAPOR_GURU] : []
    baris.push({
      periode_id: periodeId, pegawai_jenis: jenis, pegawai_id: id, user_id: p.userId,
      nama: p.nama, sapaan: p.sapaan, rapor,
      porsi_mengajar: rapor.includes(RAPOR_GURU) ? { GQ: 1 } : {},
      lampiran: [],
      jabatan: peranJabatan ? [{ peran: peranJabatan, porsi: 1 }] : [],
    })
  }
  if (baris.length === 0) return { error: 'Semua pegawai yang dipilih sudah terdaftar.' }
  const { data: baru, error } = await db.from('pkg_peserta').insert(baris).select('*')
  if (error) return { error: error.message }
  for (const b of baru ?? []) await sinkronPenugasan(b as PkgPeserta)
  segarkan()
  return { success: true }
}

export async function hapusPesertaAction(pesertaId: string): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const peserta = await bacaPeserta(pesertaId)
  if (!peserta) return { error: 'Peserta tidak ditemukan.' }
  if (peserta.periode.status === 'final') return { error: TERKUNCI }
  const db = createServerClient()
  const { count } = await db.from('pkg_penugasan').select('id', { count: 'exact', head: true })
    .eq('peserta_id', pesertaId).in('status', ['draf', 'terkirim'])
  if (count) return { error: 'Penilaian untuk pegawai ini sudah mulai diisi. Ubah statusnya menjadi "dikecualikan" agar jawabannya tidak hilang.' }
  const { error } = await db.from('pkg_peserta').delete().eq('id', pesertaId)
  if (error) return { error: error.message }
  segarkan()
  return { success: true }
}

export interface InputPeserta {
  /** Rapor yang dipakai, mis. ['HM','GR']. */
  rapor: string[]
  /** Modul rapor Guru Qur'an (GQ, GE/GN, GK). */
  modul: string[]
  /** Modul yang dinilai sebagai lampiran saja (mis. GE milik pengurus). */
  lampiran: string[]
  status: 'aktif' | 'dikecualikan'
  catatan: string
}

export async function simpanPesertaAction(pesertaId: string, i: InputPeserta): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const peserta = await bacaPeserta(pesertaId)
  if (!peserta) return { error: 'Peserta tidak ditemukan.' }
  if (peserta.periode.status === 'final') return { error: TERKUNCI }

  const sahRapor = new Set((peserta.periode.konfigurasi.rapor ?? []).map(r => r.kode))
  const modulSah = MODUL_GURU as readonly string[]
  const rapor = [...new Set(i.rapor)]
  const modul = [...new Set(i.modul)]
  const lampiran = [...new Set(i.lampiran)]
  if (rapor.length === 0) return { error: 'Pilih sedikitnya satu rapor.' }
  if (rapor.length > 2) return { error: 'Satu pegawai paling banyak memakai dua rapor (jabatan + Guru Qur\'an).' }
  if (rapor.some(r => !sahRapor.has(r))) return { error: 'Rapor tidak dikenal di bank periode ini.' }
  if (modul.some(m => !modulSah.includes(m)) || lampiran.some(m => !modulSah.includes(m))) return { error: 'Modul tidak dikenal.' }
  if (modul.length > 0 && !rapor.includes(RAPOR_GURU)) return { error: 'Modul hanya berlaku untuk rapor Guru Qur\'an.' }
  if (rapor.includes(RAPOR_GURU) && modul.length === 0) return { error: 'Rapor Guru Qur\'an butuh sedikitnya satu modul.' }
  if (modul.includes('GE') && modul.includes('GN')) return { error: 'Pilih Guru Ekstra ATAU Dukungan Ekstra RQ, bukan keduanya.' }
  if (lampiran.some(m => modul.includes(m))) return { error: 'Modul yang sudah dihitung di rapor tidak perlu dijadikan lampiran.' }
  if (i.status !== 'aktif' && i.status !== 'dikecualikan') return { error: 'Status peserta tidak dikenal.' }

  // Urutan rapor: jabatan dulu, Guru Qur'an terakhir.
  rapor.sort((a, b) => (a === RAPOR_GURU ? 1 : 0) - (b === RAPOR_GURU ? 1 : 0))
  const baru = {
    rapor,
    porsi_mengajar: Object.fromEntries(modul.map(m => [m, 1])),
    lampiran,
    status: i.status,
    catatan: i.catatan.trim().slice(0, 500),
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await createServerClient().from('pkg_peserta').update(baru).eq('id', pesertaId).select('*').single()
  if (error) return { error: error.message }
  await sinkronPenugasan(data as PkgPeserta)
  segarkan()
  return { success: true }
}

// ── Penugasan ────────────────────────────────────────────────────

/**
 * Menjaga baris penugasan yang SELALU ada tanpa perlu dipilih: self (S) dan
 * Kepala RQ (K) untuk tiap rapor, dan self untuk tiap modul lampiran. Baris
 * yang lingkupnya sudah tidak berlaku dibuang selama belum diisi; yang sudah
 * ada jawabannya dibiarkan agar tak hilang.
 */
async function sinkronPenugasan(p: PkgPeserta): Promise<void> {
  const db = createServerClient()
  const kepala = await getKepalaRq()
  const rapor = p.rapor ?? []
  const lampiran = p.lampiran ?? []
  const modul = Object.keys(p.porsi_mengajar ?? {})
  const lingkup = [...rapor, ...lampiran]
  const sah = new Set([...rapor, ...lampiran, ...modul])

  const perlu: Omit<PkgPenugasan, 'id' | 'status' | 'dikirim_at'>[] = []
  if (p.status === 'aktif') {
    for (const l of lingkup) {
      perlu.push({ periode_id: p.periode_id, peserta_id: p.id, penilai_jenis: p.pegawai_jenis, penilai_id: p.pegawai_id, tipe: 'S', lingkup: l })
      if (kepala && rapor.includes(l)) perlu.push({ periode_id: p.periode_id, peserta_id: p.id, penilai_jenis: 'user', penilai_id: kepala.id, tipe: 'K', lingkup: l })
    }
  }
  if (perlu.length) {
    // ignoreDuplicates: baris yang sudah ada (mungkin sudah berisi jawaban) tidak disentuh.
    await db.from('pkg_penugasan').upsert(perlu, { onConflict: 'peserta_id,penilai_jenis,penilai_id,tipe,lingkup', ignoreDuplicates: true })
  }

  const { data: semua } = await db.from('pkg_penugasan').select('id, tipe, lingkup, status').eq('peserta_id', p.id)
  const buang = (semua ?? []).filter(r =>
    r.status === 'belum' && (
      p.status !== 'aktif' ||
      (r.tipe === 'P' ? !rapor.includes(r.lingkup)
        : r.tipe === 'S' || r.tipe === 'K' ? !lingkup.includes(r.lingkup) || (r.tipe === 'K' && !rapor.includes(r.lingkup))
          : !sah.has(r.lingkup))
    ),
  ).map(r => r.id)
  if (buang.length) await db.from('pkg_penugasan').delete().in('id', buang)
}

/** Membangun ulang baris S/K untuk semua peserta — dipakai bila akun Kepala RQ berganti. */
export async function sinkronSemuaPenugasanAction(periodeId: string): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const periode = await bacaPeriode(periodeId)
  if (!periode) return { error: 'Periode tidak ditemukan.' }
  if (periode.status === 'final') return { error: TERKUNCI }
  const { data } = await createServerClient().from('pkg_peserta').select('*').eq('periode_id', periodeId)
  for (const p of (data ?? []) as PkgPeserta[]) await sinkronPenugasan(p)
  segarkan()
  return { success: true }
}

/**
 * Menetapkan atasan internal (KO) atau penilai eksternal (E) untuk satu
 * lingkup — rapor (SM, KU, GR, …) atau modul (GE, GN, GK; termasuk lampiran).
 * `penilai` null = mencabut.
 */
export async function simpanKoAction(
  pesertaId: string, lingkup: string, penilai: { jenis: JenisPegawai; id: string } | null, tipe: 'KO' | 'E' = 'KO',
): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const peserta = await bacaPeserta(pesertaId)
  if (!peserta) return { error: 'Peserta tidak ditemukan.' }
  if (peserta.periode.status === 'final') return { error: TERKUNCI }

  if (tipe !== 'KO' && tipe !== 'E') return { error: 'Tipe penilai tidak sah.' }
  const defRapor = (peserta.periode.konfigurasi.rapor ?? []).find(r => r.kode === lingkup)
  const sahLingkup = tipe === 'E'
    ? (peserta.rapor ?? []).filter(r => (peserta.periode.konfigurasi.rapor ?? []).some(d => d.kode === r && d.bobot.E > 0))
    : [...(peserta.rapor ?? []), ...Object.keys(peserta.porsi_mengajar ?? {}).filter(m => m !== 'GQ'), ...(peserta.lampiran ?? [])]
  if (!sahLingkup.includes(lingkup)) return { error: 'Lingkup itu tidak berlaku bagi pegawai ini.' }
  if (tipe === 'KO' && defRapor && !(defRapor.bobot.KO > 0)) return { error: `Rapor ${defRapor.nama} tidak memakai atasan internal.` }

  const db = createServerClient()
  const { data: lama } = await db.from('pkg_penugasan').select('id, status')
    .eq('peserta_id', pesertaId).eq('tipe', tipe).eq('lingkup', lingkup)
  const sudahIsi = (lama ?? []).some(r => r.status !== 'belum')

  if (!penilai) {
    if (sudahIsi) return { error: 'Penilai ini sudah mulai mengisi — penugasannya tidak bisa dicabut.' }
    await db.from('pkg_penugasan').delete().eq('peserta_id', pesertaId).eq('tipe', tipe).eq('lingkup', lingkup)
    segarkan()
    return { success: true }
  }
  if (!JENIS.includes(penilai.jenis)) return { error: 'Jenis penilai tidak dikenal.' }
  if ((penilai.jenis === peserta.pegawai_jenis && penilai.id === peserta.pegawai_id) || (penilai.jenis === 'user' && penilai.id === peserta.user_id)) {
    return { error: 'Pegawai tidak bisa menjadi koordinator penilai bagi dirinya sendiri.' }
  }
  if (!(await getSemuaPegawai()).some(p => p.jenis === penilai.jenis && p.id === penilai.id)) {
    return { error: 'Penilai tidak ditemukan atau sudah tidak aktif.' }
  }
  if (sudahIsi) return { error: 'Penilai lama sudah mulai mengisi — penggantiannya harus lewat kalibrasi, bukan penugasan ulang.' }

  await db.from('pkg_penugasan').delete().eq('peserta_id', pesertaId).eq('tipe', tipe).eq('lingkup', lingkup)
  const { error } = await db.from('pkg_penugasan').insert({
    periode_id: peserta.periode_id, peserta_id: pesertaId, penilai_jenis: penilai.jenis, penilai_id: penilai.id,
    tipe, lingkup,
  })
  if (error) return { error: error.message }
  segarkan()
  return { success: true }
}

/** Batas peer per rapor (Guru Qur'an dinilai hingga 5 sesama guru; Humas 3 koordinator). */
const MAKS_PEER = 6

/** Menetapkan daftar peer (penilai rekan) untuk satu rapor. */
export async function simpanPeerAction(pesertaId: string, lingkup: string, peer: { jenis: JenisPegawai; id: string }[]): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const peserta = await bacaPeserta(pesertaId)
  if (!peserta) return { error: 'Peserta tidak ditemukan.' }
  if (peserta.periode.status === 'final') return { error: TERKUNCI }
  if (!(peserta.rapor ?? []).includes(lingkup)) return { error: 'Rapor itu tidak berlaku bagi pegawai ini.' }

  const unik = [...new Map(peer.map(p => [kunciPegawai(p.jenis, p.id), p])).values()]
  if (unik.length > MAKS_PEER) return { error: `Peer paling banyak ${MAKS_PEER} orang.` }
  if (unik.some(p => (p.jenis === peserta.pegawai_jenis && p.id === peserta.pegawai_id) || (p.jenis === 'user' && p.id === peserta.user_id))) {
    return { error: 'Pegawai tidak bisa menjadi peer bagi dirinya sendiri.' }
  }
  const pegawai = await getSemuaPegawai()
  if (unik.some(p => !JENIS.includes(p.jenis) || !pegawai.some(x => x.jenis === p.jenis && x.id === p.id))) {
    return { error: 'Ada peer yang tidak ditemukan atau sudah tidak aktif.' }
  }

  const db = createServerClient()
  const { data: lama } = await db.from('pkg_penugasan').select('id, penilai_jenis, penilai_id, status')
    .eq('peserta_id', pesertaId).eq('tipe', 'P').eq('lingkup', lingkup)
  const tetap = new Set(unik.map(p => kunciPegawai(p.jenis, p.id)))
  const dicabut = (lama ?? []).filter(r => !tetap.has(kunciPegawai(r.penilai_jenis, r.penilai_id)))
  if (dicabut.some(r => r.status !== 'belum')) return { error: 'Ada peer yang sudah mulai mengisi — penugasannya tidak bisa dicabut.' }
  if (dicabut.length) await db.from('pkg_penugasan').delete().in('id', dicabut.map(r => r.id))

  const ada = new Set((lama ?? []).map(r => kunciPegawai(r.penilai_jenis, r.penilai_id)))
  const baru = unik.filter(p => !ada.has(kunciPegawai(p.jenis, p.id))).map(p => ({
    periode_id: peserta.periode_id, peserta_id: pesertaId, penilai_jenis: p.jenis, penilai_id: p.id,
    tipe: 'P', lingkup,
  }))
  if (baru.length) {
    const { error } = await db.from('pkg_penugasan').insert(baru)
    if (error) return { error: error.message }
  }
  segarkan()
  return { success: true }
}

// ── Input Kepala RQ ──────────────────────────────────────────────

export interface InputSkorKepala {
  itemId: string
  /** null = hapus isian (kecuali tidakBerlaku). */
  skor: number | null
  /** Butir ini tidak berlaku bagi pegawai (mis. TF02 bagi yang tak lagi ziyadah). */
  tidakBerlaku?: boolean
  mentah: string
  sumber: 'manual' | 'usulan'
  catatan: string
}

export interface InputPenyesuaian { kode: string; jumlah: number; catatan: string }

/**
 * Menyimpan input Kepala RQ untuk satu pegawai: skor item (beban kerja,
 * disiplin, tahsin, tahfidz) dan jumlah kejadian penyesuaian. Hanya item
 * ber-metode input_kepala yang boleh diisi di sini.
 */
export async function simpanInputKepalaAction(pesertaId: string, skor: InputSkorKepala[], penyesuaian: InputPenyesuaian[]): Promise<Hasil> {
  const izin = await pastikanKepala()
  if (!izin.ok) return { error: izin.error }
  const peserta = await bacaPeserta(pesertaId)
  if (!peserta) return { error: 'Peserta tidak ditemukan.' }
  if (peserta.periode.status === 'final') return { error: TERKUNCI }

  const bank = await getBank(peserta.periode_id)
  const sahItem = new Set(bank.items.filter(i => diinputKepala(i.metode)).map(i => i.id))
  const sahPenyesuaian = new Set((peserta.periode.konfigurasi.penyesuaian ?? []).map(p => p.kode))
  if (skor.some(s => !sahItem.has(s.itemId))) return { error: 'Ada butir yang bukan butir input Kepala RQ.' }
  if (skor.some(s => s.skor !== null && (!Number.isInteger(s.skor) || s.skor < 0 || s.skor > 4))) {
    return { error: 'Skor harus bilangan bulat 0–4.' }
  }
  if (penyesuaian.some(p => !sahPenyesuaian.has(p.kode) || !Number.isInteger(p.jumlah) || p.jumlah < 0 || p.jumlah > 20)) {
    return { error: 'Penyesuaian tidak sah.' }
  }

  const db = createServerClient()
  const sekarang = new Date().toISOString()

  const isi = skor.filter(s => s.skor !== null || s.tidakBerlaku).map(s => ({
    periode_id: peserta.periode_id, peserta_id: pesertaId, item_id: s.itemId, skor: s.tidakBerlaku ? null : s.skor,
    nilai_mentah: s.mentah.trim().slice(0, 100), sumber: s.sumber === 'usulan' ? 'usulan' : 'manual',
    catatan: s.catatan.trim().slice(0, 500), updated_at: sekarang,
  }))
  const kosong = skor.filter(s => s.skor === null && !s.tidakBerlaku).map(s => s.itemId)
  if (isi.length) {
    const { error } = await db.from('pkg_input_kepala').upsert(isi, { onConflict: 'peserta_id,item_id' })
    if (error) return { error: error.message }
  }
  if (kosong.length) await db.from('pkg_input_kepala').delete().eq('peserta_id', pesertaId).in('item_id', kosong)

  const adaJumlah = penyesuaian.filter(p => p.jumlah > 0).map(p => ({
    periode_id: peserta.periode_id, peserta_id: pesertaId, kode: p.kode, jumlah: p.jumlah,
    catatan: p.catatan.trim().slice(0, 500), updated_at: sekarang,
  }))
  const nol = penyesuaian.filter(p => p.jumlah === 0).map(p => p.kode)
  if (adaJumlah.length) {
    const { error } = await db.from('pkg_penyesuaian').upsert(adaJumlah, { onConflict: 'peserta_id,kode' })
    if (error) return { error: error.message }
  }
  if (nol.length) await db.from('pkg_penyesuaian').delete().eq('peserta_id', pesertaId).in('kode', nol)

  segarkan()
  return { success: true }
}

import { createServerClient } from '@/lib/supabase/server'
import { teksBaris } from '@/lib/rq/status-tahsin'
import { getInfoSurat } from '@/lib/data/nama-surat'
import { metodeNonSiswa } from '@/lib/tahsin'
import type { TahsinStatus } from '@/types'

/**
 * Peserta ekstra dari luar LHI (0122) — data & setoran tahsinnya terpisah dari
 * students/tahsin_logs: mereka bukan siswa dan tidak masuk capaian sekolah.
 *
 * Posisi TIDAK disimpan. Ia dibaca dari setoran terbaru menurut tanggal
 * (lalu waktu input), atau penempatan awal bila belum pernah setor — jadi
 * setoran susulan tidak bisa memundurkan posisi, dan menghapus setoran
 * langsung mengembalikannya.
 *
 * Pengecualian (0133): koordinator boleh menetapkan posisi lewat Ubah capaian.
 * Koreksi itu menang atas setoran yang lebih lama, dan kalah oleh setoran
 * sesudahnya — lihat setelahKoreksi().
 */

const tabelHilang = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === '42703')

export interface JilidLuar { id: string; method_id: string; label: string; order_num: number; total_pages: number | null; is_quran: boolean }
export interface MetodeLuar { id: string; name: string; jilid: JilidLuar[] }

export interface SetoranLuar {
  id: string
  tanggal: string
  jilid_id: string | null
  jilid: string | null
  halaman: number | null
  baris_dari: number | null
  baris_ke: number | null
  status: TahsinStatus
  catatan: string
  slot_id: string | null
  created_at: string
}

export interface PosisiLuar { method_id: string | null; jilid_id: string | null; halaman: number | null }

export type JenisTahfidzLuar = 'ziyadah' | 'murojaah'

/** Setoran tahfidz peserta luar (0123). */
export interface SetoranTahfidzLuar {
  id: string
  tanggal: string
  jenis: JenisTahfidzLuar
  surat_id: number
  ayat_dari: number
  ayat_ke: number
  /** Mis. "Al-Mulk 1–10". */
  ringkas: string
  created_at: string
}

/** Posisi hafalan dalam angka — untuk mengisi awal form Ubah capaian. */
export interface PosisiTahfidzLuar { surat_id: number; ayat_dari: number; ayat_ke: number }

export interface PesertaLuar {
  id: string
  nama: string
  method_id: string | null
  /** Posisi sekarang — halaman yang dibaca pertemuan berikutnya. */
  posisi: PosisiLuar
  /** Posisi hafalan sekarang dalam angka; null = belum ada. */
  tahfidz: PosisiTahfidzLuar | null
  /** true = posisi tahsin / hafalan yang tampil berasal dari koreksi koordinator (0133). */
  dikoreksi: { tahsin: boolean; tahfidz: boolean }
  /** Teks pendek posisi, mis. "Jilid 2 hal. 14" / "Belum ditempatkan". */
  teksPosisi: string
  setoran: SetoranLuar[]
  /** Posisi akhir hafalan: ziyadah terbaru menurut tanggal, mis. "Al-Mulk 1–10". Null = belum ada. */
  posisiTahfidz: string | null
  setoranTahfidz: SetoranTahfidzLuar[]
}
/**
 * Metode yang boleh dipilih untuk peserta non-LHI — METODE_NON_SISWA (UMMI,
 * UMMI Dewasa, Syajaroh) — beserta tahapnya (tanpa tahap akhir "Lulus Tahsin").
 */
export async function getMetodeLuar(): Promise<MetodeLuar[]> {
  const supabase = createServerClient()
  const [{ data: m }, { data: j }] = await Promise.all([
    supabase.from('tahsin_methods').select('id, name').eq('is_active', true),
    supabase.from('jilid_levels').select('id, method_id, label, order_num, total_pages, is_quran').eq('is_terminal', false).order('order_num'),
  ])
  const jilid = (j ?? []) as JilidLuar[]
  return metodeNonSiswa((m ?? []) as { id: string; name: string }[]).map(x => ({ ...x, jilid: jilid.filter(y => y.method_id === x.id) }))
}

/** Posisi sesudah satu setoran: lulus maju satu halaman (berhenti di halaman terakhir buku), lainnya menahan. */
export function posisiSesudah(s: Pick<SetoranLuar, 'jilid_id' | 'halaman' | 'status'>, totalHalaman: number | null): Pick<PosisiLuar, 'jilid_id' | 'halaman'> {
  if (s.status !== 'lulus' || s.halaman === null) return { jilid_id: s.jilid_id, halaman: s.halaman }
  const batas = totalHalaman ?? 604
  return { jilid_id: s.jilid_id, halaman: Math.min(s.halaman + 1, batas) }
}

/**
 * true bila setoran ini lebih baru daripada koreksi koordinator pada `at`.
 * Urutannya sama dengan urutan setoran: tanggal dulu (tanggal WIB koreksi),
 * lalu waktu input — jadi setoran susulan bertanggal lampau tidak menimpa koreksi.
 */
export function setelahKoreksi(s: { tanggal: string; created_at: string }, at: string | null): boolean {
  if (!at) return true
  const tglKoreksi = new Date(Date.parse(at) + 7 * 3600_000).toISOString().slice(0, 10)
  if (s.tanggal !== tglKoreksi) return s.tanggal > tglKoreksi
  return Date.parse(s.created_at) > Date.parse(at)
}

type BarisPeserta = {
  id: string; nama: string; method_id: string | null; jilid_id: string | null; halaman: number | null
  koreksi_tahsin_at?: string | null
  tahfidz_surat_id?: number | null; tahfidz_ayat_dari?: number | null; tahfidz_ayat_ke?: number | null
  koreksi_tahfidz_at?: string | null
}

/**
 * Peserta luar untuk sekumpulan booking (kunci = booking id), beserta setoran
 * sejak `dari` (kosongkan untuk semua). `tabelAda` false bila 0122 belum dijalankan;
 * `koreksiAda` false bila kolom koreksi 0133 belum ada.
 */
export async function getPesertaLuar(bookingIds: string[], dari?: string): Promise<{ tabelAda: boolean; tahfidzAda: boolean; koreksiAda: boolean; peserta: Map<string, PesertaLuar> }> {
  const hasil = new Map<string, PesertaLuar>()
  if (bookingIds.length === 0) return { tabelAda: true, tahfidzAda: true, koreksiAda: true, peserta: hasil }
  const supabase = createServerClient()
  const { data: bRows, error } = await supabase.from('ekstra_booking').select('id, peserta_luar_id').in('id', bookingIds)
  if (tabelHilang(error)) return { tabelAda: false, tahfidzAda: false, koreksiAda: false, peserta: hasil }
  const tautan = ((bRows ?? []) as { id: string; peserta_luar_id: string | null }[]).filter(b => b.peserta_luar_id)
  const pids = [...new Set(tautan.map(b => b.peserta_luar_id!))]
  if (pids.length === 0) return { tabelAda: true, tahfidzAda: true, koreksiAda: true, peserta: hasil }

  // Kolom koreksi (0133) dibaca bila ada; sebelum migrasi jatuh ke kolom lama.
  const bacaPeserta = async () => {
    const r = await supabase.from('ekstra_peserta_luar')
      .select('id, nama, method_id, jilid_id, halaman, koreksi_tahsin_at, tahfidz_surat_id, tahfidz_ayat_dari, tahfidz_ayat_ke, koreksi_tahfidz_at').in('id', pids)
    if (!tabelHilang(r.error)) return { rows: (r.data ?? []) as BarisPeserta[], koreksiAda: true }
    const lama = await supabase.from('ekstra_peserta_luar').select('id, nama, method_id, jilid_id, halaman').in('id', pids)
    return { rows: (lama.data ?? []) as BarisPeserta[], koreksiAda: false }
  }

  const [{ rows: pRows, koreksiAda }, { data: sRows }, { data: jRows }, tfRes, surat] = await Promise.all([
    bacaPeserta(),
    // Semua setoran dibaca untuk posisi; `dari` hanya menyaring daftar yang dikembalikan.
    supabase.from('ekstra_setoran_luar')
      .select('id, peserta_id, tanggal, jilid_id, halaman, baris_dari, baris_ke, status, catatan, slot_id, created_at')
      .in('peserta_id', pids).order('tanggal').order('created_at'),
    supabase.from('jilid_levels').select('id, method_id, label, total_pages'),
    supabase.from('ekstra_setoran_tahfidz_luar')
      .select('id, peserta_id, tanggal, jenis, surat_id, ayat_dari, ayat_ke, created_at')
      .in('peserta_id', pids).order('tanggal').order('created_at'),
    getInfoSurat(),
  ])
  const tahfidzAda = !tabelHilang(tfRes.error)
  const namaSurat = (id: number) => surat.get(id)?.name_latin ?? `Surat ${id}`
  const semuaTf = ((tfRes.data ?? []) as (Omit<SetoranTahfidzLuar, 'ringkas'> & { peserta_id: string })[])
    .map(t => ({ ...t, ringkas: `${namaSurat(t.surat_id)} ${t.ayat_dari === t.ayat_ke ? t.ayat_dari : `${t.ayat_dari}–${t.ayat_ke}`}` }))
  const jilid = new Map(((jRows ?? []) as { id: string; method_id: string; label: string; total_pages: number | null }[]).map(j => [j.id, j]))
  type Baris = Omit<SetoranLuar, 'jilid'> & { peserta_id: string }
  const semua = (sRows ?? []) as Baris[]

  for (const p of pRows) {
    const milik = semua.filter(s => s.peserta_id === p.id)
    const tf = semuaTf.filter(t => t.peserta_id === p.id)

    // Tahsin: setoran terakhir, kecuali koordinator mengoreksi sesudahnya.
    const akhir = milik.at(-1)
    const pakaiSetoran = !!akhir && setelahKoreksi(akhir, p.koreksi_tahsin_at ?? null)
    const lanjut = akhir && pakaiSetoran ? posisiSesudah(akhir, akhir.jilid_id ? jilid.get(akhir.jilid_id)?.total_pages ?? null : null) : null
    const posisi: PosisiLuar = lanjut
      ? { method_id: (lanjut.jilid_id && jilid.get(lanjut.jilid_id)?.method_id) || p.method_id, ...lanjut }
      : { method_id: (p.jilid_id && jilid.get(p.jilid_id)?.method_id) || p.method_id, jilid_id: p.jilid_id, halaman: p.halaman }
    const label = posisi.jilid_id ? jilid.get(posisi.jilid_id)?.label ?? null : null

    // Hafalan: ziyadah terakhir, kecuali koordinator mengoreksi sesudahnya.
    const ziyadah = tf.filter(t => t.jenis === 'ziyadah').at(-1)
    const koreksiTf = p.koreksi_tahfidz_at && p.tahfidz_surat_id && p.tahfidz_ayat_dari && p.tahfidz_ayat_ke
      ? { surat_id: p.tahfidz_surat_id, ayat_dari: p.tahfidz_ayat_dari, ayat_ke: p.tahfidz_ayat_ke } : null
    const tfDariKoreksi = !!koreksiTf && (!ziyadah || !setelahKoreksi(ziyadah, p.koreksi_tahfidz_at!))
    const tahfidz: PosisiTahfidzLuar | null = tfDariKoreksi ? koreksiTf
      : ziyadah ? { surat_id: ziyadah.surat_id, ayat_dari: ziyadah.ayat_dari, ayat_ke: ziyadah.ayat_ke } : null
    const ringkasTf = (t: PosisiTahfidzLuar) => `${namaSurat(t.surat_id)} ${t.ayat_dari === t.ayat_ke ? t.ayat_dari : `${t.ayat_dari}–${t.ayat_ke}`}`

    const isi: PesertaLuar = {
      id: p.id,
      nama: p.nama,
      method_id: p.method_id,
      posisi,
      tahfidz,
      dikoreksi: { tahsin: !!p.koreksi_tahsin_at && !pakaiSetoran, tahfidz: tfDariKoreksi },
      teksPosisi: label ? `${label}${posisi.halaman ? ` hal. ${posisi.halaman}` : ''}` : 'Belum ditempatkan',
      setoran: milik.filter(s => !dari || s.tanggal >= dari).map(s => ({ ...s, jilid: s.jilid_id ? jilid.get(s.jilid_id)?.label ?? null : null })),
      posisiTahfidz: tahfidz ? ringkasTf(tahfidz) : null,
      setoranTahfidz: tf.filter(t => !dari || t.tanggal >= dari),
    }
    for (const b of tautan.filter(t => t.peserta_luar_id === p.id)) hasil.set(b.id, isi)
  }
  return { tabelAda: true, tahfidzAda, koreksiAda, peserta: hasil }
}

/** Ringkas satu setoran, mis. "Jilid 2 hal. 14 baris 1–5 · Tetap". */
export function ringkasSetoranLuar(s: Pick<SetoranLuar, 'jilid' | 'halaman' | 'baris_dari' | 'baris_ke'>): string {
  return [s.jilid, s.halaman ? `hal. ${s.halaman}` : null, teksBaris(s.baris_dari, s.baris_ke)].filter(Boolean).join(' ')
}

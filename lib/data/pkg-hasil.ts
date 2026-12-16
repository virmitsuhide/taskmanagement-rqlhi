import { createServerClient } from '@/lib/supabase/server'
import { getBank, getInputKepala, getPenugasan, getPenyesuaian, getPeserta, semuaBaris } from '@/lib/data/pkg'
import type { JawabanHitung } from '@/lib/pkg/hitung'
import { AWALAN_DASAR } from '@/lib/pkg/kompilasi'
import { BATAS_KOMENTAR_DASAR } from '@/lib/pkg/formulir'
import { susunRapor, type JawabanRefleksiRapor, type RaporPkg } from '@/lib/pkg/rapor'
import { bentukKomponen, type PkgPersetujuan, type PkgPeriode, type PkgPeserta, type TipePenilai } from '@/lib/pkg/types'

/**
 * Hasil PKG: dihitung langsung dari jawaban selama periode berjalan, dan dibaca
 * dari foto (pkg_hasil) sesudah final. Foto dibuat SEKALI saat final — rapor
 * yang sudah dibagikan tidak ikut bergeser bila bank soal atau akun berubah.
 */

const TABEL_HILANG = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205')

/** `in()` dengan ratusan UUID melewati batas panjang URL; dibagi per potongan. */
function potong<T>(xs: T[], n: number): T[][] {
  const hasil: T[][] = []
  for (let i = 0; i < xs.length; i += n) hasil.push(xs.slice(i, i + n))
  return hasil
}

export interface HasilPeserta {
  peserta: PkgPeserta
  rapor: RaporPkg
  /** Jawaban refleksi terkirim apa adanya (untuk kompilasi Kepala RQ); tidak ada bila dibaca dari foto. */
  komentar?: JawabanRefleksiRapor[]
}

/** Menghitung rapor SEMUA peserta aktif dari jawaban terkirim. Selalu langsung dari sumber. */
export async function hitungSemuaRapor(periode: PkgPeriode): Promise<HasilPeserta[]> {
  const [bank, semuaPeserta, penugasan, inputKepala, penyesuaian] = await Promise.all([
    getBank(periode.id), getPeserta(periode.id), getPenugasan(periode.id),
    getInputKepala(periode.id), getPenyesuaian(periode.id),
  ])
  const peserta = semuaPeserta.filter(p => p.status === 'aktif')
  const db = createServerClient()

  // Hanya penugasan yang sudah DIKIRIM yang dihitung: draf setengah jadi tidak
  // boleh menggeser nilai siapa pun.
  const terkirim = penugasan.filter(t => t.status === 'terkirim')
  const penugasanById = new Map(terkirim.map(t => [t.id, t]))
  const itemById = new Map(bank.items.map(i => [i.id, i]))

  const ids = potong(terkirim.map(t => t.id), 80)
  const jawabanBaris = (await Promise.all(ids.map(c => semuaBaris<{ penugasan_id: string; item_id: string; skor: number }>('jawaban',
    (dari, sampai) => db.from('pkg_jawaban').select('penugasan_id, item_id, skor').in('penugasan_id', c).order('id').range(dari, sampai))))).flat()
  const dasarBaris = (await Promise.all(ids.map(c => semuaBaris<{ penugasan_id: string; komponen: string; nilai: number | string | null; komentar: string }>('form dasar',
    async (dari, sampai) => {
      const r = await db.from('pkg_jawaban_dasar').select('penugasan_id, komponen, nilai, komentar').in('penugasan_id', c).order('id').range(dari, sampai)
      // Migrasi 0136 belum dijalankan: belum ada isian form dasar.
      return TABEL_HILANG(r.error) ? { data: [], error: null } : r
    })))).flat()
  const refleksiBaris = (await Promise.all(ids.map(c => semuaBaris<{ penugasan_id: string; kode: string; jawaban: string }>('refleksi',
    (dari, sampai) => db.from('pkg_refleksi_jawaban').select('penugasan_id, kode, jawaban').in('penugasan_id', c).order('id').range(dari, sampai))))).flat()

  // Satu penilai menjawab sebuah butir sekali, walau pegawainya punya dua rapor:
  // jawabannya ikut ke setiap rapor yang tercakup lingkup penugasannya (TERKIRIM saja).
  const kunciOrang = (t: { peserta_id: string; tipe: string; penilai_jenis: string; penilai_id: string }) =>
    `${t.peserta_id}|${t.tipe}|${t.penilai_jenis}:${t.penilai_id}`
  const lingkupOrang = new Map<string, string[]>()
  for (const t of terkirim) lingkupOrang.set(kunciOrang(t), [...(lingkupOrang.get(kunciOrang(t)) ?? []), t.lingkup])

  // Bentuk tiap komponen per orang (0138): isian bentuk yang TIDAK dipilih untuk
  // komponen itu tidak dihitung (penilai yang beralih bisa masih menyimpan keduanya).
  const defDasar = new Map((periode.konfigurasi.form_dasar ?? []).map(d => [d.komponen, d]))
  const komponenKelompok = new Map(bank.kelompok.map(k => [k.kode, k.komponen]))
  const pakaiDasar = (t: (typeof terkirim)[number], komponen: string) => defDasar.has(komponen) && bentukKomponen(t, komponen) === 'dasar'
  // Jawaban rinci modul lampiran tetap dihitung walau komponennya memakai form dasar.
  const lampiranPeserta = new Map(peserta.map(p => [p.id, p.lampiran ?? []]))
  const rinciTerpakai = (t: (typeof terkirim)[number], komponen: string) =>
    !pakaiDasar(t, komponen) || (lampiranPeserta.get(t.peserta_id) ?? []).includes(t.lingkup)

  const jawabanPer = new Map<string, JawabanHitung[]>()
  // Komentar form dasar → kompilasi Kepala RQ saja (tidak ikut lembar rapor pegawai).
  // Nilai setara A → Kelebihan, setara D/E → Perlu diperbaiki, selebihnya "Komentar form dasar".
  const komentarDasarPer = new Map<string, JawabanRefleksiRapor[]>()
  for (const d of dasarBaris) {
    const t = penugasanById.get(d.penugasan_id)
    if (!t || !pakaiDasar(t, d.komponen)) continue
    const def = defDasar.get(d.komponen)
    const nilai = d.nilai === null ? null : Number(d.nilai)
    if ((d.komentar ?? '').trim() && def) {
      const kategori = nilai === null ? undefined
        : nilai >= BATAS_KOMENTAR_DASAR.atas * def.maks ? 'kelebihan' as const
          : nilai <= BATAS_KOMENTAR_DASAR.bawah * def.maks ? 'kekurangan' as const : undefined
      komentarDasarPer.set(t.peserta_id, [...(komentarDasarPer.get(t.peserta_id) ?? []), {
        kode: `${AWALAN_DASAR}${d.komponen}`, tipe: t.tipe as TipePenilai, penilai: `${t.penilai_jenis}:${t.penilai_id}`, kategori,
        teks: `${def.nama}${nilai === null ? '' : ` (${String(nilai).replace('.', ',')}/${def.maks})`}: ${d.komentar.trim()}`,
      }])
    }
    // "Tidak cukup mengamati": komponen ini dirata-rata dari penilai lain saja.
    if (nilai === null) continue
    jawabanPer.set(t.peserta_id, [...(jawabanPer.get(t.peserta_id) ?? []), {
      itemKode: '', dasar: d.komponen, tipe: t.tipe, skor: nilai,
      penilai: `${t.penilai_jenis}:${t.penilai_id}`, lingkup: lingkupOrang.get(kunciOrang(t)) ?? [t.lingkup],
    }])
  }
  for (const j of jawabanBaris) {
    const t = penugasanById.get(j.penugasan_id)
    const item = itemById.get(j.item_id)
    if (!t || !item || !rinciTerpakai(t, komponenKelompok.get(item.kelompok) ?? '')) continue
    jawabanPer.set(t.peserta_id, [...(jawabanPer.get(t.peserta_id) ?? []), {
      itemKode: item.kode, tipe: t.tipe, skor: j.skor,
      penilai: `${t.penilai_jenis}:${t.penilai_id}`, lingkup: lingkupOrang.get(kunciOrang(t)) ?? [t.lingkup],
    }])
  }
  const refleksiPer = new Map<string, JawabanRefleksiRapor[]>()
  for (const r of refleksiBaris) {
    const t = penugasanById.get(r.penugasan_id)
    if (!t) continue
    refleksiPer.set(t.peserta_id, [...(refleksiPer.get(t.peserta_id) ?? []), { kode: r.kode, tipe: t.tipe as TipePenilai, teks: r.jawaban, penilai: `${t.penilai_jenis}:${t.penilai_id}` }])
  }

  return peserta.map(p => {
    const peer = new Set(terkirim.filter(t => t.peserta_id === p.id && t.tipe === 'P').map(t => `${t.penilai_jenis}:${t.penilai_id}`))
    const peerDitugaskan = new Set(penugasan.filter(t => t.peserta_id === p.id && t.tipe === 'P').map(t => `${t.penilai_jenis}:${t.penilai_id}`)).size
    const kepala: Record<string, number | null> = {}
    for (const r of inputKepala.filter(x => x.peserta_id === p.id)) {
      const item = itemById.get(r.item_id)
      if (item) kepala[item.kode] = r.skor
    }
    return {
      peserta: p,
      komentar: [...(refleksiPer.get(p.id) ?? []), ...(komentarDasarPer.get(p.id) ?? [])],
      rapor: susunRapor({
        periode, peserta: p, kelompok: bank.kelompok, items: bank.items, peran: bank.peran,
        jawaban: jawabanPer.get(p.id) ?? [], inputKepala: kepala,
        penyesuaian: penyesuaian.filter(x => x.peserta_id === p.id),
        refleksi: refleksiPer.get(p.id) ?? [], peerTerkirim: peer.size, peerDitugaskan,
      }),
    }
  })
}

/** Rapor semua peserta: dari foto bila periode sudah final, selain itu hitungan langsung. */
export async function getSemuaRapor(periode: PkgPeriode): Promise<{ hasil: HasilPeserta[]; dariFoto: boolean }> {
  if (periode.status === 'final') {
    const foto = await getFoto(periode.id)
    if (foto && foto.length > 0) {
      const peserta = new Map((await getPeserta(periode.id)).map(p => [p.id, p]))
      return {
        dariFoto: true,
        hasil: foto.filter(f => peserta.has(f.peserta_id)).map(f => ({ peserta: peserta.get(f.peserta_id)!, rapor: f.rapor })),
      }
    }
  }
  return { hasil: await hitungSemuaRapor(periode), dariFoto: false }
}

export async function getRaporPeserta(periode: PkgPeriode, pesertaId: string): Promise<{ hasil: HasilPeserta; dariFoto: boolean } | null> {
  const { hasil, dariFoto } = await getSemuaRapor(periode)
  const h = hasil.find(x => x.peserta.id === pesertaId)
  return h ? { hasil: h, dariFoto } : null
}

interface Foto { peserta_id: string; rapor: RaporPkg }

async function getFoto(periodeId: string): Promise<Foto[] | null> {
  const { data, error } = await createServerClient().from('pkg_hasil').select('peserta_id, rapor').eq('periode_id', periodeId)
  if (error) {
    if (TABEL_HILANG(error)) return null
    throw new Error(`PKG: gagal membaca hasil — ${error.message}`)
  }
  return (data ?? []) as Foto[]
}

/**
 * Menyimpan foto rapor semua peserta aktif (menimpa foto lama). Dipanggil
 * tepat sebelum status periode menjadi final.
 */
export async function bekukanHasil(periode: PkgPeriode): Promise<{ error: string } | { jumlah: number }> {
  const db = createServerClient()
  const { error: tes } = await db.from('pkg_hasil').select('id', { head: true, count: 'exact' }).limit(1)
  if (tes) return { error: TABEL_HILANG(tes) ? 'Tabel hasil PKG belum ada: jalankan drizzle/0130_pkg_hasil_PASTE_TO_SUPABASE.sql di Supabase.' : tes.message }

  const hitung = await hitungSemuaRapor(periode)
  const sekarang = new Date().toISOString()
  const baris = hitung.map(({ peserta, rapor }) => ({
    periode_id: periode.id, peserta_id: peserta.id, nilai_akhir: rapor.akhir,
    predikat: rapor.predikat?.huruf ?? '', lengkap: rapor.lengkap, rapor, dikunci_at: sekarang,
  }))
  const hapus = await db.from('pkg_hasil').delete().eq('periode_id', periode.id)
  if (hapus.error) return { error: hapus.error.message }
  if (baris.length) {
    const { error } = await db.from('pkg_hasil').insert(baris)
    if (error) return { error: error.message }
  }
  return { jumlah: baris.length }
}

export async function getPersetujuan(periodeId: string): Promise<PkgPersetujuan[]> {
  const { data, error } = await createServerClient().from('pkg_persetujuan').select('*').eq('periode_id', periodeId)
  if (error) {
    if (TABEL_HILANG(error)) return []
    throw new Error(`PKG: gagal membaca persetujuan — ${error.message}`)
  }
  return (data ?? []) as PkgPersetujuan[]
}

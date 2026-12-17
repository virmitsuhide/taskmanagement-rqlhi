import { jalurSetoran } from '@/lib/rq/jalur'

/**
 * Laju tahsin per anak per bulan — dipakai bersama Analitik Halaqoh
 * (lib/data/analitik-halaqoh.ts) dan detail halaqoh
 * (lib/data/analitik-halaqoh-detail.ts), supaya angka rata-rata halaqoh dan
 * kolom "Laju bulan ini" per siswa memakai rumus yang sama persis.
 *
 * Laju = halaman lulus tercatat bulan itu (unik, bukan drill, jalur sekolah)
 * ATAU selisih posisi halaman akhir bulan lalu → akhir bulan ini, mana yang
 * lebih besar. Guru tidak selalu menginput setiap halaman yang lulus: bila
 * awal bulan anak di Jilid 3 hal. 10 dan akhir bulan di hal. 30, ia maju 20
 * halaman walau setoran lulus yang tercatat hanya 8.
 *
 * Posisi = halaman lulus terjauh (jalur sekolah, bukan drill) atau awal jilid
 * hasil kenaikan jilid. Lintas jilid memakai jilid_levels.total_pages. Bila
 * posisi awal tidak diketahui, beda metode, ada jilid tanpa jumlah halaman,
 * atau masuk tahap Al-Qur'an (halaman mushaf, bukan halaman buku), selisihnya
 * tidak dipakai dan laju kembali ke hitungan halaman lulus.
 */

export interface LevelLaju { id: string; method_id: string; order_num: number; total_pages: number | null }

export interface LogLaju {
  student_id: string; setoran_date: string; jilid_id: string | null
  halaman: number | null; quran_halaman: number | null; status: string | null; drill: boolean | null
  ekstra_slot_id?: string | null; tahsin_rekomendasi?: boolean | null; riyadhoh?: boolean | null; asrama?: boolean | null
}

export interface PromosiLaju { student_id: string; to_jilid_id: string; promotion_date: string }

interface Posisi { tgl: string; jilid: string; hal: number; urut: number; metode: string }

/** Kunci satu halaman tahsin lulus untuk hitungan "halaman berbeda" sebulan. */
export function kunciHalamanLulus(l: LogLaju): string | null {
  if (l.status !== 'lulus' || l.drill || jalurSetoran(l) !== 'sekolah') return null
  return l.halaman !== null ? `${l.jilid_id}|${l.halaman}` : l.quran_halaman !== null ? `Q|${l.quran_halaman}` : null
}

/**
 * Pembaca posisi halaman tahsin. `logs` dan `promosi` cukup sejak awal bulan
 * sebelum bulan paling awal yang akan dihitung.
 */
export function pembacaPosisiTahsin(levels: LevelLaju[], logs: LogLaju[], promosi: PromosiLaju[]) {
  const levelPer = new Map(levels.map(l => [l.id, l]))
  const levelUrut = new Map<string, LevelLaju[]>()
  for (const l of levels) levelUrut.set(l.method_id, [...(levelUrut.get(l.method_id) ?? []), l])

  const riwayat = new Map<string, Posisi[]>()
  const catat = (id: string, tgl: string, jilid: string | null, hal: number | null) => {
    const lv = jilid ? levelPer.get(jilid) : undefined
    if (!lv || hal === null || hal === undefined) return
    riwayat.set(id, [...(riwayat.get(id) ?? []), { tgl, jilid: lv.id, hal, urut: lv.order_num, metode: lv.method_id }])
  }
  for (const l of logs) {
    if (l.status !== 'lulus' || l.drill || jalurSetoran(l) !== 'sekolah') continue
    catat(l.student_id, l.setoran_date, l.jilid_id, l.halaman ?? l.quran_halaman ?? null)
  }
  for (const n of promosi) catat(n.student_id, n.promotion_date, n.to_jilid_id, 0)
  for (const d of riwayat.values()) d.sort((a, b) => a.tgl.localeCompare(b.tgl))

  /** Posisi terjauh sampai akhir hari `e`, dalam metode posisi terakhirnya. */
  const posisiPada = (id: string, e: string): Posisi | null => {
    const d = (riwayat.get(id) ?? []).filter(x => x.tgl <= e)
    const akhir = d.at(-1)
    if (!akhir) return null
    return d.filter(x => x.metode === akhir.metode)
      .reduce((a, b) => (b.urut > a.urut || (b.urut === a.urut && b.hal > a.hal) ? b : a))
  }

  /** Halaman yang dilalui dari posisi a ke b; null bila tidak bisa dihitung. */
  const selisih = (a: Posisi | null, b: Posisi | null): number | null => {
    if (!a || !b || a.metode !== b.metode) return null
    if (a.jilid === b.jilid) return Math.max(0, b.hal - a.hal)
    if (b.urut < a.urut) return 0
    // Tahap Al-Qur'an mencatat halaman mushaf: hanya dibandingkan di dalam tahap itu sendiri.
    if (!levelPer.get(b.jilid)?.total_pages) return null
    const jalur = (levelUrut.get(a.metode) ?? []).filter(l => l.order_num >= a.urut && l.order_num < b.urut)
    if (jalur.some(l => !l.total_pages)) return null
    const sisaAwal = Math.max(0, (jalur.find(l => l.order_num === a.urut)?.total_pages ?? 0) - a.hal)
    const tengah = jalur.filter(l => l.order_num > a.urut).reduce((t, l) => t + (l.total_pages ?? 0), 0)
    return sisaAwal + tengah + b.hal
  }

  return {
    /**
     * Laju satu anak: `tercatat` = halaman lulus unik bulan itu, `awal` =
     * akhir bulan sebelumnya, `sampai` = akhir bulan (atau hari ini).
     */
    laju(id: string, tercatat: number, awal: string, sampai: string): number {
      const maju = selisih(posisiPada(id, awal), posisiPada(id, sampai))
      return maju === null ? tercatat : Math.max(tercatat, maju)
    },
  }
}

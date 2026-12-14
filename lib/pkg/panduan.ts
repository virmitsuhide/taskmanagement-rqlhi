import type { Usulan } from './usulan'

/**
 * Panduan data sistem untuk penilai PKG: butir yang jawabannya bisa dibaca
 * dari data yang sudah masuk ke sistem (log setoran, ujian, setoran guru, tugas). Fungsi murni: angka masuk → usulan tingkat + kalimat.
 *
 * Sengaja TIDAK memakai isian KPI bulanan (buka-tutup halaqah, lapor ortu,
 * buku pegangan, seragam, pengganti): per 15 Des 2026 baris KPI masih draf berisi
 * nilai bawaan yang sama untuk semua guru, sehingga panduannya akan menyesatkan.
 * Keterlambatan (DS01) tetap lewat usulan Kepala RQ di lib/pkg/usulan.ts.
 *
 * Panduan TIDAK pernah menjadi nilai. Ia tampil di bawah butir sebagai
 * bantuan bagi penilai yang tidak tahu angkanya; penilai tetap memilih sendiri.
 * Setiap kalimat menyebut periode datanya, karena data harian sistem baru ada
 * sejak akhir Agustus 2026 dan KPI bulanan baru Agustus–September, sedangkan
 * rubrik menilai setahun.
 *
 * Ambang disalin dari rubrik di bank-item-pkg-2026.json; ujinya di uji-pkg.ts.
 */

export type Panduan = Usulan

const persen = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)
/** Skor dari persentase dengan ambang A/B/C/D (di bawah D = E). */
const pita = (p: number, [a, b, c, d]: [number, number, number, number]) => (p >= a ? 4 : p >= b ? 3 : p >= c ? 2 : p >= d ? 1 : 0)
const kosong = (keterangan: string): Panduan => ({ skor: null, mentah: '', keterangan })
const angka = (n: number) => String(n).replace('.', ',')

/** GQ02 — kelulusan siswa yang didaftarkan ujian tahsin (rubrik 90/75/60/40%). Minimal 5 siswa. */
export function panduanGQ02(lulus: number, total: number, periode: string): Panduan {
  if (total === 0) return kosong(`Belum ada siswa yang didaftarkan ujian tahsin oleh yang bersangkutan (${periode}).`)
  const p = persen(lulus, total)
  return {
    skor: total >= 5 ? pita(p, [90, 75, 60, 40]) : null,
    mentah: `${lulus}/${total} lulus (${p}%)`,
    keterangan: `${lulus} dari ${total} siswa yang didaftarkan ujian tahsin lulus (${p}%), ${periode}.`
      + (total < 5 ? ' Terlalu sedikit untuk mengusulkan tingkat.' : ' Sistem belum membedakan ujian pertama dan ujian ulang.'),
  }
}

/** GQ03 — hari setoran yang diinput sesudah hari setor (rubrik 0 / ≤5 / ≤15 / ≤30 / >30 hari). */
export function panduanGQ03(hariTerlambat: number, hariSetor: number, periode: string): Panduan {
  if (hariSetor === 0) return kosong(`Belum ada setoran halaqah reguler yang diinput atas nama yang bersangkutan (${periode}).`)
  const skor = hariTerlambat === 0 ? 4 : hariTerlambat <= 5 ? 3 : hariTerlambat <= 15 ? 2 : hariTerlambat <= 30 ? 1 : 0
  return {
    skor,
    mentah: `${hariTerlambat} hari terlambat`,
    keterangan: `${hariTerlambat} dari ${hariSetor} hari setoran diinput sesudah hari setornya (${periode}). Rubrik menghitung setahun; bila polanya sama, angka setahun bisa lebih besar.`,
  }
}

/** GE02 — jeda input setoran ekstra (hari). */
export function panduanGE02(jeda: number[], periode: string): Panduan {
  if (jeda.length === 0) return kosong(`Belum ada setoran ekstra yang diinput atas nama yang bersangkutan (${periode}).`)
  const telat = jeda.filter(j => j > 0)
  const lebih7 = jeda.filter(j => j > 7).length
  const lebih14 = jeda.filter(j => j > 14).length
  const pTelat = persen(telat.length, jeda.length)
  const skor = telat.length === 0 ? 4 : lebih14 > jeda.length * 0.2 ? 1 : lebih7 > jeda.length * 0.2 ? 2 : pTelat <= 20 ? 3 : 2
  return {
    skor,
    mentah: `${pTelat}% terlambat`,
    keterangan: `${jeda.length - telat.length} dari ${jeda.length} hari setoran ekstra diinput di hari yang sama; ${lebih7} terlambat lebih dari sepekan (${periode}). Bila pada periode itu input ekstra memang dijadwalkan di forum akhir bulan, jeda ini bukan kelalaian.`,
  }
}

/** KR01G — bentuk tugas tambahan yang tercatat (rubrik ≥6 / 4–5 / 2–3 / 1 / 0); yang tak tercatat ditambah penilai. */
export function panduanKR01G(bentuk: { nama: string; jumlah: number }[], periode: string): Panduan {
  const ada = bentuk.filter(b => b.jumlah > 0)
  const n = ada.length
  return {
    skor: n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n === 1 ? 1 : null,
    mentah: `${n} bentuk tercatat`,
    keterangan: (n === 0 ? 'Belum ada tugas tambahan yang tercatat di sistem' : `Tercatat di sistem: ${ada.map(b => `${b.nama} (${b.jumlah})`).join(', ')}`)
      + ` (${periode}). Media ajar, panitia, berbagi praktik baik, mengisi jam QULS, dan menggantikan halaqah tidak tercatat: tambahkan bila ada.`,
  }
}

/** TF01 — total hafalan tersetor dibanding target unit (A ≥ target+2, B ≥ target, C −1, D −2, E lebih). */
export function panduanTF01(juz: number | null, target: number | null, sumber: string): Panduan {
  if (juz === null) return kosong('Belum ada setoran hafalan guru yang tercatat.')
  if (target === null) return { skor: null, mentah: `${angka(juz)} juz`, keterangan: `Hafalan tersetor ${angka(juz)} juz (${sumber}). Target unit tidak diketahui.` }
  const skor = juz >= target + 2 ? 4 : juz >= target ? 3 : juz >= target - 1 ? 2 : juz >= target - 2 ? 1 : 0
  return { skor, mentah: `${angka(juz)} juz`, keterangan: `Hafalan tersetor ${angka(juz)} juz; target unit ${target} juz (${sumber}).` }
}

/** TH02 — bait Tuhfatul Athfal tersetor (61 / 46–60 / 31–45 / 16–30 / ≤15). */
export function panduanTH02(bait: number | null, sumber: string): Panduan {
  if (bait === null) return kosong('Belum ada setoran Tuhfatul Athfal yang tercatat.')
  const skor = bait >= 61 ? 4 : bait >= 46 ? 3 : bait >= 31 ? 2 : bait >= 16 ? 1 : 0
  return { skor, mentah: `${bait} bait`, keterangan: `${bait} dari 61 bait tersetor (${sumber}).` }
}

/**
 * TJ02 — tugas sistem yang tuntas sebelum/tepat tenggat. Tanpa usulan tingkat:
 * sistem tugas baru dipakai untuk sebagian kecil amanah dan status tugas lama
 * sering tidak diperbarui, jadi angkanya hanya bahan pertimbangan.
 */
export function panduanTJ02(t: { tepat: number; telat: number; lewatBelum: number; dikembalikan: number }): Panduan {
  const total = t.tepat + t.telat + t.lewatBelum
  if (total === 0) return kosong('Belum ada tugas bertenggat di sistem yang tenggatnya sudah lewat.')
  const p = persen(t.tepat, total)
  return {
    skor: null,
    mentah: `${t.tepat}/${total} tepat tenggat (${p}%)`,
    keterangan: `${t.tepat} dari ${total} tugas di sistem tuntas sebelum/tepat tenggat; ${t.telat} tuntas terlambat, ${t.lewatBelum} lewat tenggat belum tuntas`
      + `${t.dikembalikan ? `, ${t.dikembalikan} pernah dikembalikan` : ''}.`
      + ' Sistem tugas baru mencakup sebagian amanah dan statusnya kadang tidak diperbarui: amanah di luar sistem tetap dihitung.',
  }
}

/** KR01 — tugas sistem yang selesai (bahan pertimbangan, tanpa usulan tingkat: daftar output yang disepakati tidak ada di sistem). */
export function panduanKR01(selesai: { sedang: number; berat: number; ringan: number }): Panduan {
  const n = selesai.sedang + selesai.berat + selesai.ringan
  return {
    skor: null,
    mentah: `${n} tugas selesai`,
    keterangan: n === 0
      ? 'Belum ada tugas berstatus selesai di sistem. Daftar output yang disepakati di awal tahun tidak ada di sistem.'
      : `Tugas selesai di sistem: ${selesai.berat} berat, ${selesai.sedang} sedang, ${selesai.ringan} ringan. Cocokkan dengan daftar output yang disepakati di awal tahun.`,
  }
}

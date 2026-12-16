import { butirRapor, pesertaHitung } from './hitung'
import { RAPOR_GURU, diinputKepala, genderDariSapaan } from './types'
import type { PkgInputKepala, PkgItem, PkgPenugasan, PkgPeran, PkgPeserta, RaporDef } from './types'

/**
 * Pemeriksaan kesiapan peserta sebelum pengisian dibuka. Fungsi murni: dipakai
 * ringkasan PKG, halaman peserta, dan halaman penugasan agar ketiganya
 * mengeluh tentang hal yang sama.
 *
 *   masalah    = harus dibereskan sebelum periode dibuka (nilainya tak bisa
 *                dihitung benar tanpanya)
 *   peringatan = boleh jalan terus, tapi Kepala RQ perlu tahu akibatnya
 */
export interface Kesiapan {
  pesertaId: string
  masalah: string[]
  peringatan: string[]
  /** Butir input Kepala RQ yang sudah terisi / seharusnya. */
  inputTerisi: number
  inputTotal: number
}

/** Peer di bawah ini → hasil peer tidak ditampilkan di rapor (SOP: agregat tanpa nama, min. 3). Tetap dihitung. */
export const MIN_PEER = 3
/** Batas terendah: pegawai yang rekannya memang hanya 2 (koordinator, manajemen — keputusan 16 Des 2026). */
export const MIN_PEER_KECIL = 2

/**
 * Peer minimal agar nilai rekan tampil di rapor seorang pegawai: 3, atau 2 bila
 * rekan yang DITUGASKAN memang hanya 2. Satu rekan tidak pernah ditampilkan.
 */
export const ambangPeer = (ditugaskan: number): number => Math.max(MIN_PEER_KECIL, Math.min(MIN_PEER, ditugaskan))

/** Lingkup yang berlaku bagi satu peserta: tiap rapor + tiap modul lampiran. */
export function lingkupPeserta(p: Pick<PkgPeserta, 'rapor' | 'lampiran'>): string[] {
  return [...(p.rapor ?? []), ...(p.lampiran ?? [])]
}

/** Butir input Kepala RQ yang berlaku bagi seorang peserta (gabungan rapornya). */
export function butirInputPeserta(items: PkgItem[], p: PkgPeserta): PkgItem[] {
  const ph = pesertaHitung(p)
  const ada = new Map<string, PkgItem>()
  for (const r of ph.rapor) for (const i of butirRapor(items, ph, r)) if (diinputKepala(i.metode)) ada.set(i.id, i)
  return [...ada.values()].sort((a, b) => a.urutan - b.urutan)
}

export function periksaKesiapan(p: {
  peserta: PkgPeserta[]
  penugasan: PkgPenugasan[]
  items: PkgItem[]
  peran: PkgPeran[]
  rapor: RaporDef[]
  inputKepala: PkgInputKepala[]
}): Kesiapan[] {
  const namaRapor = new Map(p.rapor.map(r => [r.kode, r.nama]))
  const namaPeran = new Map(p.peran.map(r => [r.kode, r.nama]))
  const terisiPer = new Map<string, Set<string>>()
  for (const r of p.inputKepala) {
    if (!terisiPer.has(r.peserta_id)) terisiPer.set(r.peserta_id, new Set())
    terisiPer.get(r.peserta_id)!.add(r.item_id)
  }

  return p.peserta.filter(x => x.status === 'aktif').map(x => {
    const masalah: string[] = []
    const peringatan: string[] = []
    const milik = p.penugasan.filter(t => t.peserta_id === x.id)
    const ph = pesertaHitung(x)

    if (!genderDariSapaan(x.sapaan)) masalah.push('Sapaan (ust/usth) belum diisi di data pegawai — mutaba\'ah tak bisa memilih varian ikhwan/akhwat.')
    if (ph.rapor.length === 0) masalah.push('Rapor belum dipilih (mis. SDM, Koordinator Unit, Guru Qur\'an).')

    for (const kode of ph.rapor) {
      const def = p.rapor.find(r => r.kode === kode)
      const nama = namaRapor.get(kode) ?? kode
      if (!def) { masalah.push(`Rapor ${kode} tidak dikenal di bank periode ini.`); continue }
      const ada = (tipe: string) => milik.filter(t => t.tipe === tipe && t.lingkup === kode)
      if (ada('K').length === 0) masalah.push(`Kepala RQ belum ditugaskan untuk rapor ${nama}.`)
      if (ada('S').length === 0) masalah.push(`Penilaian diri belum ditugaskan untuk rapor ${nama}.`)
      if (def.bobot.KO > 0 && ada('KO').length === 0) masalah.push(`Atasan internal (${def.penilai_KO ?? 'KO'}) untuk rapor ${nama} belum ditetapkan.`)
      if (def.bobot.E > 0 && ada('E').length === 0) masalah.push(`Penilai eksternal (${def.penilai_E ?? 'E'}) untuk rapor ${nama} belum ditetapkan.`)
      const peer = ada('P').length
      if (peer === 0) peringatan.push(`Rapor ${nama}: belum ada peer. Penilaian rekan akan kosong.`)
      else if (peer < ambangPeer(peer)) peringatan.push(`Rapor ${nama}: peer ${peer} orang — tetap dihitung, tetapi tidak ditampilkan di rapor (minimal ${MIN_PEER_KECIL}).`)
    }

    if (ph.rapor.includes(RAPOR_GURU)) {
      if (ph.modul.length === 0) masalah.push('Modul Guru Qur\'an belum dipilih (Qur\'an reguler, Ekstra/Dukungan Ekstra, Gukar).')
      if (ph.modul.includes('GE') && ph.modul.includes('GN')) masalah.push('Guru Ekstra dan Dukungan Ekstra RQ tidak boleh dipilih bersamaan — pilih salah satu.')
      for (const m of ph.modul.filter(m => m !== 'GQ')) {
        const adaKO = milik.some(t => t.tipe === 'KO' && (t.lingkup === m || t.lingkup === RAPOR_GURU))
        if (!adaKO) peringatan.push(`Modul ${namaPeran.get(m) ?? m}: belum ada atasan internal yang menilainya.`)
      }
    }
    for (const m of ph.lampiran) {
      if (!milik.some(t => t.tipe === 'KO' && t.lingkup === m)) peringatan.push(`Lampiran ${namaPeran.get(m) ?? m}: penilai (Koord. Ekstra/Kumik) belum ditetapkan.`)
    }

    const butirInput = butirInputPeserta(p.items, x)
    const terisi = butirInput.filter(i => terisiPer.get(x.id)?.has(i.id)).length
    return { pesertaId: x.id, masalah, peringatan, inputTerisi: terisi, inputTotal: butirInput.length }
  })
}

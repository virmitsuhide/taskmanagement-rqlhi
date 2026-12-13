/**
 * Menata peserta & penilai PKG 2026 sesuai BOBOT_PKG_final.xlsx.
 *
 *     npm run seed:pkg-penugasan-2026            # tulis
 *     npm run seed:pkg-penugasan-2026 -- --cek   # hanya tampilkan rencana
 *
 * Jalankan SETELAH drizzle/0134, `npm run seed:bph-pkg` (akun Kepala Sekolah),
 * dan `npm run seed:pkg` (bank final). Hanya untuk PKG 2026 berstatus draft:
 * seluruh penugasan 2026 dibangun ulang — skrip menolak bila ada yang sudah
 * mulai diisi.
 *
 * Rapor & modul per pegawai (tab "rekap nilai" + "guru internal"):
 *   SDM Fariz, Kumik Luluk, Koord. SMP Maulana  → rapor jabatan + lampiran Guru Ekstra
 *   Bendahara Dewi, Koord. SD Erna             → rapor jabatan saja
 *   Koord. Ekstra Nisa                         → KE + Guru Qur'an (GQ + gukar, tanpa slot ekstra) + lampiran GE
 *   Humas Sella                                → HM + Guru Qur'an (GQ + Dukungan Ekstra RQ + gukar)
 *   Rima, Akhid, Herlina                       → Guru Qur'an (GQ + Guru Ekstra + gukar)
 *   Hendra                                     → Guru Qur'an (GQ + Dukungan Ekstra RQ + gukar)
 * Semua guru Qur'an di atas pengampu mentoring gukar (gukar_groups, Des 2026).
 *
 * Atasan Guru Qur'an per sudut pandang (penilaian.xlsx, 13 Des 2026):
 * koordinator unit (Nisa: Kumik) 10 · Koord. Ekstra 5 · SDM 5. Peer Humas = 3 koordinator.
 * Guru Qur'an NON-ekstra (keputusan Kepala RQ, 12 Des 2026): Erna, Dewi
 * Maghfiroh, Sella, Hendra. Erna & Dewi tidak memakai rapor Guru Qur'an, jadi
 * blok Dukungan Ekstra hanya berlaku bagi Sella & Hendra.
 */
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import { resolve } from 'node:path'

dotenv.config({ path: resolve(process.cwd(), '.env.local'), quiet: true } as dotenv.DotenvConfigOptions)
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

type Jenis = 'teacher' | 'employee' | 'user'
interface Orang { jenis: Jenis; id: string; label: string }
interface Rencana { rapor: string[]; modul: string[]; lampiran: string[]; koGr?: string; eKu?: string }

/** Kunci = potongan nama peserta (huruf kecil). */
const RENCANA: Record<string, Rencana> = {
  fariz: { rapor: ['SM'], modul: [], lampiran: ['GE'] },
  luluk: { rapor: ['KK'], modul: [], lampiran: ['GE'] },
  dewi: { rapor: ['BD'], modul: [], lampiran: [] },
  erna: { rapor: ['KU'], modul: [], lampiran: [], eKu: 'kepsek_sd' },
  maulana: { rapor: ['KU'], modul: [], lampiran: ['GE'], eKu: 'kepsek_smp' },
  nisa: { rapor: ['KE', 'GR'], modul: ['GQ', 'GK'], lampiran: ['GE'], koGr: 'koor_sd' },
  sella: { rapor: ['HM', 'GR'], modul: ['GQ', 'GN', 'GK'], lampiran: [], koGr: 'koor_smp' },
  rima: { rapor: ['GR'], modul: ['GQ', 'GE', 'GK'], lampiran: [], koGr: 'koor_sd' },
  akhid: { rapor: ['GR'], modul: ['GQ', 'GE', 'GK'], lampiran: [], koGr: 'koor_sd' },
  hendra: { rapor: ['GR'], modul: ['GQ', 'GN', 'GK'], lampiran: [], koGr: 'koor_sd' },
  herlina: { rapor: ['GR'], modul: ['GQ', 'GE', 'GK'], lampiran: [], koGr: 'koor_sd' },
}

/** Atasan internal, eksternal, dan peer rapor jabatan — akun pengurus (penilai melekat pada jabatan). */
const KO_RAPOR: Record<string, string> = { KU: 'kumik', KE: 'kumik' }
const E_RAPOR: Record<string, string> = { SM: 'bph_sdm', KK: 'bph_kur', BD: 'bph_keu', HM: 'bph_humas' }
const PEER_RAPOR: Record<string, string[]> = {
  SM: ['bendahara', 'kumik'],
  KK: ['sdm', 'bendahara'],
  BD: ['sdm', 'kumik'],
  KE: ['koor_sd', 'koor_smp'],
  HM: ['koor_sd', 'koor_smp', 'koor_ekstra'],
}
const PEER_KU: Record<string, string[]> = { erna: ['koor_smp', 'koor_ekstra'], maulana: ['koor_sd', 'koor_ekstra'] }

function cek<T>(r: { data: T; error: { message: string } | null }, apa: string): T {
  if (r.error) throw new Error(`${apa}: ${r.error.message}`)
  return r.data
}

async function main() {
  const hanyaCek = process.argv.includes('--cek')
  const periode = cek(await db.from('pkg_periode').select('id, status, versi_bank').eq('tahun', 2026).maybeSingle(), 'baca periode')
  if (!periode) throw new Error('PKG 2026 belum ada. Jalankan: npm run seed:pkg')
  if (periode.status !== 'draft') throw new Error(`PKG 2026 berstatus "${periode.status}" — penugasan tidak dibangun ulang.`)
  if (!String(periode.versi_bank).includes('final')) throw new Error('Bank PKG 2026 belum versi final. Jalankan dulu: npm run seed:pkg')

  const akun = cek(await db.from('users').select('id, username, role, display_name'), 'baca akun') as { id: string; username: string; role: string; display_name: string }[]
  const pengurus = (role: string): Orang | null => {
    const u = akun.filter(a => a.role === role).sort((a, b) => a.username.localeCompare(b.username))[0]
    return u ? { jenis: 'user', id: u.id, label: u.username } : null
  }
  const kepala = pengurus('kepala_rq')
  if (!kepala) throw new Error('Akun Kepala RQ tidak ditemukan.')

  const peserta = cek(await db.from('pkg_peserta').select('*').eq('periode_id', periode.id), 'baca peserta') as {
    id: string; nama: string; pegawai_jenis: Jenis; pegawai_id: string; user_id: string | null
  }[]
  const rencanaDari = (nama: string) => Object.entries(RENCANA).find(([k]) => nama.toLowerCase().includes(k))
  for (const p of peserta) if (!rencanaDari(p.nama)) console.warn(`? ${p.nama} tidak ada di rencana — dibiarkan.`)

  const lama = cek(await db.from('pkg_penugasan').select('id, status').eq('periode_id', periode.id), 'baca penugasan') as { id: string; status: string }[]
  if (lama.some(t => t.status !== 'belum')) throw new Error('Ada penugasan yang sudah mulai diisi — pembangunan ulang dibatalkan.')

  // Identitas penilai peer sesama guru: akun pengurus bila tertaut, selain itu baris gurunya.
  const sebagaiPenilai = (p: typeof peserta[number]): Orang =>
    p.user_id ? { jenis: 'user', id: p.user_id, label: akun.find(a => a.id === p.user_id)?.username ?? p.nama } : { jenis: p.pegawai_jenis, id: p.pegawai_id, label: p.nama }
  const guruQuran = peserta.filter(p => rencanaDari(p.nama)?.[1].rapor.includes('GR'))

  const baris: Record<string, string>[] = []
  const tambah = (p: typeof peserta[number], tipe: string, lingkup: string, o: Orang | null, apa: string) => {
    if (!o) { console.warn(`! ${p.nama}: ${apa} (${tipe}/${lingkup}) — akun tidak ditemukan, dilewati.`); return }
    if ((o.jenis === p.pegawai_jenis && o.id === p.pegawai_id) || (o.jenis === 'user' && o.id === p.user_id)) {
      if (tipe !== 'S') return
    }
    baris.push({ periode_id: periode.id, peserta_id: p.id, penilai_jenis: o.jenis, penilai_id: o.id, tipe, lingkup, _label: o.label })
  }

  for (const p of peserta) {
    const r = rencanaDari(p.nama)
    if (!r) continue
    const [kunci, rc] = r
    const diri: Orang = { jenis: p.pegawai_jenis, id: p.pegawai_id, label: 'self' }
    for (const rapor of rc.rapor) {
      tambah(p, 'S', rapor, diri, 'self')
      tambah(p, 'K', rapor, kepala, 'Kepala RQ')
      if (KO_RAPOR[rapor]) tambah(p, 'KO', rapor, pengurus(KO_RAPOR[rapor]), 'atasan internal')
      if (rapor === 'GR') tambah(p, 'KO', 'GR', pengurus(rc.koGr ?? 'koor_sd'), 'koordinator unit')
      if (E_RAPOR[rapor]) tambah(p, 'E', rapor, pengurus(E_RAPOR[rapor]), 'eksternal')
      if (rapor === 'KU') tambah(p, 'E', 'KU', pengurus(rc.eKu!), 'Kepala Sekolah')
      const peer = rapor === 'KU' ? PEER_KU[kunci] : rapor === 'GR' ? null : PEER_RAPOR[rapor]
      if (peer) for (const role of peer) tambah(p, 'P', rapor, pengurus(role), `peer ${role}`)
      if (rapor === 'GR') for (const g of guruQuran) if (g.id !== p.id) tambah(p, 'P', 'GR', sebagaiPenilai(g), 'peer guru Qur\'an')
    }
    // Atasan per sudut pandang (penilaian.xlsx): ekstra/dukungan ekstra → Koord. Ekstra, mentoring gukar → SDM.
    for (const m of rc.modul.filter(m => m === 'GE' || m === 'GN')) tambah(p, 'KO', m, pengurus('koor_ekstra'), `penilai modul ${m}`)
    if (rc.modul.includes('GK')) tambah(p, 'KO', 'GK', pengurus('sdm'), 'penilai mentoring gukar')
    for (const m of rc.lampiran) {
      tambah(p, 'S', m, diri, 'self lampiran')
      // Lampiran ekstra Koord. Ekstra sendiri dinilai Kumik.
      tambah(p, 'KO', m, pengurus(kunci === 'nisa' ? 'kumik' : 'koor_ekstra'), `penilai lampiran ${m}`)
    }
  }

  for (const p of peserta) {
    const rc = rencanaDari(p.nama)?.[1]
    if (!rc) continue
    const milik = baris.filter(b => b.peserta_id === p.id)
    console.log(`\n${p.nama}  rapor ${rc.rapor.join('+')}  modul ${rc.modul.join(',') || '—'}  lampiran ${rc.lampiran.join(',') || '—'}`)
    for (const tipe of ['S', 'K', 'KO', 'E', 'P']) {
      const xs = milik.filter(b => b.tipe === tipe)
      if (xs.length) console.log(`   ${tipe.padEnd(2)} ${xs.map(b => `${b.lingkup}:${b._label}`).join('  ')}`)
    }
  }
  console.log(`\n${baris.length} penugasan untuk ${peserta.length} peserta.`)
  if (hanyaCek) { console.log('(--cek: tidak ada yang ditulis)'); return }

  for (const p of peserta) {
    const rc = rencanaDari(p.nama)?.[1]
    if (!rc) continue
    cek(await db.from('pkg_peserta').update({
      rapor: rc.rapor, porsi_mengajar: Object.fromEntries(rc.modul.map(m => [m, 1])), lampiran: rc.lampiran,
      updated_at: new Date().toISOString(),
    }).eq('id', p.id), `perbarui ${p.nama}`)
  }
  cek(await db.from('pkg_penugasan').delete().eq('periode_id', periode.id), 'hapus penugasan lama')
  const bersih = baris.map(({ _label, ...b }) => { void _label; return b })
  for (let i = 0; i < bersih.length; i += 200) cek(await db.from('pkg_penugasan').insert(bersih.slice(i, i + 200)), 'isi penugasan')
  console.log('Selesai.')
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })

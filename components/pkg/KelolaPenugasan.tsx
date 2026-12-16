'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { simpanKoAction, simpanPeerAction } from '@/app/actions/pkg'
import type { Pegawai } from '@/lib/data/pkg'
import { ambangPeer, MIN_PEER_KECIL, type Kesiapan } from '@/lib/pkg/kesiapan'
import { RAPOR_GURU, type JenisPegawai, type PkgPenugasan, type PkgPeran, type PkgPeserta, type RaporDef } from '@/lib/pkg/types'

const SELECT = 'h-9 w-full min-w-0 rounded-md border bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60'

const kunci = (jenis: string, id: string) => `${jenis}:${id}`
const urai = (k: string): { jenis: JenisPegawai; id: string } => {
  const [jenis, ...sisa] = k.split(':')
  return { jenis: jenis as JenisPegawai, id: sisa.join(':') }
}

/** Kotak peer per rapor (Humas dinilai enam rekan). */
const KOTAK_PEER = 6

/** 'koord. unit 10 + Koord. Ekstra 5 + SDM 5' — hanya sudut pandang yang berlaku bagi pegawai ini. */
const labelPov = (pov: NonNullable<RaporDef['ko_pov']>, modul: string[]) => Object.entries(pov)
  .filter(([k]) => k === RAPOR_GURU || modul.includes(k))
  .map(([, v]) => `${v.label} ${v.bobot}`).join(' + ')

/**
 * Matriks penugasan per rapor: atasan internal (KO), penilai eksternal (E),
 * dan peer — sesuai bobot rapornya. Modul Guru Ekstra/Dukungan Ekstra/gukar
 * dan lampiran ekstra punya penilai modul sendiri (biasanya Koord. Ekstra).
 * Self dan Kepala RQ otomatis. Setiap perubahan langsung tersimpan.
 */
export function KelolaPenugasan({ terkunci, peserta, penugasan, peran, rapor, pegawai, kesiapan }: {
  terkunci: boolean
  peserta: PkgPeserta[]
  penugasan: PkgPenugasan[]
  peran: PkgPeran[]
  rapor: RaporDef[]
  pegawai: Pegawai[]
  kesiapan: Kesiapan[]
}) {
  const router = useRouter()
  const [proses, setProses] = useState<string | null>(null)
  const masalah = new Map(kesiapan.map(k => [k.pesertaId, k]))
  const aktif = peserta.filter(p => p.status === 'aktif')
  const namaPeran = (k: string) => peran.find(r => r.kode === k)?.nama ?? k

  async function jalankan(kunciProses: string, fn: () => Promise<{ error: string } | { success: true }>) {
    setProses(kunciProses)
    try {
      const h = await fn()
      if ('error' in h) toast.error(h.error)
      else toast.success('Tersimpan.')
      router.refresh()
    } finally { setProses(null) }
  }

  if (aktif.length === 0) {
    return <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada peserta aktif. Tambahkan di tab Peserta.</p>
  }

  return (
    <div className="space-y-4">
      {aktif.map(p => {
        const milik = penugasan.filter(t => t.peserta_id === p.id)
        const k = masalah.get(p.id)
        const pilihanPenilai = pegawai.filter(x => !(x.jenis === p.pegawai_jenis && x.id === p.pegawai_id) && !(x.jenis === 'user' && x.id === p.user_id))
        const opsi = (
          <>
            <option value="">— belum dipilih —</option>
            {pilihanPenilai.map(x => (
              <option key={kunci(x.jenis, x.id)} value={kunci(x.jenis, x.id)}>
                {x.nama}{x.jenis === 'user' ? '' : x.jenis === 'employee' ? ' (karyawan)' : ''}
              </option>
            ))}
          </>
        )

        /** Satu pemilih KO/E untuk satu lingkup. */
        const pemilih = (tipe: 'KO' | 'E', lingkup: string, label: string, saran?: string) => {
          const ada = milik.find(t => t.tipe === tipe && t.lingkup === lingkup)
          const idSel = `${tipe}-${p.id}-${lingkup}`
          return (
            <div key={idSel} className="space-y-1">
              <label htmlFor={idSel} className="block text-sm font-medium">{label}</label>
              <select id={idSel} className={SELECT} value={ada ? kunci(ada.penilai_jenis, ada.penilai_id) : ''}
                disabled={terkunci || proses === idSel || ada?.status === 'terkirim'}
                onChange={e => jalankan(idSel, () => simpanKoAction(p.id, lingkup, e.target.value ? urai(e.target.value) : null, tipe))}>
                {opsi}
              </select>
              {saran && saran !== '-' && <p className="text-xs text-muted-foreground">Menurut bobot: {saran}</p>}
            </div>
          )
        }

        const modulDinilai = Object.keys(p.porsi_mengajar ?? {}).filter(m => m !== 'GQ')

        return (
          <section key={p.id} className="rounded-2xl border bg-card p-4 md:p-5" aria-labelledby={`pen-${p.id}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id={`pen-${p.id}`} className="font-heading text-lg font-medium">{p.nama}</h2>
              {(k?.masalah.length ?? 0) > 0
                ? <Badge variant="warning"><AlertTriangle /> {k!.masalah.length} masalah</Badge>
                : <Badge variant="success"><Check /> Siap</Badge>}
            </div>

            <div className="space-y-5">
              {(p.rapor ?? []).map(kode => {
                const def = rapor.find(r => r.kode === kode)
                if (!def) return null
                const peer = milik.filter(t => t.tipe === 'P' && t.lingkup === kode)
                const peerSaatIni = peer.map(t => kunci(t.penilai_jenis, t.penilai_id))
                const kotakPeer = Array.from({ length: KOTAK_PEER }, (_, i) => peerSaatIni[i] ?? '')
                const simpanPeer = (i: number, nilai: string) => {
                  const baru = [...kotakPeer]
                  baru[i] = nilai
                  jalankan(`peer-${p.id}-${kode}`, () => simpanPeerAction(p.id, kode, baru.filter(Boolean).map(urai)))
                }
                // Kotak kosong ditampilkan hanya satu lebih banyak dari yang terisi.
                const tampilPeer = Math.min(KOTAK_PEER, Math.max(2, peer.length + 1))
                return (
                  <div key={kode} className="rounded-xl border p-3 md:p-4">
                    <h3 className="mb-2 text-sm font-semibold">
                      Rapor {def.nama}
                      <span className="ml-2 font-normal text-muted-foreground">
                        Kepala RQ {def.bobot.K}{def.bobot.KO > 0 ? ` · atasan ${def.ko_pov ? labelPov(def.ko_pov, Object.keys(p.porsi_mengajar ?? {})) : def.bobot.KO}` : ''}{def.bobot.E > 0 ? ` · eksternal ${def.bobot.E}` : ''} · peer {def.bobot.P} · self {def.bobot.S}
                      </span>
                    </h3>
                    <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
                      <div className="space-y-2.5">
                        {def.bobot.KO > 0 && pemilih('KO', kode, kode === RAPOR_GURU ? 'Atasan internal — koordinator unitnya' : 'Atasan internal', def.penilai_KO)}
                        {def.bobot.E > 0 && pemilih('E', kode, 'Penilai eksternal', def.penilai_E)}
                        {kode === RAPOR_GURU && modulDinilai.map(m => pemilih('KO', m, `Atasan sudut pandang ${namaPeran(m)}`, def.ko_pov?.[m] ? `${def.ko_pov[m].label}, bobot ${def.ko_pov[m].bobot}` : m === 'GK' ? 'SDM (mentoring gukar)' : 'Koordinator Ekstra'))}
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Peer — {peer.length} orang</p>
                        {def.penilai_P && <p className="text-xs text-muted-foreground">Menurut bobot: {def.penilai_P}</p>}
                        {kotakPeer.slice(0, tampilPeer).map((nilai, i) => {
                          const idSel = `peer-${p.id}-${kode}-${i}`
                          const sudah = peer.find(t => kunci(t.penilai_jenis, t.penilai_id) === nilai)
                          return (
                            <div key={i}>
                              <label htmlFor={idSel} className="sr-only">Peer {i + 1} rapor {def.nama}</label>
                              <select id={idSel} className={SELECT} value={nilai} disabled={terkunci || proses === `peer-${p.id}-${kode}` || sudah?.status === 'terkirim'}
                                onChange={e => simpanPeer(i, e.target.value)}>
                                {opsi}
                              </select>
                            </div>
                          )
                        })}
                        {peer.length > 0 && peer.length < ambangPeer(peer.length) && (
                          <p className="text-xs text-muted-foreground">Di bawah {MIN_PEER_KECIL} peer: tetap dihitung, rinciannya tidak ditampilkan di rapor.</p>
                        )}
                        {peer.length === MIN_PEER_KECIL && (
                          <p className="text-xs text-muted-foreground">2 peer: nilai rekan tampil di rapor bila keduanya sudah mengirim.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}

              {(p.lampiran ?? []).length > 0 && (
                <div className="rounded-xl border border-dashed p-3 md:p-4">
                  <h3 className="mb-2 text-sm font-semibold">Lampiran (tidak masuk nilai)</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {(p.lampiran ?? []).map(m => pemilih('KO', m, `Penilai ${namaPeran(m)}`, 'Koord. Ekstra (bagi Koord. Ekstra sendiri: Kumik)'))}
                  </div>
                </div>
              )}
            </div>

            {(k?.masalah.length ?? 0) > 0 && (
              <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                {k!.masalah.map(x => <li key={x}>{x}</li>)}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Otomatis: pegawai ini (self) dan Kepala RQ menilai tiap rapor. Butir yang sama cukup dijawab sekali.
            </p>
          </section>
        )
      })}
    </div>
  )
}

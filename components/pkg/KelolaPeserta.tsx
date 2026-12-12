'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { hapusPesertaAction, simpanPesertaAction, tambahPesertaAction } from '@/app/actions/pkg'
import type { Pegawai } from '@/lib/data/pkg'
import type { Kesiapan } from '@/lib/pkg/kesiapan'
import { MODUL_GURU, RAPOR_GURU, type PkgPeran, type PkgPeserta, type RaporDef } from '@/lib/pkg/types'

const SELECT = 'h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

const LABEL_ASAL: Record<Pegawai['jenis'], string> = { teacher: 'Guru', employee: 'Karyawan', user: 'Pengurus' }
const LABEL_EMPLOYMENT: Record<string, string> = { tetap_yayasan: 'Tetap yayasan', kontrak_yayasan: 'Kontrak yayasan', kontrak_rq: 'Kontrak RQ' }

const MODUL_NAMA: Record<string, string> = {
  GQ: 'Qur\'an reguler', GE: 'Guru Ekstra', GN: 'Dukungan Ekstra RQ', GK: 'Mentor gukar',
}

interface Draf {
  rapor: string[]
  modul: string[]
  lampiran: string[]
  status: 'aktif' | 'dikecualikan'
  catatan: string
}

function drafDari(p: PkgPeserta): Draf {
  return {
    rapor: [...(p.rapor ?? [])],
    modul: Object.keys(p.porsi_mengajar ?? {}),
    lampiran: [...(p.lampiran ?? [])],
    status: p.status,
    catatan: p.catatan,
  }
}

const tukar = (xs: string[], x: string, ada: boolean) => (ada ? [...new Set([...xs, x])] : xs.filter(y => y !== x))

/**
 * Daftar peserta PKG: siapa saja yang dinilai, rapor yang dipakai (jabatan
 * dan/atau Guru Qur'an), modul guru yang diampu, dan lampiran ekstra.
 */
export function KelolaPeserta({ periodeId, terkunci, peserta, kandidat, rapor: daftarRapor, kesiapan }: {
  periodeId: string
  terkunci: boolean
  peserta: PkgPeserta[]
  /** Pegawai yang belum terdaftar di periode ini. */
  kandidat: Pegawai[]
  peran: PkgPeran[]
  rapor: RaporDef[]
  kesiapan: Kesiapan[]
}) {
  const router = useRouter()
  const konfirmasi = useConfirm()
  const [proses, setProses] = useState(false)
  const [tambah, setTambah] = useState(false)
  const [pilih, setPilih] = useState<Set<string>>(new Set())
  const [cari, setCari] = useState('')
  const [sunting, setSunting] = useState<PkgPeserta | null>(null)
  const [draf, setDraf] = useState<Draf | null>(null)

  const namaRapor = (k: string) => daftarRapor.find(r => r.kode === k)?.nama.split(' (')[0] ?? k
  const masalah = new Map(kesiapan.map(k => [k.pesertaId, k]))

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return kandidat.filter(k => !q || k.nama.toLowerCase().includes(q))
  }, [kandidat, cari])

  async function jalankan(fn: () => Promise<{ error: string } | { success: true }>, sukses: string): Promise<boolean> {
    setProses(true)
    try {
      const h = await fn()
      if ('error' in h) { toast.error(h.error); return false }
      toast.success(sukses)
      router.refresh()
      return true
    } finally { setProses(false) }
  }

  async function simpanTambah() {
    const daftar = [...pilih].map(k => { const [jenis, id] = k.split(':'); return { jenis: jenis as Pegawai['jenis'], id } })
    if (await jalankan(() => tambahPesertaAction(periodeId, daftar), `${daftar.length} peserta ditambahkan.`)) {
      setTambah(false); setPilih(new Set()); setCari('')
    }
  }

  function buka(p: PkgPeserta) { setSunting(p); setDraf(drafDari(p)) }

  async function simpanSunting() {
    if (!sunting || !draf) return
    const modul = draf.rapor.includes(RAPOR_GURU) ? draf.modul : []
    if (await jalankan(() => simpanPesertaAction(sunting.id, { rapor: draf.rapor, modul, lampiran: draf.lampiran, status: draf.status, catatan: draf.catatan }), 'Peserta disimpan.')) {
      setSunting(null)
    }
  }

  async function hapus(p: PkgPeserta) {
    const ok = await konfirmasi({
      title: `Keluarkan ${p.nama} dari PKG?`,
      description: 'Penugasannya ikut terhapus. Bila penilaiannya sudah mulai diisi, gunakan status "dikecualikan" — sistem akan menolak penghapusan.',
      confirmText: 'Keluarkan',
    })
    if (!ok) return
    if (await jalankan(() => hapusPesertaAction(p.id), `${p.nama} dikeluarkan.`)) setSunting(null)
  }

  const raporJabatan = daftarRapor.filter(r => r.kode !== RAPOR_GURU)
  const pakaiGuru = !!draf?.rapor.includes(RAPOR_GURU)
  const jabatanDipilih = draf?.rapor.find(r => r !== RAPOR_GURU) ?? ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {peserta.length} peserta · {peserta.filter(p => (p.rapor ?? []).length > 1).length} berapor dua (jabatan + Guru Qur&apos;an)
        </p>
        {!terkunci && <Button onClick={() => setTambah(true)}><Plus /> Tambah peserta</Button>}
      </div>

      {peserta.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Belum ada peserta. Tambahkan guru tetap/kontrak yayasan, karyawan, dan pengurus yang akan dinilai.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Pegawai</th>
                <th className="px-4 py-2.5 font-semibold">Rapor</th>
                <th className="px-4 py-2.5 font-semibold">Modul Guru · lampiran</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="w-12 px-2 py-2.5"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {peserta.map(p => {
                const k = masalah.get(p.id)
                const jumlahMasalah = (k?.masalah.length ?? 0)
                return (
                  <tr key={p.id} className={p.status === 'dikecualikan' ? 'opacity-60' : undefined}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold">{p.nama}</p>
                      <p className="text-xs text-muted-foreground">{LABEL_ASAL[p.pegawai_jenis]}{p.sapaan ? ` · ${p.sapaan}` : ' · sapaan kosong'}</p>
                    </td>
                    <td className="px-4 py-2.5">{(p.rapor ?? []).length ? (p.rapor ?? []).map(namaRapor).join(' + ') : '—'}</td>
                    <td className="px-4 py-2.5">
                      {MODUL_GURU.filter(m => m in (p.porsi_mengajar ?? {})).map(m => MODUL_NAMA[m]).join(' · ') || '—'}
                      {(p.lampiran ?? []).length > 0 && <span className="block text-xs text-muted-foreground">Lampiran: {(p.lampiran ?? []).map(m => MODUL_NAMA[m] ?? m).join(', ')}</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {p.status === 'dikecualikan' ? <Badge variant="outline">Dikecualikan</Badge>
                        : jumlahMasalah > 0 ? <Badge variant="warning"><AlertTriangle /> {jumlahMasalah} masalah</Badge>
                        : <Badge variant="success">Siap</Badge>}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      {!terkunci && (
                        <Button variant="ghost" size="icon" aria-label={`Ubah ${p.nama}`} onClick={() => buka(p)}><Pencil /></Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tambah peserta */}
      <Dialog open={tambah} onOpenChange={setTambah}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Tambah peserta</DialogTitle>
            <DialogDescription>
              Guru &amp; karyawan tetap/kontrak yayasan yang aktif, serta akun pengurus tanpa data guru.
              Guru kontrak RQ (OS) tidak muncul — PKG-nya terpisah di akhir tahun ajaran.
            </DialogDescription>
          </DialogHeader>
          <Input value={cari} onChange={e => setCari(e.target.value)} placeholder="Cari nama…" aria-label="Cari pegawai" />
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {tampil.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">Tidak ada pegawai yang cocok.</li>}
            {tampil.map(k => {
              const kunci = `${k.jenis}:${k.id}`
              return (
                <li key={kunci}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/50">
                    <input type="checkbox" className="size-4" checked={pilih.has(kunci)}
                      onChange={e => setPilih(s => { const n = new Set(s); if (e.target.checked) n.add(kunci); else n.delete(kunci); return n })} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{k.nama}</span>
                      <span className="block text-xs text-muted-foreground">
                        {LABEL_ASAL[k.jenis]}{k.employment ? ` · ${LABEL_EMPLOYMENT[k.employment] ?? k.employment}` : ''}{k.role ? ` · ${k.role}` : ''}
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTambah(false)}>Batal</Button>
            <Button disabled={proses || pilih.size === 0} onClick={simpanTambah}>Tambahkan {pilih.size > 0 ? `(${pilih.size})` : ''}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ubah peserta */}
      <Dialog open={!!sunting} onOpenChange={o => { if (!o) setSunting(null) }}>
        <DialogContent className="max-w-lg">
          {sunting && draf && (
            <>
              <DialogHeader>
                <DialogTitle>{sunting.nama}</DialogTitle>
                <DialogDescription>
                  Rapor menentukan butir & bobot penilainya. Humas dan Koord. Ekstra memakai rapor jabatan + Guru Qur&apos;an (nilai ÷ 2).
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-1">
                <Label htmlFor="rapor-jabatan" className="text-sm font-semibold">Rapor jabatan</Label>
                <select id="rapor-jabatan" className={SELECT} value={jabatanDipilih}
                  onChange={e => setDraf(d => d && ({ ...d, rapor: [...(e.target.value ? [e.target.value] : []), ...d.rapor.filter(r => r === RAPOR_GURU)] }))}>
                  <option value="">— tidak ada (guru saja) —</option>
                  {raporJabatan.map(r => <option key={r.kode} value={r.kode}>{r.nama}</option>)}
                </select>
              </div>

              <fieldset className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="size-4" checked={pakaiGuru}
                    onChange={e => setDraf(d => d && ({ ...d, rapor: tukar(d.rapor, RAPOR_GURU, e.target.checked), modul: e.target.checked && d.modul.length === 0 ? ['GQ'] : d.modul }))} />
                  Dinilai juga sebagai Guru Qur&apos;an
                </label>
                {pakaiGuru && (
                  <div className="space-y-1.5 pl-6">
                    <p className="text-xs text-muted-foreground">Modul yang diampu (dirata-rata sama). Pilih Guru Ekstra <em>atau</em> Dukungan Ekstra RQ.</p>
                    {MODUL_GURU.map(m => (
                      <label key={m} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" className="size-4" checked={draf.modul.includes(m)}
                          onChange={e => setDraf(d => {
                            if (!d) return d
                            let modul = tukar(d.modul, m, e.target.checked)
                            // Guru Ekstra dan Dukungan Ekstra saling menggantikan.
                            if (e.target.checked && m === 'GE') modul = modul.filter(x => x !== 'GN')
                            if (e.target.checked && m === 'GN') modul = modul.filter(x => x !== 'GE')
                            return { ...d, modul, lampiran: d.lampiran.filter(x => !modul.includes(x)) }
                          })} />
                        {MODUL_NAMA[m]}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              <fieldset className="space-y-1.5">
                <legend className="text-sm font-semibold">Lampiran (tidak masuk nilai)</legend>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4" checked={draf.lampiran.includes('GE')} disabled={draf.modul.includes('GE')}
                    onChange={e => setDraf(d => d && ({ ...d, lampiran: tukar(d.lampiran, 'GE', e.target.checked) }))} />
                  Mengajar ekstra — dinilai Koord. Ekstra &amp; self, dicantumkan sebagai lampiran
                </label>
              </fieldset>

              <div className="space-y-1">
                <Label htmlFor="status-peserta" className="text-sm font-semibold">Status</Label>
                <select id="status-peserta" className={SELECT} value={draf.status}
                  onChange={e => setDraf(d => d && ({ ...d, status: e.target.value as Draf['status'] }))}>
                  <option value="aktif">Aktif — ikut dinilai</option>
                  <option value="dikecualikan">Dikecualikan — tidak ikut tahun ini</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="catatan-peserta" className="text-sm font-semibold">Catatan</Label>
                <Textarea id="catatan-peserta" rows={2} maxLength={500} value={draf.catatan}
                  onChange={e => setDraf(d => d && ({ ...d, catatan: e.target.value }))} placeholder="mis. baru bergabung Oktober, cuti 3 bulan" />
              </div>

              <DialogFooter className="sm:justify-between">
                <Button variant="ghost" className="text-destructive" disabled={proses} onClick={() => hapus(sunting)}><Trash2 /> Keluarkan</Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setSunting(null)}>Batal</Button>
                  <Button disabled={proses} onClick={simpanSunting}>Simpan</Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

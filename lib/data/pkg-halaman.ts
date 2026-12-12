import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { canManagePkg } from '@/lib/auth/permissions'
import { tolakAkses } from '@/lib/auth/tolak-akses'
import {
  getBank, getDaftarPeriode, getInputKepala, getPenugasan, getPenyesuaian, getPeserta, pilihPeriode,
  type BankPkg,
} from '@/lib/data/pkg'
import type { PkgInputKepala, PkgPenugasan, PkgPenyesuaian, PkgPeriode, PkgPeserta } from '@/lib/pkg/types'
import type { SessionData } from '@/types'

/**
 * Bahan bersama keempat halaman Kepala RQ (/pkg, /pkg/peserta, /pkg/penugasan,
 * /pkg/input): sesi, periode terpilih (?tahun=), dan seluruh isinya.
 *
 * `periode` null = belum ada periode (atau tabelnya belum ada — `tabelHilang`).
 */
export type MuatanPkg =
  | { session: SessionData; tabelHilang: true; daftar: []; periode: null }
  | { session: SessionData; tabelHilang: false; daftar: PkgPeriode[]; periode: null }
  | {
      session: SessionData
      tabelHilang: false
      daftar: PkgPeriode[]
      periode: PkgPeriode
      bank: BankPkg
      peserta: PkgPeserta[]
      penugasan: PkgPenugasan[]
      inputKepala: PkgInputKepala[]
      penyesuaian: PkgPenyesuaian[]
    }

export async function muatPkg(tahun?: string): Promise<MuatanPkg> {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!canManagePkg(session.role)) await tolakAkses()

  const daftar = await getDaftarPeriode()
  if (daftar === null) return { session, tabelHilang: true, daftar: [], periode: null }
  const periode = pilihPeriode(daftar, tahun ? Number(tahun) : null)
  if (!periode) return { session, tabelHilang: false, daftar, periode: null }

  const [bank, peserta, penugasan, inputKepala, penyesuaian] = await Promise.all([
    getBank(periode.id), getPeserta(periode.id), getPenugasan(periode.id),
    getInputKepala(periode.id), getPenyesuaian(periode.id),
  ])
  return { session, tabelHilang: false, daftar, periode, bank, peserta, penugasan, inputKepala, penyesuaian }
}

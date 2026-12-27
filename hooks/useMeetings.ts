'use client'

import { useState } from 'react'
import { pecahNotulen } from '@/lib/rapat/pecah'

/** Satu butir notulen = satu baris agenda_items, dengan sifatnya sendiri. */
export interface ButirDraft {
  /** Id baris yang sudah tersimpan — dikirim balik supaya status Papan Rapat tidak hilang saat disunting. */
  id?: string
  tag: string
  discussion: string
  follow_up: string
  /** Approval: yang disetujui memerlukan biaya (diisi bendahara di Papan Rapat). */
  butuh_biaya?: boolean
  pic?: string
  tenggat?: string
}

/** Poin rapat, mis. "Wisuda Akbar", berisi satu butir atau lebih. */
export interface PoinDraft {
  judul: string
  butir: ButirDraft[]
}

const butirKosong = (): ButirDraft => ({ tag: 'informasi', discussion: '', follow_up: '', pic: '', tenggat: '' })
const poinKosong = (): PoinDraft => ({ judul: '', butir: [butirKosong()] })

/** Draf di perangkat dari versi lama berbentuk daftar datar tanpa poin. */
export function drafKePoin(d: { poin?: PoinDraft[]; items?: ButirDraft[] }): PoinDraft[] {
  return d.poin ?? (d.items ?? []).map(b => ({ judul: '', butir: [b] }))
}

export function usePoinRapat(awal: PoinDraft[] = []) {
  const [poin, setPoin] = useState<PoinDraft[]>(awal.length > 0 ? awal : [poinKosong()])

  const ubahPoin = (p: number, f: (x: PoinDraft) => PoinDraft) =>
    setPoin(prev => prev.map((x, i) => (i === p ? f(x) : x)))

  return {
    poin,
    ganti: (baru: PoinDraft[]) => setPoin(baru.length > 0 ? baru : [poinKosong()]),
    tambahPoin: () => setPoin(prev => [...prev, poinKosong()]),
    hapusPoin: (p: number) => setPoin(prev => prev.filter((_, i) => i !== p)),
    ubahJudul: (p: number, judul: string) => ubahPoin(p, x => ({ ...x, judul })),
    // Butir baru meneruskan sifat Informasi, bukan sifat butir di atasnya:
    // menyalin "Approval" diam-diam akan menambah antrean keputusan palsu.
    tambahButir: (p: number) => ubahPoin(p, x => ({ ...x, butir: [...x.butir, butirKosong()] })),
    hapusButir: (p: number, b: number) => ubahPoin(p, x => ({ ...x, butir: x.butir.filter((_, i) => i !== b) })),
    ubahButir: (p: number, b: number, ubahan: Partial<ButirDraft>) =>
      ubahPoin(p, x => ({ ...x, butir: x.butir.map((y, i) => (i === b ? { ...y, ...ubahan } : y)) })),
    /** Sifat yang tidak sah di jenis rapat baru dikembalikan ke Informasi. */
    batasiSifat: (boleh: string[]) =>
      setPoin(prev => prev.map(x => ({ ...x, butir: x.butir.map(b => (boleh.includes(b.tag) ? b : { ...b, tag: 'informasi' })) }))),
    /**
     * Pecah satu butir panjang per baris. Pecahan pertama mewarisi id butir
     * asal, jadi status papan & tautan tugasnya tidak putus.
     *
     * Poin yang sudah berjudul tetap utuh — subjudul di dalam teksnya menjadi
     * awalan butir. Poin tanpa judul boleh terbelah menjadi beberapa poin.
     */
    pecah: (p: number, b: number) => setPoin(prev => prev.flatMap((x, i) => {
      if (i !== p) return [x]
      const asal = x.butir[b]
      const hasil = pecahNotulen(asal.discussion)
      let pertama = true
      const buat = (discussion: string): ButirDraft => {
        const jadi = pertama ? { ...asal, discussion } : { ...butirKosong(), tag: asal.tag, discussion }
        pertama = false
        return jadi
      }
      if (x.judul.trim()) {
        const butir = hasil.flatMap(h => h.butir.map(t => buat(h.judul ? `${h.judul}: ${t}` : t)))
        return [{ ...x, butir: [...x.butir.slice(0, b), ...butir, ...x.butir.slice(b + 1)] }]
      }
      return [
        { judul: '', butir: x.butir.slice(0, b) },
        ...hasil.map(h => ({ judul: h.judul, butir: h.butir.map(buat) })),
        { judul: '', butir: x.butir.slice(b + 1) },
      ].filter(k => k.butir.length > 0)
    })),
  }
}

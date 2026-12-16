'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { simpanFormulirAction } from '@/app/actions/pkg-isi'
import type { Portal } from '@/lib/data/pkg-saya'
import type { TipePenilai } from '@/lib/pkg/types'

/**
 * Tombol Kirim di daftar tugas untuk draf yang semua isiannya sudah lengkap —
 * penilai tak perlu membuka formulir dan melangkah sampai halaman tinjau.
 * Isian diambil dari yang tersimpan (jawaban kosong dikirim); server memeriksa
 * kelengkapan sekali lagi dengan aturan yang sama dengan formulir.
 */
export function KirimDariDaftar({ portal, pesertaId, tipe, nama }: {
  portal: Portal; pesertaId: string; tipe: TipePenilai; nama: string
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [pending, start] = useTransition()

  async function kirim() {
    const ok = await confirm({
      title: `Kirim penilaian ${nama}?`,
      description: 'Semua butir sudah terisi. Setelah dikirim, Antum masih bisa membukanya untuk mengubah selama pengisian dibuka.',
      confirmText: 'Kirim',
      tone: 'default',
    })
    if (!ok) return
    start(async () => {
      const res = await simpanFormulirAction({ portal, pesertaId, tipe, jawaban: [], refleksi: [], kirim: true })
      if ('error' in res) toast.error(res.error)
      else {
        toast.success(`Penilaian ${nama} terkirim`)
        router.refresh()
      }
    })
  }

  return (
    <Button type="button" size="sm" onClick={kirim} disabled={pending} className="shrink-0">
      <Send className="h-3.5 w-3.5" />{pending ? 'Mengirim…' : 'Kirim'}
    </Button>
  )
}

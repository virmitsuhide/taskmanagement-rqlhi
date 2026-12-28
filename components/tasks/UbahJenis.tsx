'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { ubahJenisTugasAction } from '@/app/actions/tasks'
import { INFO_JENIS, JENIS_TUGAS, LABEL_BELUM } from '@/lib/tasks/jenis'
import { TitikJenis } from './JenisTugas'
import type { JenisTugas } from '@/types'

/** Pilih atau ganti jenis langsung dari halaman tugas. */
export function UbahJenis({ taskId, jenis }: { taskId: string; jenis: JenisTugas | null }) {
  const [pending, mulai] = useTransition()
  return (
    <label className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-xs font-medium">
      <TitikJenis jenis={jenis} />
      <select
        aria-label="Jenis pekerjaan"
        value={jenis ?? ''}
        disabled={pending}
        className="bg-transparent outline-none focus-visible:underline [&>option]:bg-card"
        onChange={e => {
          const nilai = e.target.value
          mulai(async () => {
            const r = await ubahJenisTugasAction(taskId, nilai)
            if (r.error) toast.error(r.error)
          })
        }}
      >
        {!jenis && <option value="" disabled>Jenis: {LABEL_BELUM.toLowerCase()}</option>}
        {JENIS_TUGAS.map(j => <option key={j} value={j}>{INFO_JENIS[j].label}</option>)}
      </select>
    </label>
  )
}

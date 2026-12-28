'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface PilihanSaringan {
  label: string
  href: string
  active: boolean
  count?: number
}

/**
 * Satu saringan dalam satu tombol: "Jabatan: Semua ▾". Isinya <select> asli
 * (ditumpuk transparan), jadi di HP memakai pemilih bawaan dan tetap bisa
 * dipakai lewat papan ketik. Pilihan pertama dianggap nilai bawaan.
 */
export function SaringanPilih({ label, options, className }: { label: string; options: PilihanSaringan[]; className?: string }) {
  const router = useRouter()
  const [pending, mulai] = useTransition()
  const aktif = options.find(o => o.active) ?? options[0]
  const disaring = aktif !== options[0]
  return (
    <span className={cn(
      'relative inline-flex h-11 max-w-full items-center gap-1.5 rounded-[10px] border border-input bg-card pl-3 pr-2.5 text-[13px] transition-colors hover:border-foreground/30 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring md:h-9',
      disaring && 'border-primary/50 bg-primary-wash',
      pending && 'opacity-60',
      className,
    )}>
      <span className="shrink-0 text-muted-foreground" aria-hidden>{label}</span>
      <span className="truncate font-semibold" aria-hidden>{aktif?.label}</span>
      <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <select
        aria-label={label}
        value={aktif?.href}
        onChange={e => { const href = e.target.value; mulai(() => router.push(href, { scroll: false })) }}
        className="absolute inset-0 w-full cursor-pointer text-base opacity-0 [&>option]:bg-card [&>option]:text-foreground"
      >
        {options.map(o => (
          <option key={o.href} value={o.href}>{o.label}{o.count !== undefined ? ` (${o.count.toLocaleString('id-ID')})` : ''}</option>
        ))}
      </select>
    </span>
  )
}

/** Sebaris saringan. Di HP dilipat di balik tombol "Saring" supaya isi halaman langsung terlihat. */
export function BarisSaringan({ aktif = 0, children }: { aktif?: number; children: React.ReactNode }) {
  const [buka, setBuka] = useState(false)
  return (
    <div className="print:hidden">
      <button
        type="button"
        aria-expanded={buka}
        onClick={() => setBuka(b => !b)}
        className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-input bg-card px-4 text-[13px] font-semibold md:hidden"
      >
        <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden />
        Saring{aktif > 0 && ` (${aktif})`}
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', buka && 'rotate-180')} aria-hidden />
      </button>
      <div className={cn('flex-wrap items-center gap-2 max-md:mt-2 md:flex', buka ? 'flex' : 'hidden')}>{children}</div>
    </div>
  )
}

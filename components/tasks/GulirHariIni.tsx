'use client'

import { useEffect, useRef } from 'react'

/**
 * Bingkai gulir Gantt yang langsung membuka di sekitar hari ini. Tanpa ini
 * kanvas mulai dari batang paling lama, dan yang sedang berjalan harus dicari.
 */
export function GulirHariIni({ hariIniPx, className, children }: { hariIniPx: number | null; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || hariIniPx === null) return
    const lebarNama = parseFloat(getComputedStyle(el).getPropertyValue('--nama')) || 0
    // Hari ini diletakkan di sepertiga kiri kanvas: yang lalu sedikit, yang akan datang banyak.
    el.scrollLeft = Math.max(0, hariIniPx - (el.clientWidth - lebarNama) / 3)
  }, [hariIniPx])
  return (
    <div ref={ref} tabIndex={0} role="region" aria-label="Garis waktu, bisa digeser ke samping" className={className}>{children}</div>
  )
}

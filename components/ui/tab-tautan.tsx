import Link from 'next/link'
import { cn } from '@/lib/utils'

export interface TabTautanItem {
  label: string
  href: string
  active: boolean
  count?: number
  /** Angkanya menuntut perhatian (mis. lewat tenggat). */
  genting?: boolean
}

/** Deretan tab bergaris bawah; tiap tab adalah tautan. Di HP digeser mendatar. */
export function TabTautan({ label, items, className }: { label: string; items: TabTautanItem[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn('flex gap-6 overflow-x-auto border-b [scrollbar-width:none] max-md:gap-5 [&::-webkit-scrollbar]:hidden print:hidden', className)}>
      {items.map(t => (
        <Link
          key={t.href}
          href={t.href}
          scroll={false}
          aria-current={t.active ? 'page' : undefined}
          className={cn(
            'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            t.active ? 'border-primary font-semibold text-foreground' : 'border-transparent font-medium text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn('tabular-nums', t.genting && t.count > 0 && 'font-semibold text-destructive')}>{t.count.toLocaleString('id-ID')}</span>
          )}
        </Link>
      ))}
    </nav>
  )
}

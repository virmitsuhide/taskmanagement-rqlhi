import { TabTautan } from '@/components/ui/tab-tautan'
import { canViewAnalytics, getSprintJabatan } from '@/lib/auth/permissions'
import type { UserRole } from '@/types'

type TampilanTugas = 'daftar' | 'papan' | 'gantt' | 'sprint' | 'analitik'

/** Tab yang sama di semua halaman tugas, supaya pindah tampilan selalu di tempat yang sama. */
export function NavTugas({ aktif, role, className }: { aktif: TampilanTugas; role: UserRole; className?: string }) {
  const tab: { kunci: TampilanTugas; label: string; href: string; boleh: boolean }[] = [
    { kunci: 'daftar', label: 'Daftar', href: '/tasks', boleh: true },
    { kunci: 'papan', label: 'Papan', href: '/tasks/board', boleh: true },
    { kunci: 'gantt', label: 'Gantt', href: '/tasks/gantt', boleh: true },
    { kunci: 'sprint', label: 'Sprint', href: '/tasks/sprint', boleh: getSprintJabatan(role).length > 0 },
    { kunci: 'analitik', label: 'Analitik', href: '/tasks/analitik', boleh: canViewAnalytics(role) },
  ]
  return (
    <TabTautan
      label="Tampilan tugas"
      className={className}
      items={tab.filter(t => t.boleh).map(t => ({ label: t.label, href: t.href, active: t.kunci === aktif }))}
    />
  )
}

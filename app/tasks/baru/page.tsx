import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth/session'
import { canAssignAnyTask, canViewMeeting, canViewTasks, getAssignableRoles } from '@/lib/auth/permissions'
import { createServerClient } from '@/lib/supabase/server'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { TaskForm } from '@/components/tasks/TaskForm'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { bacaJenis } from '@/lib/tasks/jenis'
import { stripMarkdown } from '@/lib/markdown'
import type { AgendaItem, MeetingType, User, TaskHorizon } from '@/types'

interface SearchParams {
  meeting_id?: string
  agenda_id?: string
  title?: string
  personal?: string
  horizon?: string  // 'pendek' | 'panjang'
  jenis?: string    // 'task' | 'assignment' | 'project'
}

export default async function BuatTaskPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const sp = await searchParams
  const session = await getSession()
  if (!session) redirect('/login')
  // Amanah BPA & BPI tidak melewati modul tugas; tanpa baris ini alamatnya
  // tetap terbuka walau menunya sudah disembunyikan.
  if (!canViewTasks(session.role)) redirect('/rapat')

  const isPersonal = sp.personal === '1'
  // Akses: kalau delegasi, butuh canAssignAnyTask. Kalau personal, semua role boleh.
  if (!isPersonal && !canAssignAnyTask(session.role)) redirect('/tasks')

  const supabase = createServerClient()
  let assignableUsers: User[] = []
  if (!isPersonal) {
    const assignableRoles = getAssignableRoles(session.role)
    const { data } = await supabase
      .from('users')
      .select('id, username, role, display_name, email')
      .in('role', assignableRoles)
      .order('display_name')
    assignableUsers = (data ?? []) as User[]
  }

  // Dari butir rapat: judul, PIC, dan tenggat dibaca dari notulennya — bukan
  // dititipkan di alamat halaman — dan hanya bila notulennya boleh dibaca.
  let butir: Pick<AgendaItem, 'discussion' | 'follow_up' | 'pic' | 'tenggat'> | null = null
  if (sp.agenda_id) {
    const { data } = await supabase.from('agenda_items').select('*, rapat:meetings!inner(type)').eq('id', sp.agenda_id).maybeSingle()
    const baris = data as (AgendaItem & { rapat: { type: MeetingType } }) | null
    if (baris && canViewMeeting(session.role, baris.rapat.type)) butir = baris
  }
  const teksButir = butir ? butir.follow_up || stripMarkdown(butir.discussion) : ''
  const judulButir = teksButir.length > 120 ? `${teksButir.slice(0, 117).trimEnd()}...` : teksButir
  const pic = butir?.pic?.trim().toLowerCase()

  const horizon: TaskHorizon | undefined = isPersonal
    ? (sp.horizon === 'panjang' ? 'panjang' : 'pendek')
    : undefined

  const title = isPersonal
    ? (horizon === 'panjang' ? 'Tugas Pribadi — Jangka Panjang' : 'Tugas Pribadi — Jangka Pendek')
    : 'Delegasikan Tugas'

  return (
    <div className="flex min-h-full flex-col">
      <DashboardHeader
        displayName={session.displayName}
        role={session.role}
        title={title}
        breadcrumbs={[{ label: 'Tugas', href: '/tasks' }, { label: title }]}
      />
      <div className="flex-1 bg-muted/50 dark:bg-background">
      <div className="p-4 md:p-8 max-w-2xl mx-auto">
        <Button asChild variant="ghost" size="sm" className="mb-4">
          <Link href={sp.meeting_id ? `/rapat/${sp.meeting_id}` : '/tasks'}>
            <ArrowLeft className="h-4 w-4 mr-1" />Kembali
          </Link>
        </Button>

        {sp.meeting_id && (
          <p className="text-sm text-muted-foreground mb-4 px-1">
            Tugas ini akan terhubung ke notulen rapat.
          </p>
        )}

        <TaskForm
          assignableUsers={assignableUsers}
          defaults={{
            title: sp.title || judulButir || undefined,
            description: teksButir.length > 120 ? teksButir : undefined,
            assignedTo: pic ? assignableUsers.find(u => u.display_name.trim().toLowerCase() === pic)?.id : undefined,
            dueDate: butir?.tenggat ?? undefined,
            jenis: bacaJenis(sp.jenis) ?? undefined,
            meetingId: sp.meeting_id,
            agendaId: sp.agenda_id,
          }}
          personalMode={isPersonal ? {
            selfUserId: session.userId,
            selfName: session.displayName,
            horizon,
          } : undefined}
        />
      </div>
      </div>
    </div>
  )
}

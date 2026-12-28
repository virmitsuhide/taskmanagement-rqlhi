import { createServerClient } from '@/lib/supabase/server'
import { getBoardDivisions } from '@/lib/auth/permissions'
import { labelPemegang } from '@/lib/data/gantt'
import { tanggalWIB } from '@/lib/rq/ujian'
import type { TugasAnalitik } from '@/lib/tasks/analitik'
import type { Task, TaskHistoryAction, UserRole } from '@/types'

export interface PemegangTugas { id: string; role: UserRole; label: string }

/** PostgREST membatasi 1000 baris per permintaan. */
async function semua<T>(ambil: (dari: number, ke: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await ambil(dari, dari + 999)
    if (error) throw new Error(`Gagal memuat analitik tim: ${error.message}`)
    const baris = (data ?? []) as T[]
    hasil.push(...baris)
    if (baris.length < 1000) return hasil
  }
}

/**
 * Bahan Analitik Tim. Cakupannya jabatan yang papan tugasnya boleh dibuka
 * peran ini (getBoardDivisions), jadi tidak ada tugas yang baru terlihat di sini.
 */
export async function getTugasTim(role: UserRole): Promise<{ tugas: TugasAnalitik[]; pemegang: PemegangTugas[] }> {
  const divisi = getBoardDivisions(role)
  if (divisi.length === 0) return { tugas: [], pemegang: [] }
  const supabase = createServerClient()

  const [orang, baris, serah] = await Promise.all([
    semua<{ id: string; display_name: string; role: UserRole }>((a, b) =>
      supabase.from('users').select('id, display_name, role').in('role', divisi).order('id').range(a, b)),
    // Bintang: kolom jenis (0140) ikut bila sudah ada, dan halaman tetap terbuka bila belum.
    semua<Task>((a, b) =>
      supabase.from('tasks').select('*').is('deleted_at', null).order('id').range(a, b)),
    semua<{ task_id: string; action: TaskHistoryAction | null; created_at: string }>((a, b) =>
      supabase.from('task_history').select('id, task_id, action, created_at').eq('new_status', 'submitted').order('id').range(a, b)),
  ])

  // Baris 'edited' membawa status yang sedang berlaku, jadi memperbaiki hasil
  // sesudah diserahkan bukan penyerahan baru.
  const serahTerakhir = new Map<string, string>()
  for (const s of serah) {
    if ((s.action ?? 'status') !== 'status') continue
    const lama = serahTerakhir.get(s.task_id)
    if (!lama || s.created_at > lama) serahTerakhir.set(s.task_id, s.created_at)
  }

  const jumlahPerJabatan = new Map<UserRole, number>()
  for (const o of orang) jumlahPerJabatan.set(o.role, (jumlahPerJabatan.get(o.role) ?? 0) + 1)
  const pemegang = orang.map(o => ({ id: o.id, role: o.role, label: labelPemegang(o, jumlahPerJabatan.get(o.role) ?? 1) }))
  const dikenal = new Set(pemegang.map(p => p.id))

  return {
    pemegang,
    tugas: baris.filter(t => dikenal.has(t.assigned_to)).map(t => {
      const sah = t.status === 'done' ? t.verified_at ?? t.updated_at : null
      return {
        id: t.id, title: t.title, status: t.status, jenis: t.jenis ?? null, userId: t.assigned_to,
        dibuat: tanggalWIB(t.created_at), mulai: t.start_date, tenggat: t.due_date,
        diserahkan: sah ? tanggalWIB(serahTerakhir.get(t.id) ?? sah) : null,
        disahkan: sah ? tanggalWIB(sah) : null,
      }
    }),
  }
}

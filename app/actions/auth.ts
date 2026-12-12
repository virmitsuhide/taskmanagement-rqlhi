'use server'

import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { createServerClient } from '@/lib/supabase/server'
import { isContractExpired } from '@/lib/auth/contract'
import { createSession, destroySession } from '@/lib/auth/session'
import { createTeacherSession } from '@/lib/auth/teacher-session'
import { createEmployeeSession } from '@/lib/auth/employee-session'
import { berandaPengurus } from '@/lib/auth/permissions'
import { tujuanLogin } from '@/lib/auth/tujuan-login'
import { POLA_USERNAME_TR } from '@/lib/rq/tahsin-rekomendasi'
import { muatSuasanaSaatLogin } from '@/lib/tampilan/suasana-akun'
import type { UserRole } from '@/types'

/**
 * Login terpadu: satu form untuk pengurus, guru, dan karyawan.
 * Deteksi otomatis — `users` (pengurus) dulu, lalu `teachers` (guru), lalu
 * `employees` (karyawan). Username ketiganya tidak bentrok (dicek 12 Des 2026);
 * bila kelak bentrok, akun yang lebih dulu dicek yang menang.
 *
 * "Ingat saya" (bawaan dicentang) = sesi 30 hari; tanpa centang = sesi
 * berakhir saat peramban ditutup (lib/auth/masa-sesi.ts).
 */
export async function loginAction(_: unknown, formData: FormData) {
  const username = (formData.get('username') as string)?.trim()
  const password = formData.get('password') as string
  const ingat = formData.get('ingat') === 'on'

  if (!username || !password) {
    return { error: 'Username dan password wajib diisi.' }
  }

  const supabase = createServerClient()
  // Papan ketik HP mengapitalkan huruf pertama ("Ust_hendra") dan .eq() peka
  // huruf besar. Semua username huruf kecil, kecuali akun bersama Tahsin
  // Rekomendasi TR1, TR2, … yang huruf besar.
  const kecil = username.toLowerCase()
  const dicari = POLA_USERNAME_TR.test(username.toUpperCase()) ? username.toUpperCase() : kecil

  // 1. Coba sebagai pengurus (users)
  const { data: user } = await supabase
    .from('users')
    .select('id, username, password_hash, role, display_name')
    .in('username', [...new Set([username, kecil])])
    .maybeSingle()

  if (user && (await bcrypt.compare(password, user.password_hash))) {
    await createSession({
      userId: user.id,
      username: user.username,
      role: user.role as UserRole,
      displayName: user.display_name,
    }, ingat)
    // Suasana tampilan tersimpan di akun ikut ke perangkat ini. Tidak pernah
    // melempar galat — login tidak boleh gagal karenanya.
    await muatSuasanaSaatLogin('users', user.id).catch(() => {})
    redirect(tujuanLogin(formData.get('next'), 'pengurus') ?? berandaPengurus(user.role as UserRole))
  }

  // 2. Coba sebagai guru (teachers).
  const { data: teacher } = await supabase
    .from('teachers')
    .select('id, username, password_hash, full_name, is_active, contract_end')
    .eq('username', dicari)
    // Akun terhapus kehilangan akses saat itu juga.
    .is('deleted_at', null)
    .maybeSingle()

  if (teacher && (await bcrypt.compare(password, teacher.password_hash))) {
    if (!teacher.is_active) {
      return { error: 'Akun guru ini sudah dinonaktifkan. Hubungi admin.' }
    }
    if (isContractExpired(teacher.contract_end)) {
      return { error: 'Masa kontrak akun ini sudah berakhir. Hubungi admin RQ.' }
    }
    await createTeacherSession({
      teacherId: teacher.id,
      username: teacher.username,
      fullName: teacher.full_name,
    }, ingat)
    // Suasana tampilan tersimpan di akun ikut ke perangkat ini. Tidak pernah
    // melempar galat — login tidak boleh gagal karenanya.
    await muatSuasanaSaatLogin('teachers', teacher.id).catch(() => {})
    redirect(tujuanLogin(formData.get('next'), 'guru') ?? '/guru')
  }

  // 3. Coba sebagai karyawan (employees).
  const { data: employee } = await supabase
    .from('employees')
    .select('id, username, password_hash, full_name, is_active, contract_end')
    .in('username', [...new Set([username, kecil])])
    .is('deleted_at', null)
    .maybeSingle()

  if (employee && (await bcrypt.compare(password, employee.password_hash))) {
    if (!employee.is_active) {
      return { error: 'Akun karyawan ini sudah dinonaktifkan. Hubungi admin.' }
    }
    if (isContractExpired(employee.contract_end)) {
      return { error: 'Masa kontrak akun ini sudah berakhir. Hubungi admin RQ.' }
    }
    await createEmployeeSession({
      employeeId: employee.id,
      username: employee.username,
      fullName: employee.full_name,
    }, ingat)
    await muatSuasanaSaatLogin('employees', employee.id).catch(() => {})
    redirect(tujuanLogin(formData.get('next'), 'karyawan') ?? '/karyawan/profil')
  }

  // 4. Tidak cocok di ketiganya
  return { error: 'Username atau password salah.' }
}

export async function logoutAction() {
  await destroySession()
  redirect('/login')
}

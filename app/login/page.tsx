'use client'

import { useActionState } from 'react'
import { loginAction } from '@/app/actions/auth'
import {
  LoginShell, LoginFields, LoginError, LoginSubmit, LoginHelp,
} from '@/components/auth/LoginShell'
import { LoginTujuan } from '@/components/auth/LoginTujuan'

/**
 * Satu halaman masuk untuk semua akun — pengurus, guru, dan karyawan. Jenis
 * akunnya dikenali dari username (app/actions/auth.ts); /guru/login dan
 * /karyawan/login hanya mengalihkan ke sini.
 */
export default function LoginPage() {
  const [state, action, isPending] = useActionState(loginAction, null)

  return (
    <LoginShell
      gambar="fajar"
      eyebrow="Masuk · pengurus, guru & karyawan"
      title={<>Assalamu&rsquo;alaikum, <em>Ustadz/ah.</em></>}
      subtitle="Masukkan username dan password Anda."
    >
      <form action={action} className="space-y-4">
        <LoginTujuan />
        <LoginFields disabled={isPending} usernamePlaceholder="username dari admin" ingat />
        <LoginError message={state?.error} />
        <LoginSubmit pending={isPending} />
        <LoginHelp />
      </form>
    </LoginShell>
  )
}

/**
 * Membuat akun penilai eksternal PKG (drizzle/0131, 0132, 0134): BPH SDM,
 * BPH Keuangan, BPH Kurikulum, BPH Humas, Kepala Sekolah SD & SMP.
 *
 * Jalankan SETELAH 0131 masuk:
 *
 *     npm run seed:bph-pkg
 *
 * Password awalnya 'bismillah' — segera ganti lewat Profil → Ganti Password,
 * atau reset dari menu Akun & Password. Aman diulang: akun yang sudah ada
 * TIDAK ditimpa password-nya.
 */
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import * as dotenv from 'dotenv'
import { resolve } from 'path'

dotenv.config({ path: resolve(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
)

const AKUN = [
  { username: 'bph_sdm', role: 'bph_sdm', display_name: 'BPH SDM' },
  { username: 'bph_keu', role: 'bph_keu', display_name: 'BPH Keuangan' },
  { username: 'bph_kur', role: 'bph_kur', display_name: 'BPH Kurikulum' },
  { username: 'bph_humas', role: 'bph_humas', display_name: 'BPH Humas' },
  // 0134 — penilai eksternal Koordinator Unit (BOBOT_PKG_final).
  { username: 'kepsek_sd', role: 'kepsek_sd', display_name: 'Kepala Sekolah SD' },
  { username: 'kepsek_smp', role: 'kepsek_smp', display_name: 'Kepala Sekolah SMP' },
]

const PASSWORD = 'bismillah'

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10)
  let gagal = false

  for (const a of AKUN) {
    const { data: sudahAda, error: cariError } = await supabase
      .from('users').select('id, role').eq('username', a.username).maybeSingle()
    if (cariError) {
      console.error(`✗ ${a.username}: gagal memeriksa — ${cariError.message}`)
      gagal = true
      continue
    }
    if (sudahAda) {
      console.log(`✓ ${a.username} sudah ada (role: ${sudahAda.role}). Password TIDAK diubah.`)
      continue
    }
    const { error } = await supabase.from('users').insert({ ...a, password_hash: hash })
    if (error) {
      console.error(`✗ ${a.username}: ${error.message}`)
      if (error.message.includes('invalid input value for enum')) {
        console.error('  → drizzle/0131, 0132, atau 0134 (PASTE_TO_SUPABASE) belum dijalankan.')
      }
      gagal = true
      continue
    }
    console.log(`✓ ${a.username} dibuat (password: ${PASSWORD}).`)
  }

  if (gagal) process.exit(1)
}

main().catch(e => { console.error(e); process.exit(1) })

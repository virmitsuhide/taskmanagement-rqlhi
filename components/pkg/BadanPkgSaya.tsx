import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { FormulirPenilaian } from '@/components/pkg/FormulirPenilaian'
import { getRaporSaya, getTugasSaya, kelengkapanDraf, muatFormulir, type Identitas, type Portal, type Tugas } from '@/lib/data/pkg-saya'
import { KirimDariDaftar } from '@/components/pkg/KirimDariDaftar'
import { getRaporPeserta } from '@/lib/data/pkg-hasil'
import { LembarRapor } from '@/components/pkg/LembarRapor'
import { AksiPegawai } from '@/components/pkg/AksiPersetujuan'
import { PrintButton } from '@/components/keuangan/PrintButton'
import { LABEL_TIPE, TIPE_PENILAI, type TipePenilai } from '@/lib/pkg/types'
import { tanggalPanjang } from '@/components/pkg/PkgKepala'

/**
 * Isi halaman PKG bagi PENILAI — dipakai tiga portal (pengurus, guru,
 * karyawan) agar daftar tugas dan formulirnya persis sama; bingkai halamannya
 * (sidebar, header) yang berbeda dan disediakan masing-masing portal.
 */

const JUDUL_KELOMPOK: Record<TipePenilai, { judul: string; ket: string }> = {
  S: { judul: 'Penilaian diri sendiri', ket: 'Termasuk mutaba\'ah yaumiyah selama setahun.' },
  K: { judul: 'Sebagai Kepala RQ', ket: 'Bobot penilaian Kepala RQ 60%.' },
  KO: { judul: 'Sebagai atasan internal', ket: 'Menilai pegawai yang ditugaskan kepada Anda (Kumik / koordinator).' },
  E: { judul: 'Sebagai penilai eksternal', ket: 'Instrumen khusus BPH / Kepala Sekolah untuk pegawai RQ yang ditugaskan kepada Anda.' },
  P: { judul: 'Menilai rekan', ket: 'Jawaban rekan digabung dan ditampilkan tanpa nama.' },
}

const LABEL_STATUS = { belum: 'Belum diisi', draf: 'Draf', terkirim: 'Terkirim' } as const
const NADA_STATUS = { belum: 'outline', draf: 'warning', terkirim: 'success' } as const

/**
 * Satu baris tugas. Draf yang sudah lengkap mendapat tombol Kirim langsung;
 * draf yang belum lengkap menyebut apa yang kurang. `kurang` undefined =
 * kelengkapannya tidak dihitung (bukan draf, atau gagal dimuat).
 */
function BarisTugas({ t, basePath, portal, kurang }: { t: Tugas; basePath: string; portal: Portal; kurang?: string | null }) {
  const nama = t.tipe === 'S' ? 'Diri sendiri' : t.peserta.nama
  const siap = t.status === 'draf' && kurang === null
  return (
    <li className="flex items-center gap-2 pr-3 transition-colors hover:bg-muted/50">
      <Link href={`${basePath}/${t.peserta.id}/${t.tipe}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{nama}</span>
          <span className="block text-xs text-muted-foreground">
            {siap ? 'Semua butir sudah terisi — tinggal dikirim.'
              : kurang ? `Belum lengkap: ${kurang}.`
              : t.penugasan.length > 1 ? `${t.penugasan.length} lingkup penilaian` : '1 lingkup penilaian'}
          </span>
        </span>
        <Badge variant={NADA_STATUS[t.status]}>{t.status === 'terkirim' && <Check />}{LABEL_STATUS[t.status]}</Badge>
        {!siap && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      </Link>
      {siap && <KirimDariDaftar portal={portal} pesertaId={t.peserta.id} tipe={t.tipe} nama={nama} />}
    </li>
  )
}

export async function DaftarTugasPkg({ identitas, basePath }: { identitas: Identitas; basePath: string }) {
  const [hasil, rapor] = await Promise.all([getTugasSaya(identitas), getRaporSaya(identitas).catch(() => null)])
  const kartuRapor = rapor && (
    <Link href={`${basePath}/rapor`} className="flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary-wash p-4 text-sm">
      <span><strong>Rapor {rapor.periode.nama} sudah tersedia.</strong> {rapor.persetujuan.ttd_at ? 'Sudah Anda tandatangani.' : 'Silakan baca dan tandatangani.'}</span>
      <span className="shrink-0 font-semibold text-primary">Buka rapor →</span>
    </Link>
  )
  if (!hasil) {
    return (
      <div className="space-y-4">
        {kartuRapor}
        {!kartuRapor && <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Saat ini tidak ada penilaian PKG yang dibuka.</p>}
      </div>
    )
  }
  const { periode, tugas } = hasil
  const kelengkapan = await kelengkapanDraf(identitas, tugas)
  const menunggu = tugas.filter(t => t.terbuka && t.status !== 'terkirim').length

  return (
    <div className="space-y-6">
      {kartuRapor}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-warning">Penilaian Kinerja · Tahunan</p>
        <h1 className="font-heading text-2xl font-medium md:text-3xl">{periode.nama}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {tugas.length === 0 ? 'Belum ada penilaian yang ditugaskan kepada Anda.'
            : menunggu === 0 ? 'Semua penilaian Anda sudah terkirim. Jazakumullahu khairan.'
            : `${menunggu} penilaian menunggu Anda.`}
          {periode.tutup_isi && tugas.some(t => t.tipe !== 'K' && t.tipe !== 'KO') && <> Self & peer ditutup {tanggalPanjang(periode.tutup_isi)}.</>}
          {periode.tutup_ko && tugas.some(t => t.tipe === 'K' || t.tipe === 'KO') && <> KO & Kepala RQ ditutup {tanggalPanjang(periode.tutup_ko)}.</>}
        </p>
      </div>

      {(['S', 'KO', 'E', 'K', 'P'] as TipePenilai[]).map(tipe => {
        const baris = tugas.filter(t => t.tipe === tipe)
        if (baris.length === 0) return null
        const { judul, ket } = JUDUL_KELOMPOK[tipe]
        return (
          <section key={tipe} aria-labelledby={`tugas-${tipe}`} className="space-y-2">
            <div>
              <h2 id={`tugas-${tipe}`} className="font-heading text-lg font-medium">{judul}</h2>
              <p className="text-xs text-muted-foreground">{ket}</p>
            </div>
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {baris.map(t => <BarisTugas key={`${t.peserta.id}${t.tipe}`} t={t} basePath={basePath} portal={identitas.portal} kurang={kelengkapan.get(`${t.peserta.id}|${t.tipe}`)} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export async function FormulirPkgBadan({ identitas, pesertaId, tipe, basePath }: {
  identitas: Identitas
  pesertaId: string
  tipe: string
  basePath: string
}) {
  // Daftar resmi (termasuk E, penilai eksternal) — jangan disalin manual di sini.
  const sah = (TIPE_PENILAI as string[]).includes(tipe)
  const m = sah ? await muatFormulir(identitas, pesertaId, tipe as TipePenilai) : null
  if (!m) {
    return (
      <div className="space-y-3">
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Penilaian ini tidak ditemukan — mungkin tidak ditugaskan kepada Anda, atau pengisiannya sudah ditutup.
        </p>
        <p className="text-center text-sm"><Link href={basePath} className="font-semibold text-primary hover:underline">← Kembali ke daftar tugas</Link></p>
      </div>
    )
  }
  if (m.sapaanKosong) {
    return (
      <div className="space-y-3">
        <p className="rounded-2xl border border-warning/40 bg-warning/5 p-5 text-sm leading-relaxed">
          Sapaan Anda (ust/usth) belum tercatat di data kepegawaian, sehingga butir mutaba&apos;ah yaumiyah belum bisa ditampilkan dengan benar.
          Mohon minta Kepala RQ atau SDM melengkapinya, lalu buka kembali halaman ini.
        </p>
        <p className="text-center text-sm"><Link href={basePath} className="font-semibold text-primary hover:underline">← Kembali ke daftar tugas</Link></p>
      </div>
    )
  }
  const teks = m.periode.konfigurasi.teks
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-warning">{m.periode.nama} · {LABEL_TIPE[m.tipe]}</p>
        <h1 className="font-heading text-2xl font-medium md:text-3xl">
          {m.tipe === 'S' ? 'Penilaian diri sendiri' : m.peserta.nama}
        </h1>
        {m.pov.length > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            Antum menilai dari sudut pandang <strong className="font-semibold text-foreground">{m.pov.join(' & ')}</strong>:
            jawab berdasarkan yang Antum amati dalam amanah itu saja.
          </p>
        )}
      </div>
      <FormulirPenilaian
        // key: pindah ke penilaian lain di tab yang sama memulai dengan isian bersih.
        key={`${m.peserta.id}${m.tipe}`}
        portal={identitas.portal} pesertaId={m.peserta.id} tipe={m.tipe} namaPeserta={m.peserta.nama}
        bagian={m.bagian} refleksi={m.refleksi}
        awalJawaban={m.jawaban} awalRefleksi={m.jawabanRefleksi}
        statusAwal={m.status} terbuka={m.terbuka}
        pembuka={teks?.pembuka ?? ''} penutup={teks?.penutup ?? ''} kembaliHref={basePath}
        pilihanAwal={m.pilihanKomponen} bisaPilihBentuk={m.bisaPilihBentuk} formDasar={m.formDasar} awalDasar={m.jawabanDasar}
        lampiran={m.peserta.lampiran ?? []} raporDasar={m.raporDasar} nasihat={teks?.nasihat ?? ''}
      />
    </div>
  )
}

/** Rapor PKG milik penilai sendiri — hanya bila sudah dibagikan Kepala RQ. */
export async function RaporSayaBadan({ identitas, basePath }: { identitas: Identitas; basePath: string }) {
  const saya = await getRaporSaya(identitas)
  const ada = saya ? await getRaporPeserta(saya.periode, saya.peserta.id) : null
  if (!saya || !ada) {
    return (
      <div className="space-y-3">
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Rapor Anda belum dibagikan.</p>
        <p className="text-center text-sm"><Link href={basePath} className="font-semibold text-primary hover:underline">← Kembali</Link></p>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link href={basePath} className="text-sm font-semibold text-primary hover:underline">← Kembali</Link>
        <PrintButton />
      </div>
      <LembarRapor r={ada.hasil.rapor} sementara={false}>
        <AksiPegawai portal={identitas.portal} persetujuan={saya.persetujuan} />
      </LembarRapor>
    </div>
  )
}

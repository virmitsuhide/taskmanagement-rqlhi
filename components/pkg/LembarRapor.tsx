import type { RaporPkg } from '@/lib/pkg/rapor'
import { URUT_TIPE } from '@/lib/pkg/rapor'
import { MIN_PEER } from '@/lib/pkg/kesiapan'
import { LABEL_TIPE } from '@/lib/pkg/types'
import { cn } from '@/lib/utils'

const angka = (x: number | null | undefined, d = 2) =>
  (x === null || x === undefined ? '—' : x.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }))

const WARNA_PREDIKAT: Record<string, string> = {
  A: 'text-success', B: 'text-info', C: 'text-warning', D: 'text-destructive', E: 'text-destructive',
}

const tanggal = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

/**
 * Lembar rapor PKG satu pegawai. Murni tampilan atas `RaporPkg` — sama untuk
 * Kepala RQ (pratinjau/kalibrasi) dan pegawai (setelah dibagikan), dan
 * ramah cetak: kontrol di luar lembar ini diberi `print:hidden` oleh pemanggil.
 */
export function LembarRapor({ r, sementara, children }: {
  r: RaporPkg
  /** true = dihitung langsung dari jawaban, belum final — tampil dengan penanda "sementara". */
  sementara: boolean
  /** Blok tambahan di bawah rapor (tanda tangan, keberatan). */
  children?: React.ReactNode
}) {
  // Foto rapor model lama (sebelum BOBOT_PKG_final) tidak punya bagian rapor.
  if (!Array.isArray(r.rapor)) {
    return <p className="rounded-2xl border p-6 text-sm text-muted-foreground">Rapor ini dibuat dengan format lama dan tidak bisa ditampilkan.</p>
  }
  const dua = r.rapor.length > 1
  return (
    <article className="space-y-6 rounded-2xl border bg-card p-5 md:p-8 print:rounded-none print:border-0 print:p-0" aria-label={`Rapor ${r.periode.nama} ${r.peserta.nama}`}>
      <header className="space-y-1 border-b pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-warning">Rapor Penilaian Kinerja · {r.periode.nama}</p>
        <h2 className="font-heading text-2xl font-medium md:text-3xl">{r.peserta.nama}</h2>
        <p className="text-sm text-muted-foreground">
          Periode {tanggal(r.periode.mulai)} – {tanggal(r.periode.selesai)}
          {r.peserta.rapor.length > 0 && <> · Rapor: {r.peserta.rapor.map(n => n.split(' (')[0]).join(' + ')}</>}
          {r.peserta.modul.length > 0 && <> · Modul guru: {r.peserta.modul.join(', ')}</>}
        </p>
      </header>

      {(sementara || !r.lengkap) && (
        <p className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm print:border-black">
          {sementara ? <strong>Sementara.</strong> : <strong>Tidak lengkap.</strong>}{' '}
          {sementara ? 'Dihitung dari penilaian yang sudah terkirim; angka dapat berubah sampai periode difinalkan. ' : ''}
          {!r.lengkap && 'Sebagian komponen belum punya penilaian (atau input Kepala RQ belum diisi), sehingga nilainya belum utuh.'}
        </p>
      )}

      <section aria-label="Nilai akhir" className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nilai akhir</p>
          <p className="font-heading text-6xl font-medium leading-none tabular-nums">{r.akhir}</p>
        </div>
        {r.predikat && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Predikat</p>
            <p className={cn('font-heading text-3xl font-medium leading-none', WARNA_PREDIKAT[r.predikat.huruf[0]])}>
              {r.predikat.huruf} <span className="text-xl">— {r.predikat.sebutan}</span>
            </p>
          </div>
        )}
      </section>

      <section aria-label="Rincian per komponen">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Komponen</th>
                {dua && r.rapor.map(b => <th key={b.kode} className="px-2 py-2 text-right font-semibold">{b.nama.split(' (')[0]}</th>)}
                <th className="py-2 pl-2 text-right font-semibold">{dua ? 'Rata-rata' : 'Nilai'}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {r.komponen.map(k => (
                <tr key={k.kode} className="print:break-inside-avoid">
                  <td className="py-2 pr-3">{k.nama}</td>
                  {dua && r.rapor.map(b => (
                    <td key={b.kode} className="px-2 py-2 text-right tabular-nums text-muted-foreground">{angka(b.komponen.find(x => x.kode === k.kode)?.nilai)}</td>
                  ))}
                  <td className="py-2 pl-2 text-right tabular-nums">{angka(k.nilai)} <span className="text-muted-foreground">/ {k.poin}</span></td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2 pr-3" colSpan={dua ? r.rapor.length + 1 : 1}>Jumlah</td>
                <td className="py-2 pl-2 text-right tabular-nums">{angka(r.subtotal)} <span className="font-normal text-muted-foreground">/ 100</span></td>
              </tr>
              {r.penyesuaian.map(p => (
                <tr key={p.kode}>
                  <td className="py-2 pr-3" colSpan={dua ? r.rapor.length + 1 : 1}>{p.nama}{p.jumlah > 1 ? ` × ${p.jumlah}` : ''}</td>
                  <td className={cn('py-2 pl-2 text-right tabular-nums', p.poin < 0 ? 'text-destructive' : 'text-success')}>{p.poin * p.jumlah > 0 ? '+' : ''}{p.poin * p.jumlah}</td>
                </tr>
              ))}
              <tr className="border-t-2 font-bold">
                <td className="py-2 pr-3" colSpan={dua ? r.rapor.length + 1 : 1}>Nilai akhir (dibatasi 0–100, dibulatkan)</td>
                <td className="py-2 pl-2 text-right tabular-nums">{r.akhir}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {dua && <p className="mt-1 text-xs text-muted-foreground">Merangkap guru Qur&apos;an: tiap komponen = rata-rata rapor jabatan dan rapor Guru Qur&apos;an.</p>}
      </section>

      {r.rapor.map(b => {
        const tipe = URUT_TIPE.filter(t => (b.bobot[t] ?? 0) > 0)
        const dinilai = b.komponen.filter(k => !k.bersama)
        return (
          <section key={b.kode} aria-label={`Rapor ${b.nama}`} className="space-y-3 print:break-inside-avoid">
            <h3 className="font-heading text-lg font-medium">
              {dua ? `Rapor ${b.nama}` : 'Nilai menurut penilai'}
              {dua && <span className="ml-2 text-base text-muted-foreground tabular-nums">{angka(b.nilai)}</span>}
            </h3>
            <p className="text-xs text-muted-foreground">
              Tiap penilai menghasilkan nilai 0–100 (isiannya + komponen bersama: disiplin, spiritual, tahsin, tahfidz).
              {!r.peer.tampil && ` Penilaian rekan tidak ditampilkan karena baru ${r.peer.terkirim} orang (minimal ${MIN_PEER}); tetap ikut dihitung.`}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Komponen</th>
                    {tipe.map(t => <th key={t} className="px-2 py-2 text-right font-semibold">{LABEL_TIPE[t]} <span className="font-normal normal-case">{b.bobot[t]}%</span></th>)}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {dinilai.map(k => (
                    <tr key={k.kode}>
                      <td className="py-1.5 pr-3">{k.nama} <span className="text-muted-foreground">/ {k.poin}</span></td>
                      {tipe.map(t => (
                        <td key={t} className="px-2 py-1.5 text-right tabular-nums">{t in k.perTipe ? angka(k.perTipe[t] ?? null, 1) : <span className="text-muted-foreground">·</span>}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-1.5 pr-3 text-muted-foreground">Komponen bersama / 28</td>
                    {tipe.map(t => (
                      <td key={t} className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                        {angka(b.komponen.filter(k => k.bersama).reduce((a, k) => a + (k.nilai ?? 0), 0), 1)}
                      </td>
                    ))}
                  </tr>
                  <tr className="font-semibold">
                    <td className="py-1.5 pr-3">Nilai penilai</td>
                    {tipe.map(t => <td key={t} className="px-2 py-1.5 text-right tabular-nums">{angka(b.perTipe[t] ?? null, 1)}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <p className="text-sm font-semibold">Rincian butir {dua ? b.nama.split(' (')[0] : ''}</p>
              <div className="mt-2 space-y-3">
                {b.subBlok.map(sb => (
                  <div key={sb.kode} className="print:break-inside-avoid">
                    <p className="text-sm font-semibold">{sb.nama} <span className="font-normal text-muted-foreground">· {sb.komponen}</span></p>
                    <ul className="mt-1 divide-y rounded-lg border text-sm">
                      {sb.butir.map(x => (
                        <li key={x.kode} className="flex items-start gap-3 px-3 py-1.5">
                          <span className="w-14 shrink-0 text-xs tabular-nums text-muted-foreground">{x.kode}</span>
                          <span className="min-w-0 flex-1 leading-snug">{x.teks}</span>
                          <span className="w-14 shrink-0 text-right tabular-nums">{x.skor === null ? '—' : `${x.huruf ?? ''} ${angka(x.skor, 1)}`}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )
      })}

      {r.lampiran.length > 0 && (
        <section aria-label="Lampiran" className="space-y-2 print:break-inside-avoid">
          <h3 className="font-heading text-lg font-medium">Lampiran</h3>
          <p className="text-xs text-muted-foreground">Dinilai terpisah dan tidak masuk nilai akhir.</p>
          <ul className="divide-y rounded-lg border text-sm">
            {r.lampiran.map(l => (
              <li key={l.kode} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">{l.nama}</span>
                <span className="tabular-nums">{angka(l.skor, 1)} <span className="text-muted-foreground">/ 12</span></span>
                <span className="w-10 text-right font-semibold">{l.predikat ?? '—'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.narasi && (
        <section aria-label="Catatan Kepala RQ" className="space-y-4 print:break-inside-avoid">
          {[
            { judul: 'Serangkaian target yang telah diraih dan saran', teks: r.narasi.capaian },
            { judul: 'Target yang akan dicapai pada penilaian yang akan datang', teks: r.narasi.target },
          ].filter(x => x.teks).map(x => (
            <div key={x.judul}>
              <h3 className="font-heading text-lg font-medium">{x.judul}</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{x.teks}</p>
            </div>
          ))}
        </section>
      )}

      {r.refleksi.length > 0 && (
        <section aria-label="Refleksi" className="space-y-4">
          <h3 className="font-heading text-lg font-medium">Refleksi</h3>
          {r.refleksi.map(f => (
            <div key={f.kode} className="print:break-inside-avoid">
              <p className="text-sm font-semibold">{f.pertanyaan}</p>
              <ul className="mt-1 space-y-1.5">
                {f.jawaban.map((j, n) => (
                  <li key={n} className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
                    <span className="block text-xs font-semibold text-muted-foreground">{j.dari}</span>
                    <span className="whitespace-pre-line leading-snug">{j.teks}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {children}
    </article>
  )
}

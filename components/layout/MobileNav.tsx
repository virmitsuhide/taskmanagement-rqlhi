'use client'

import { useState, useRef, useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Menu, X, LayoutDashboard, CheckSquare, BookOpen,
  ImageIcon, Megaphone, FileText, User, LogOut, GraduationCap, Newspaper, LayoutGrid,
  Users, UserCog, BookMarked, BarChart3, LayoutTemplate, Info, Wallet, CalendarRange, CalendarDays,
  ClipboardCheck, KeyRound, ScrollText, Repeat, IdCard, UsersRound, PencilLine, Briefcase, Stamp, Scale, ListChecks, Kanban, CalendarHeart, BookHeart, Lock, UserRound,
  Crosshair, LibraryBig, Sparkles, Table2, BedDouble, DatabaseBackup, Palette, Award,
} from 'lucide-react'
import { domainBackupUntuk } from '@/lib/backup/domain'
import { cn } from '@/lib/utils'
import {
  DASHBOARD_LABELS, getAccessibleDashboards, DEFAULT_DASHBOARD,
  canViewTerms, canViewGukarRecap, canViewFinance, canViewFinanceNotes, canPostToHome, canViewHumasRequests, canCreateNews,
  canAccessProgramMenu, canEditAbout,
  canViewStudents, canViewHalaqoh, canViewAsrama, canViewTeachers, canViewUnitAnalytics, canViewAnalitikBthcq,
  canManageHomepage,
  canViewKpi, canCatatSetoranGuru, canManageAllAccounts, canManagePengurus, canManageEmployees, canViewUjian, canManageTeacherProfiles,
  canAccessKpiPublikasi, canManageRaporTemplate, canManageKalenderQuran, canManageRiyadhoh, canViewRiyadhohAnalitik, canManageTahsinRekomendasi, canViewTahsinRekomendasiAnalitik, canManageEkstra, canViewEkstraAnalitik, canManageKaldik, canViewKpiBanding, canViewTasks, canViewRoutineBoard, isAdmin, isPenilaiBph, canViewLaporanKurikulum, canViewPapanRapat, canViewTargetBulanan, canKelolaPanduanGuru, canViewChangelog } from '@/lib/auth/permissions'
import type { UserRole } from '@/types'
import { logoutAction } from '@/app/actions/auth'
import { Logo } from '@/components/brand/Logo'
import { TitikPembaruan } from '@/components/changelog/PembaruanBaru'

const DASHBOARD_ICONS: Record<string, React.ReactNode> = {
  manajemen: <LayoutDashboard className="h-4 w-4" />,
  kumik: <GraduationCap className="h-4 w-4" />,
  sdm: <User className="h-4 w-4" />,
  'koor-sd': <GraduationCap className="h-4 w-4" />,
  'koor-smp': <GraduationCap className="h-4 w-4" />,
  'koor-qulssd': <GraduationCap className="h-4 w-4" />,
  'koor-tpait': <GraduationCap className="h-4 w-4" />,
  'koor-sdjuara': <GraduationCap className="h-4 w-4" />,
  'koor-sma': <GraduationCap className="h-4 w-4" />,
  'koor-ekstra': <GraduationCap className="h-4 w-4" />,
  humas: <Megaphone className="h-4 w-4" />,
  'div-training': <BookOpen className="h-4 w-4" />,
  pribadi: <LayoutDashboard className="h-4 w-4" />,
}

interface Props {
  role: UserRole
  displayName: string
  username: string
  /**
   * Hitungan yang menunggu di alur rapor KPI: rapor yang menanti tanda tangan
   * koordinator, dan banding yang menanti putusan. Dihitung di AppShell —
   * komponen ini client, dan navigasi yang mengambil datanya sendiri akan
   * menembak database dari peramban tiap kali menunya digambar.
   */
  lencanaKpi?: { publikasi: number; banding: number }
  /** Waktu terbit pembaruan sistem terbaru untuk pengurus — titik merah menunya. */
  terbaruPembaruan?: string | null
  /** Nama periode PKG yang berjalan; null = menu disembunyikan. */
  menuPkg?: { label: string; href: string; menunggu?: number } | null
}

const navLinkClass = (active: boolean) => cn(
  'flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors',
  active
    ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
    : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
)

function DrawerLink({ href, icon, label, active, onNavigate, badge, tanda }: {
  href: string
  icon: ReactNode
  label: string
  active: boolean
  onNavigate: () => void
  /** Jumlah yang menunggu. 0/undefined = tanpa lencana sama sekali. */
  badge?: number
  /** Penanda selain angka, mis. titik merah Pembaruan Sistem. */
  tanda?: ReactNode
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={navLinkClass(active)}
      >
        {icon}
        {label}
        {badge ? (
          <span className="ml-auto min-w-[18px] rounded-full bg-accent-warm px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">
            {badge > 9 ? '9+' : badge}
          </span>
        ) : tanda ?? null}
      </Link>
    </li>
  )
}

export function MobileNav({ role, displayName, username, lencanaKpi, terbaruPembaruan = null, menuPkg = null }: Props) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const dashboards = getAccessibleDashboards(role)
  const defaultDashboard = DEFAULT_DASHBOARD[role]

  const drawerRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const menuBtnRef = useRef<HTMLButtonElement>(null)

  function isActive(href: string) {
    return pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
  }
  const close = () => setOpen(false)

  // Accessible-dialog behaviour: focus into the drawer on open, trap Tab,
  // close on Escape, and restore focus to the trigger on close.
  useEffect(() => {
    if (!open) return
    const trigger = menuBtnRef.current
    closeBtnRef.current?.focus()

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        return
      }
      if (e.key !== 'Tab') return
      const focusables = drawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])'
      )
      if (!focusables || focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      trigger?.focus()
    }
  }, [open])

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden print:hidden"
          onClick={close}
          aria-hidden
        />
      )}

      {/* Slide-in drawer */}
      <div
        ref={drawerRef}
        id="mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu navigasi"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'fixed top-0 left-0 z-50 flex h-full w-72 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200 md:hidden print:hidden',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-4">
          <div className="flex items-center gap-2">
            <Logo size={32} alt="" />
            <div>
              <p className="font-heading text-[17px] font-semibold leading-none text-sidebar-accent-foreground">RQ LHI</p>
              <p className="text-xs text-sidebar-foreground/60 mt-0.5">Sistem Manajemen</p>
            </div>
          </div>
          <button ref={closeBtnRef} onClick={close} aria-label="Tutup menu" className="rounded-md p-1 hover:bg-sidebar-accent transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {isPenilaiBph(role) ? (
            <div>
              <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Penilai PKG</p>
              <ul className="space-y-1">
                <DrawerLink href="/pkg/isi" icon={<Award className="h-4 w-4" />} label={menuPkg?.label ?? 'PKG · Tugas saya'} active={isActive('/pkg')} onNavigate={close} badge={menuPkg?.menunggu} />
                <DrawerLink href="/profil#ganti-password" icon={<Lock className="h-4 w-4" />} label="Ganti Password" active={isActive('/profil')} onNavigate={close} />
              </ul>
            </div>
          ) : isAdmin(role) ? (
            <div>
              <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Admin</p>
              <ul className="space-y-1">
                <DrawerLink href="/dashboard/admin" icon={<LayoutDashboard className="h-4 w-4" />} label="Beranda Admin" active={isActive('/dashboard/admin')} onNavigate={close} />
                <DrawerLink href="/pengurus" icon={<UsersRound className="h-4 w-4" />} label="Pengurus" active={isActive('/pengurus')} onNavigate={close} />
                <DrawerLink href="/akun" icon={<KeyRound className="h-4 w-4" />} label="Akun & Password" active={isActive('/akun')} onNavigate={close} />
                <DrawerLink href="/karyawan" icon={<Briefcase className="h-4 w-4" />} label="Karyawan" active={isActive('/karyawan')} onNavigate={close} />
                <DrawerLink href="/backup" icon={<DatabaseBackup className="h-4 w-4" />} label="Backup Data" active={isActive('/backup')} onNavigate={close} />
                <DrawerLink href="/profil#ganti-password" icon={<Lock className="h-4 w-4" />} label="Ganti Password" active={isActive('/profil')} onNavigate={close} />
              </ul>
            </div>
          ) : (<>
          <div>
            <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Dashboard</p>
            <ul className="space-y-1">
              {dashboards.map(slug => (
                <DrawerLink key={slug} href={`/dashboard/${slug}`} icon={DASHBOARD_ICONS[slug]} label={DASHBOARD_LABELS[slug]} active={isActive(`/dashboard/${slug}`)} onNavigate={close} />
              ))}
              {/* Urutannya disamakan dengan sidebar (analitik menurut abjad) — menu
                  yang sama berpindah tempat antara layar lebar dan HP membuat orang
                  harus mencari ulang tiap ganti perangkat. */}
              {canViewAnalitikBthcq(role) && (
                <DrawerLink
                  href="/dashboard/analitik"
                  icon={<BarChart3 className="h-4 w-4" />}
                  label="Analitik BTHCQ"
                  active={isActive('/dashboard/analitik') && !pathname.startsWith('/dashboard/analitik/gukar') && !pathname.startsWith('/dashboard/analitik/halaqoh')}
                  onNavigate={close}
                />
              )}              {canViewEkstraAnalitik(role) && (
                <DrawerLink href="/ekstra/analitik" icon={<BarChart3 className="h-4 w-4" />} label="Analitik Ekstra" active={isActive('/ekstra/analitik')} onNavigate={close} />
              )}              {canViewGukarRecap(role) && (
                <DrawerLink href="/dashboard/analitik/gukar" icon={<BarChart3 className="h-4 w-4" />} label="Analitik Gukar" active={isActive('/dashboard/analitik/gukar')} onNavigate={close} />
              )}
              {canViewUnitAnalytics(role) && (
                <DrawerLink href="/dashboard/analitik/halaqoh" icon={<BarChart3 className="h-4 w-4" />} label="Analitik Halaqoh" active={isActive('/dashboard/analitik/halaqoh')} onNavigate={close} />
              )}              {canViewKpi(role) && (
                <DrawerLink
                  href="/kpi/analisis"
                  icon={<BarChart3 className="h-4 w-4" />}
                  label="Analitik KPI Guru"
                  active={pathname.startsWith('/kpi/analisis')}
                  onNavigate={close}
                />
              )}              {canViewRiyadhohAnalitik(role) && (
                <DrawerLink href="/riyadhoh/analitik" icon={<BarChart3 className="h-4 w-4" />} label="Analitik Riyadhoh" active={isActive('/riyadhoh/analitik')} onNavigate={close} />
              )}              {canViewTahsinRekomendasiAnalitik(role) && (
                <DrawerLink href="/tahsin-rekomendasi/analitik" icon={<BarChart3 className="h-4 w-4" />} label="Analitik TR" active={isActive('/tahsin-rekomendasi/analitik')} onNavigate={close} />
              )}              {canViewLaporanKurikulum(role) && (
                <DrawerLink
                  href="/laporan-kurikulum"
                  icon={<FileText className="h-4 w-4" />}
                  label="Laporan Kurikulum"
                  active={isActive('/laporan-kurikulum')}
                  onNavigate={close}
                />
              )}              {canViewTargetBulanan(role) && (
                <DrawerLink
                  href="/target-bulanan"
                  icon={<Crosshair className="h-4 w-4" />}
                  label="Target Bulanan"
                  active={isActive('/target-bulanan')}
                  onNavigate={close}
                />
              )}              {canViewKpi(role) && (
                <DrawerLink
                  href="/kpi"
                  icon={<ClipboardCheck className="h-4 w-4" />}
                  label="Buat KPI"
                  active={isActive('/kpi') && !pathname.startsWith('/kpi/publikasi') && !pathname.startsWith('/kpi/banding') && !pathname.startsWith('/kpi/analisis') && !pathname.startsWith('/kpi/setoran-guru')}
                  onNavigate={close}
                />
              )}
              {menuPkg && (
                <DrawerLink href={menuPkg.href} icon={<Award className="h-4 w-4" />} label={menuPkg.label} active={isActive('/pkg')} onNavigate={close} badge={menuPkg.menunggu} />
              )}
              {canCatatSetoranGuru(role) && (
                <DrawerLink
                  href="/kpi/setoran-guru"
                  icon={<BookMarked className="h-4 w-4" />}
                  label="Setoran Guru"
                  active={isActive('/kpi/setoran-guru')}
                  onNavigate={close}
                />
              )}
              {canAccessKpiPublikasi(role) && (
                <DrawerLink
                  href="/kpi/publikasi"
                  icon={<Stamp className="h-4 w-4" />}
                  label="Publikasi Rapor"
                  active={isActive('/kpi/publikasi')}
                  onNavigate={close}
                  badge={lencanaKpi?.publikasi}
                />
              )}
              {canViewKpiBanding(role) && (
                <DrawerLink
                  href="/kpi/banding"
                  icon={<Scale className="h-4 w-4" />}
                  label="Banding KPI"
                  active={isActive('/kpi/banding')}
                  onNavigate={close}
                  badge={lencanaKpi?.banding}
                />
              )}
            </ul>
          </div>

          <div>
            <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Fitur</p>
            <ul className="space-y-1">
              {canAccessProgramMenu(role) && (
                <DrawerLink href="/humas/program" icon={<LayoutGrid className="h-4 w-4" />} label="Program RQ" active={isActive('/humas/program') || isActive('/program')} onNavigate={close} />
              )}
              {canEditAbout(role) && (
                <DrawerLink href="/humas/tentang" icon={<Info className="h-4 w-4" />} label="Tentang RQ" active={isActive('/humas/tentang')} onNavigate={close} />
              )}
              <DrawerLink href="/rapat" icon={<BookOpen className="h-4 w-4" />} label="Rapat & Notulen" active={isActive('/rapat') && !pathname.startsWith('/rapat/papan')} onNavigate={close} />
              {canViewPapanRapat(role) && (
                <DrawerLink href="/rapat/papan" icon={<Kanban className="h-4 w-4" />} label="Papan Rapat" active={pathname.startsWith('/rapat/papan')} onNavigate={close} />
              )}
              {canViewTasks(role) && (
                <>
                  <DrawerLink href="/tugas-rutin" icon={<Repeat className="h-4 w-4" />} label="Tugas Rutin" active={isActive('/tugas-rutin') && !pathname.startsWith('/tugas-rutin/papan')} onNavigate={close} />
                  {canViewRoutineBoard(role) && (
                    <DrawerLink href="/tugas-rutin/papan" icon={<ListChecks className="h-4 w-4" />} label="Papan Rutin" active={pathname.startsWith('/tugas-rutin/papan')} onNavigate={close} />
                  )}
                  <DrawerLink href="/tasks" icon={<CheckSquare className="h-4 w-4" />} label="Tugas" active={isActive('/tasks')} onNavigate={close} />
                  <DrawerLink href="/tasks/board" icon={<LayoutGrid className="h-4 w-4" />} label="Papan Tugas" active={isActive('/tasks/board')} onNavigate={close} />
                </>
              )}
              {canKelolaPanduanGuru(role) && (
                <DrawerLink href="/panduan-guru" icon={<LibraryBig className="h-4 w-4" />} label="Panduan Guru" active={isActive('/panduan-guru')} onNavigate={close} />
              )}
              {canViewChangelog(role) && (
                <DrawerLink href="/pembaruan" icon={<Sparkles className="h-4 w-4" />} label="Pembaruan Sistem" active={isActive('/pembaruan')} onNavigate={close}
                  tanda={<TitikPembaruan pembaca="pengurus" terbaru={terbaruPembaruan} />} />
              )}
              {canViewHumasRequests(role) && (
                <DrawerLink href="/humas-request" icon={<ImageIcon className="h-4 w-4" />} label="Request Humas" active={isActive('/humas-request')} onNavigate={close} />
              )}
              {canPostToHome(role) && (
                <DrawerLink href="/home-post" icon={<Megaphone className="h-4 w-4" />} label="Pengumuman" active={isActive('/home-post')} onNavigate={close} />
              )}
              {canCreateNews(role) && (
                <DrawerLink href="/humas/berita" icon={<Newspaper className="h-4 w-4" />} label="Berita" active={isActive('/humas/berita') || isActive('/news')} onNavigate={close} />
              )}
              {canManageHomepage(role) && (
                <DrawerLink href="/humas/beranda" icon={<LayoutTemplate className="h-4 w-4" />} label="Kelola Beranda" active={isActive('/humas/beranda')} onNavigate={close} />
              )}
              {canViewFinance(role) && (
                <DrawerLink href="/keuangan" icon={<Wallet className="h-4 w-4" />} label="Keuangan" active={isActive('/keuangan')} onNavigate={close} />
              )}
              {canViewFinanceNotes(role) && (
                <DrawerLink href="/notes" icon={<FileText className="h-4 w-4" />} label="Catatan Keuangan" active={isActive('/notes')} onNavigate={close} />
              )}
            </ul>
          </div>

          {(canViewStudents(role) || canViewHalaqoh(role) || canViewAsrama(role) || canViewTeachers(role) || canViewTerms(role) || canViewUjian(role) || canManageEkstra(role)) && (
            <div>
              <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Tahsin &amp; Tahfidz</p>
              <ul className="space-y-1">
                {canViewTerms(role) && (
                  <DrawerLink href="/tahun-ajaran" icon={<CalendarRange className="h-4 w-4" />} label="Tahun Ajaran" active={isActive('/tahun-ajaran')} onNavigate={close} />
                )}
                {canViewHalaqoh(role) && (
                  <DrawerLink href="/halaqoh" icon={<BookMarked className="h-4 w-4" />} label="Halaqoh" active={isActive('/halaqoh')} onNavigate={close} />
                )}
                {canViewHalaqoh(role) && (
                  <DrawerLink href="/setoran" icon={<Table2 className="h-4 w-4" />} label="Setoran Siswa" active={isActive('/setoran')} onNavigate={close} />
                )}
                {canViewAsrama(role) && (
                  <DrawerLink href="/asrama" icon={<BedDouble className="h-4 w-4" />} label="Halaqoh Asrama" active={isActive('/asrama')} onNavigate={close} />
                )}
                {canViewStudents(role) && (
                  <DrawerLink href="/siswa" icon={<Users className="h-4 w-4" />} label="Siswa" active={isActive('/siswa')} onNavigate={close} />
                )}
                {canViewTeachers(role) && (
                  <DrawerLink href="/ustadz" icon={<UserCog className="h-4 w-4" />} label="Ustadz / Guru" active={isActive('/ustadz')} onNavigate={close} />
                )}
                {canManageEmployees(role) && (
                <DrawerLink href="/karyawan" icon={<Briefcase className="h-4 w-4" />} label="Karyawan" active={isActive('/karyawan')} onNavigate={close} />
              )}
              {canManageTeacherProfiles(role) && (
                  <DrawerLink href="/ustadz/profil" icon={<IdCard className="h-4 w-4" />} label="Profil Guru" active={isActive('/ustadz/profil')} onNavigate={close} />
                )}
                {canViewUjian(role) && (
                  <DrawerLink href="/ujian/kelola" icon={<ScrollText className="h-4 w-4" />} label="Pengajuan Ujian" active={isActive('/ujian')} onNavigate={close} />
                )}
                {/* Bentuk rapor adalah keputusan unit, bukan seorang guru —
                    karena itu template-nya di sini, bukan di portal guru. */}
                {canManageRaporTemplate(role) && (
                  <DrawerLink href="/rapor-quran/template" icon={<LayoutTemplate className="h-4 w-4" />} label="Template Rapor" active={isActive('/rapor-quran')} onNavigate={close} />
                )}
                {canManageRiyadhoh(role) && (
                  <DrawerLink href="/riyadhoh" icon={<CalendarHeart className="h-4 w-4" />} label="Riyadhoh Sabtu" active={pathname === '/riyadhoh'} onNavigate={close} />
                )}
                {canManageTahsinRekomendasi(role) && (
                  <DrawerLink href="/tahsin-rekomendasi" icon={<BookHeart className="h-4 w-4" />} label="Tahsin Rekomendasi" active={pathname === '/tahsin-rekomendasi'} onNavigate={close} />
                )}
                {canManageEkstra(role) && (
                  <>
                    <DrawerLink href="/ekstra" icon={<CalendarHeart className="h-4 w-4" />} label="Ekstra & Booking"
                      active={pathname === '/ekstra' || pathname.startsWith('/ekstra/atur') || pathname.startsWith('/ekstra/laporan')} onNavigate={close} />
                    <DrawerLink href="/ekstra/halaqoh" icon={<UsersRound className="h-4 w-4" />} label="Halaqoh Ekstra" active={isActive('/ekstra/halaqoh')} onNavigate={close} />
                    <DrawerLink href="/ekstra/setoran" icon={<PencilLine className="h-4 w-4" />} label="Setoran Ekstra" active={isActive('/ekstra/setoran')} onNavigate={close} />
                    <DrawerLink href="/ekstra/siswa" icon={<UserRound className="h-4 w-4" />} label="Siswa Ekstra" active={isActive('/ekstra/siswa')} onNavigate={close} />
                    <DrawerLink href="/ekstra/guru" icon={<GraduationCap className="h-4 w-4" />} label="Guru Ekstra" active={isActive('/ekstra/guru')} onNavigate={close} />
                  </>
                )}
                {/* Menempel di bawah template rapor: keduanya menetapkan isi
                    rapor seluruh angkatan — yang satu bentuknya, yang satu
                    penyebut kehadirannya. */}
                {canManageKalenderQuran(role) && (
                  <DrawerLink href="/kalender-quran" icon={<CalendarRange className="h-4 w-4" />} label="Kalender Qur'an" active={isActive('/kalender-quran')} onNavigate={close} />
                )}
                {/* Kalender pendidikan — pindahan dari aplikasi kaldikrqlhi (0085).
                    Satu alamat: beranda publik dan Kalender Qur'an membaca agenda ini. */}
                {canManageKaldik(role) && (
                  <DrawerLink href="/kalender" icon={<CalendarDays className="h-4 w-4" />} label="Kalender Pendidikan" active={isActive('/kalender') && !pathname.startsWith('/kalender-quran')} onNavigate={close} />
                )}
              </ul>
            </div>
          )}
          </>)}
        </nav>

        <div className="border-t border-sidebar-border px-3 py-3 space-y-1">
          {!isAdmin(role) && domainBackupUntuk(role).length > 0 && (
            <DrawerLink href="/backup" icon={<DatabaseBackup className="h-4 w-4" />} label="Backup Data" active={isActive('/backup')} onNavigate={close} />
          )}
          {!isAdmin(role) && canManagePengurus(role) && (
            <DrawerLink href="/pengurus" icon={<UsersRound className="h-4 w-4" />} label="Pengurus" active={isActive('/pengurus')} onNavigate={close} />
          )}
          {!isAdmin(role) && canManageAllAccounts(role) && (
            <DrawerLink href="/akun" icon={<KeyRound className="h-4 w-4" />} label="Akun & Password" active={isActive('/akun')} onNavigate={close} />
          )}
          <DrawerLink href="/profil/tampilan" icon={<Palette className="h-4 w-4" />} label="Tampilan" active={isActive('/profil/tampilan')} onNavigate={close} />
          <Link
            href="/profil"
            onClick={close}
            aria-current={pathname === '/profil' ? 'page' : undefined}
            className={navLinkClass(pathname === '/profil')}
          >
            <User className="h-4 w-4" />
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium">{displayName}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">@{username}</p>
            </div>
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground transition-colors">
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </form>
        </div>
      </div>

      {/* Bottom tab bar */}
      <nav aria-label="Navigasi bawah" className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t bg-background px-2 md:hidden print:hidden">
        {isPenilaiBph(role) ? (
          <Link
            href="/pkg/isi"
            aria-current={isActive('/pkg') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/pkg') ? 'text-primary' : 'text-muted-foreground')}
          >
            <Award className="h-5 w-5" />
            PKG
          </Link>
        ) : (<>
        <Link
          href={`/dashboard/${defaultDashboard}`}
          aria-current={isActive(`/dashboard/${defaultDashboard}`) ? 'page' : undefined}
          className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive(`/dashboard/${defaultDashboard}`) ? 'text-primary' : 'text-muted-foreground')}
        >
          <LayoutDashboard className="h-5 w-5" />
          Dashboard
        </Link>
        {canViewTasks(role) ? (
          <Link
            href="/tasks"
            aria-current={isActive('/tasks') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/tasks') ? 'text-primary' : 'text-muted-foreground')}
          >
            <CheckSquare className="h-5 w-5" />
            Task
          </Link>
        ) : canViewUjian(role) ? (
          <Link
            href="/ujian/kelola"
            aria-current={isActive('/ujian') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/ujian') ? 'text-primary' : 'text-muted-foreground')}
          >
            <ScrollText className="h-5 w-5" />
            Ujian
          </Link>
        ) : isAdmin(role) ? (
          <Link
            href="/akun"
            aria-current={isActive('/akun') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/akun') ? 'text-primary' : 'text-muted-foreground')}
          >
            <KeyRound className="h-5 w-5" />
            Akun
          </Link>
        ) : null}
        {isAdmin(role) ? (
          <Link
            href="/pengurus"
            aria-current={isActive('/pengurus') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/pengurus') ? 'text-primary' : 'text-muted-foreground')}
          >
            <UsersRound className="h-5 w-5" />
            Pengurus
          </Link>
        ) : (
          <Link
            href="/rapat"
            aria-current={isActive('/rapat') ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs transition-colors', isActive('/rapat') ? 'text-primary' : 'text-muted-foreground')}
          >
            <BookOpen className="h-5 w-5" />
            Rapat
          </Link>
        )}
        </>)}
        <button
          ref={menuBtnRef}
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="mobile-drawer"
          aria-haspopup="dialog"
          className="relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-xs text-muted-foreground transition-colors"
        >
          <Menu className="h-5 w-5" />
          {/* Menu Pembaruan ada di dalam laci; titiknya diulang di sini supaya terlihat tanpa membuka laci. */}
          <TitikPembaruan pembaca="pengurus" terbaru={terbaruPembaruan} className="absolute right-3 top-0.5 ml-0 ring-background" />
          Menu
        </button>
      </nav>
    </>
  )
}

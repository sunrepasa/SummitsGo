import { useEffect } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUUpLeftIcon, EyeIcon } from '@phosphor-icons/react'
import DesktopNav from './DesktopNav'
import BottomNav from './BottomNav'
import PageFade from '../ui/PageFade'
import { useAuth } from '../../context/AuthContext'

// Halaman utama (tab di nav bawah). Halaman lain, seperti detail atau pengaturan, punya tombol kembali
// sendiri dan tampil penuh tanpa nav bawah.
const MAIN_PATHS = new Set(['/', '/checklist', '/search', '/logbook', '/profile'])

export default function UserLayout() {
  const { logout, role } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const isMainPage = MAIN_PATHS.has(location.pathname.replace(/(.)\/$/, '$1'))

  // penanda dari useSignOut: logout dijalankan setelah pindah halaman, lalu penanda dibersihkan
  // supaya tidak berulang saat refresh
  useEffect(() => {
    if (!location.state?.signOut) return
    logout()
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, logout, navigate])

  return (
    <div className="min-h-screen bg-stone">
      {role === 'admin' && (
        <div className="flex animate-fade-in items-center justify-between gap-3 bg-pine-deep px-5 py-2 text-[12px] text-[#C9DACE] md:px-8">
          <span className="flex min-w-0 items-center gap-1.5">
            <EyeIcon size={15} weight="duotone" className="shrink-0 text-leaf" />
            <span className="truncate">Kamu melihat situs sebagai admin</span>
          </span>
          <Link
            to="/admin"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-leaf px-3 py-1 font-semibold text-pine-deep hover:bg-[#93C47C]"
          >
            <ArrowUUpLeftIcon size={14} weight="bold" />
            Kembali ke Admin
          </Link>
        </div>
      )}
      <DesktopNav />
      <main className={`page-container md:pb-12 ${isMainPage ? 'pb-[74px]' : ''}`}>
        <PageFade fadeKey={location.pathname.startsWith('/settings') ? '/settings' : undefined}>
          <Outlet />
        </PageFade>
      </main>
      {isMainPage && <BottomNav />}
    </div>
  )
}

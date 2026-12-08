import { useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import AdminSidebar from './AdminSidebar'
import AdminBottomNav from './AdminBottomNav'
import ConfirmDialog from '../ui/ConfirmDialog'
import ChangePasswordModal from '../settings/ChangePasswordModal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { getPendingReviewCount } from '../../api/admin'
import PageFade from '../ui/PageFade'
import { useIsDesktop } from '../../hooks/useMediaQuery'

// halaman dengan nav bawah di mobile; halaman lain punya tombol kembali sendiri
const MAIN_PATHS = new Set(['/admin', '/admin/mountains', '/admin/reviews', '/admin/reviews/history', '/admin/account'])
const NAV_KEY = 'summitsgo:admin-nav-collapsed'
// halaman dengan tampilan split (daftar kiri, panel kanan) di desktop
const SPLIT = /^\/admin\/(templates|announcements|promotions|public)/

export default function AdminLayout() {
  const { user, role, isLoggedIn, logout } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(NAV_KEY) === '1')
  const [pending, setPending] = useState(0)
  const [dialog, setDialog] = useState(null) // 'signout' | 'password'
  const isAdmin = isLoggedIn && role === 'admin'
  const desktop = useIsDesktop()

  // lencana review menunggu: dibaca ulang setiap pindah halaman, dan bisa dipanggil halaman Moderasi
  const refreshPending = useCallback(() => {
    getPendingReviewCount()
      .then(setPending)
      .catch(() => {}) // lencana bukan hal penting; gagal jaringan cukup diabaikan
  }, [])
  useEffect(() => {
    if (isAdmin) refreshPending()
  }, [isAdmin, pathname, refreshPending])

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(NAV_KEY, c ? '0' : '1')
      return !c
    })

  const signOut = () => {
    setDialog(null)
    logout()
    navigate('/login', { replace: true })
  }

  if (!isLoggedIn) return <Navigate to="/login" replace state={{ from: pathname + search }} />
  if (role !== 'admin') return <Navigate to="/" replace />

  const isMain = MAIN_PATHS.has(pathname.replace(/(.)\/$/, '$1'))
  const context = { pending, refreshPending, openPassword: () => setDialog('password'), openSignOut: () => setDialog('signout') }

  return (
    <div className="flex min-h-screen bg-stone">
      <AdminSidebar
        user={user}
        pending={pending}
        collapsed={collapsed}
        onToggle={toggle}
        onPassword={context.openPassword}
        onSignOut={context.openSignOut}
      />
      <main className={`min-w-0 flex-1 lg:pb-10 ${isMain ? 'pb-[92px]' : 'pb-6'}`}>
        <PageFade fadeKey={desktop ? (SPLIT.exec(pathname)?.[0] ?? pathname) : pathname}>
          <Outlet context={context} />
        </PageFade>
      </main>
      {isMain && <AdminBottomNav pending={pending} />}

      {dialog === 'signout' && (
        <ConfirmDialog icon={LogOut} title="Keluar dari akun admin?" confirmLabel="Keluar" danger onConfirm={signOut} onCancel={() => setDialog(null)}>
          Kamu perlu login lagi untuk membuka panel admin.
        </ConfirmDialog>
      )}
      {dialog === 'password' && (
        <ChangePasswordModal
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            toast.success('Kata sandi berhasil diubah')
          }}
        />
      )}
    </div>
  )
}

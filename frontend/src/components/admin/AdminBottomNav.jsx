import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import { haptic } from '../../utils/haptic'
import { ChatsCircleIcon, MountainsIcon, SquaresFourIcon, UserCircleIcon } from '@phosphor-icons/react'
import { formatBadge } from './adminNav'

const items = [
  { to: '/admin', label: 'Dashboard', icon: SquaresFourIcon, end: true },
  { to: '/admin/mountains', label: 'Kelola Gunung', icon: MountainsIcon },
  { to: '/admin/reviews', label: 'Review', icon: ChatsCircleIcon, badge: true },
  { to: '/admin/account', label: 'Akun', icon: UserCircleIcon },
]

// nav bawah admin di mobile; halaman turunan Akun (Kelola User, Pengumuman, dll.) tampil tanpa nav ini
export default function AdminBottomNav({ pending }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex h-[74px] items-center justify-around border-t border-line bg-paper pb-2 lg:hidden">
      {items.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => haptic()}
          className={({ isActive }) =>
            `relative flex min-h-11 min-w-[68px] flex-col items-center gap-1 text-[11px] transition-colors ${
              isActive ? 'font-semibold text-pine' : 'font-medium text-mute'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative flex h-7 w-12 items-center justify-center">
                {/* indikator yang bergeser ke tab aktif */}
                {isActive && <motion.span layoutId="admin-tab-pill" className="absolute inset-0 rounded-full bg-[#E3EEDC]" />}
                <Icon size={22} weight={isActive ? 'fill' : 'regular'} className={`relative ${isActive ? 'animate-pop-in' : ''}`} />
              </span>
              {badge && pending > 0 && (
                <span className="absolute -top-1 left-[calc(50%+6px)] rounded-full border-2 border-paper bg-warn px-[5px] text-[9.5px] font-bold leading-[15px] text-white">
                  {formatBadge(pending)}
                </span>
              )}
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

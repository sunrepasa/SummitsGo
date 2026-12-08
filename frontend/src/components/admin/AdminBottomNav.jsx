import { NavLink } from 'react-router-dom'
import { LayoutDashboard, MessageSquare, Mountain, User } from 'lucide-react'
import { formatBadge } from './adminNav'

const items = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/mountains', label: 'Kelola Gunung', icon: Mountain },
  { to: '/admin/reviews', label: 'Review', icon: MessageSquare, badge: true },
  { to: '/admin/account', label: 'Akun', icon: User },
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
          className={({ isActive }) =>
            `relative flex min-w-[68px] flex-col items-center gap-1 text-[11px] ${
              isActive ? 'font-semibold text-pine' : 'font-medium text-mute'
            }`
          }
        >
          <Icon size={22} />
          {badge && pending > 0 && (
            <span className="absolute -top-1 left-[calc(50%+6px)] rounded-full border-2 border-paper bg-warn px-[5px] text-[9.5px] font-bold leading-[15px] text-white">
              {formatBadge(pending)}
            </span>
          )}
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

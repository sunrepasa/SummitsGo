import { ChatsCircleIcon, MountainsIcon, SquaresFourIcon, UserCircleIcon } from '@phosphor-icons/react'
import MountainTabBar from '../ui/MountainTabBar'

const ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: SquaresFourIcon, end: true },
  { to: '/admin/mountains', label: 'Kelola Gunung', icon: MountainsIcon },
  { to: '/admin/reviews', label: 'Review', icon: ChatsCircleIcon, badge: true },
  { to: '/admin/account', label: 'Akun', icon: UserCircleIcon },
]

// nav bawah admin di mobile; halaman turunan Akun (Kelola User, Pengumuman, dll.) tampil tanpa nav ini
export default function AdminBottomNav({ pending }) {
  const items = ITEMS.map(({ icon: Icon, badge, ...it }) => ({
    ...it,
    badge: badge ? pending : 0,
    icon: (on) => <Icon size={22} weight={on ? 'fill' : 'regular'} />,
  }))
  return <MountainTabBar items={items} label="Menu admin" className="lg:hidden" />
}

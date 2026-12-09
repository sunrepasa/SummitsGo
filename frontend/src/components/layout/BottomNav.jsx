import { BookOpen, House, ListChecks, Search, User } from 'lucide-react'
import MountainTabBar from '../ui/MountainTabBar'

const items = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/checklist', label: 'Checklist', icon: ListChecks },
  { to: '/search', label: 'Cari', icon: Search },
  { to: '/logbook', label: 'Logbook', icon: BookOpen },
  { to: '/profile', label: 'Profil', icon: User },
].map(({ icon: Icon, ...it }) => ({ ...it, icon: (on) => <Icon size={20} strokeWidth={on ? 2.4 : 2} /> }))

export default function BottomNav() {
  return <MountainTabBar items={items} label="Menu utama" className="md:hidden" />
}

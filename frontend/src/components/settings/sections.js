import { CircleHelp, Info, KeyRound, Lock, Mail, Sparkles, UserRound } from 'lucide-react'
import AboutPane from './AboutPane'
import AccountPane from './AccountPane'
import EmailPane from './EmailPane'
import HelpPane from './HelpPane'
import PlanPane from './PlanPane'
import PrivacyPane from './PrivacyPane'
import SecurityPane from './SecurityPane'

// grup dan urutan mengikuti sidebar desktop; id dipakai sebagai segmen URL /settings/:id
export const SECTION_GROUPS = [
  {
    label: 'Akun',
    items: [
      { id: 'account', label: 'Informasi Akun', title: 'Informasi Akun', icon: UserRound, Pane: AccountPane },
      { id: 'security', label: 'Keamanan', title: 'Keamanan', icon: KeyRound, Pane: SecurityPane },
      { id: 'plan', label: 'Paket Pro', title: 'Paket Pro', icon: Sparkles, Pane: PlanPane, userOnly: true },
      { id: 'email', label: 'Notifikasi Email', title: 'Notifikasi Email', icon: Mail, Pane: EmailPane, userOnly: true },
    ],
  },
  {
    label: 'Privasi',
    items: [
      { id: 'privacy', label: 'Profil & Logbook Publik', title: 'Privasi', icon: Lock, Pane: PrivacyPane, userOnly: true },
    ],
  },
  {
    label: 'Lainnya',
    items: [
      { id: 'help', label: 'Bantuan & Dukungan', title: 'Bantuan & Dukungan', icon: CircleHelp, Pane: HelpPane },
      { id: 'about', label: 'Tentang SummitsGo', title: 'Tentang SummitsGo', icon: Info, Pane: AboutPane },
    ],
  },
]

export const SECTIONS = Object.fromEntries(SECTION_GROUPS.flatMap((g) => g.items).map((s) => [s.id, s]))
export const DEFAULT_SECTION = 'account'

// Paket Pro dan Privasi tidak berlaku untuk akun Admin (backend juga menolaknya dengan 403)
export const isAdminRole = (role) => role === 'admin'
export const groupsFor = (role) =>
  SECTION_GROUPS.map((g) => ({ ...g, items: g.items.filter((s) => !(s.userOnly && isAdminRole(role))) })).filter(
    (g) => g.items.length > 0,
  )

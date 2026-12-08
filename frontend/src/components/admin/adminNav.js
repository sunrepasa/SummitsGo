import { LayoutDashboard, Megaphone, MessageSquare, Mountain, Users } from 'lucide-react'

// Menu admin desktop: satu ikon di rail per grup, isi grup tampil di panel (atau flyout saat diciutkan).
// badge: 'pending' = jumlah review menunggu dari AdminLayout.
export const ADMIN_NAV = [
  { key: 'dash', label: 'Dashboard', icon: LayoutDashboard, items: [{ to: '/admin', label: 'Ringkasan', end: true }] },
  {
    key: 'mountains',
    label: 'Data Gunung',
    icon: Mountain,
    items: [
      { to: '/admin/mountains', label: 'Semua Gunung', end: true },
      { to: '/admin/mountains/archived', label: 'Diarsipkan' },
    ],
  },
  {
    key: 'reviews',
    label: 'Moderasi',
    icon: MessageSquare,
    badge: 'pending',
    items: [
      { to: '/admin/reviews', label: 'Review Menunggu', end: true, badge: 'pending' },
      { to: '/admin/reviews/history', label: 'Riwayat Review' },
    ],
  },
  {
    key: 'users',
    label: 'Pengguna',
    icon: Users,
    items: [
      { to: '/admin/users', label: 'Kelola User' },
      { to: '/admin/public', label: 'Entri Publik' },
    ],
  },
  {
    key: 'content',
    label: 'Konten',
    icon: Megaphone,
    items: [
      { to: '/admin/promotions', label: 'Promosi Beranda' },
      { to: '/admin/announcements', label: 'Pengumuman' },
      { to: '/admin/templates', label: 'Template Checklist' },
    ],
  },
]

// grup yang aktif untuk alamat ini (dipakai untuk menandai ikon rail)
export function activeGroup(pathname) {
  const hit = (to, end) => (end ? pathname === to : pathname === to || pathname.startsWith(to + '/'))
  return ADMIN_NAV.find((g) => g.items.some((i) => hit(i.to, i.end)))?.key ?? null
}

export const formatBadge = (n) => (n > 99 ? '99+' : String(n))

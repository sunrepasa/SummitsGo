// Arah animasi pindah halaman (dipakai TransitionRouter). null = tanpa animasi.
//   forward: halaman baru masuk dari kanan (membuka halaman lebih dalam)
//   back:    halaman baru masuk dari kiri (kembali)
//   fade:    pindah antara situs pengunjung dan panel admin

export const DESKTOP_QUERY = '(min-width: 1024px)'

// halaman split view di desktop: daftar dan detail tampil berdampingan, jadi memilih item tidak dianggap pindah halaman
const ADMIN_SPLIT = /^\/admin\/(templates|announcements|promotions|public)/

// urutan tab di bottom nav: pindah tab bergeser sesuai posisi tab
const TABS = [
  ['/', '/checklist', '/search', '/logbook', '/profile'],
  ['/admin', '/admin/mountains', '/admin/reviews', '/admin/account'],
]

export function pageKey(pathname, desktop) {
  if (desktop) {
    const split = ADMIN_SPLIT.exec(pathname)
    if (split) return split[0]
    if (pathname.startsWith('/settings')) return '/settings'
  }
  return pathname
}

// Masuk dan Daftar satu halaman dengan dua tab: formnya sendiri yang memanjang/memendek (AuthPage)
const AUTH = new Set(['/login', '/register'])

const isAdmin = (pathname) => pathname === '/admin' || pathname.startsWith('/admin/')

export function transitionOf(from, to, action) {
  if (from.pathname === to.pathname) return null
  const desktop = window.matchMedia?.(DESKTOP_QUERY).matches ?? false
  if (pageKey(from.pathname, desktop) === pageKey(to.pathname, desktop)) return null
  if (AUTH.has(from.pathname) && AUTH.has(to.pathname)) return null
  if (isAdmin(from.pathname) !== isAdmin(to.pathname)) return 'fade'
  for (const tabs of TABS) {
    const a = tabs.indexOf(from.pathname)
    const b = tabs.indexOf(to.pathname)
    if (a >= 0 && b >= 0) return b > a ? 'forward' : 'back'
  }
  return action === 'POP' ? 'back' : 'forward'
}

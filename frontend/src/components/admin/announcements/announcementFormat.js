import { dayLabel } from '../../../utils/adminStats'

const TZ = 'Asia/Jakarta'
export const MESSAGE_MAX = 200

// pilihan tautan tujuan di formulir (rute di dalam aplikasi pengguna)
export const LINK_OPTIONS = [
  { id: 'none', label: 'Tanpa tautan', path: null },
  { id: 'search', label: 'Cari Gunung', path: '/search' },
  { id: 'mountain', label: 'Detail gunung', path: '/mountain/…' },
  { id: 'saved', label: 'Peta Tersimpan', path: '/saved-maps' },
  { id: 'checklist', label: 'Checklist', path: '/checklist' },
]

// tanggal WIB 'YYYY-MM-DD' untuk pengelompokan per hari
export const wibDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
// jam WIB "14.05"
export const wibTime = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: TZ })

export function dayHeading(day, now) {
  const today = wibDay(now)
  const yesterday = wibDay(now - 24 * 60 * 60 * 1000)
  if (day === today) return 'Hari ini'
  if (day === yesterday) return 'Kemarin'
  return dayLabel(day)
}

// label tautan untuk detail/pratinjau; mountains = [{ id, name }]
export function linkLabel(to, mountains = []) {
  if (!to) return 'Tanpa tautan'
  const fixed = LINK_OPTIONS.find((o) => o.path === to)
  if (fixed) return fixed.label
  const m = to.match(/^\/mountain\/([^/?#]+)$/)
  if (m) return `Detail ${mountains.find((x) => x.id === m[1])?.name ?? `gunung ${m[1]}`}`
  return to
}

export const readPercent = (a) => (a.total ? Math.round(((a.read ?? 0) / a.total) * 100) : 0)

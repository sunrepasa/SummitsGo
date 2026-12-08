const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

// 'YYYY-MM-DD' dibaca manual supaya tidak bergeser sehari karena zona waktu
const parts = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m: m - 1, d }
}
export const shortDay = (iso) => {
  const { d, m } = parts(iso)
  return `${d} ${MONTHS[m]}`
}
function shortRange(a, b) {
  if (a === b) return shortDay(a)
  const x = parts(a)
  const y = parts(b)
  return x.m === y.m ? `${x.d}–${y.d} ${MONTHS[y.m]}` : `${shortDay(a)} – ${shortDay(b)}`
}

// Grafik harian dari backend diringkas supaya tetap terbaca: 7 hari per hari, 30 hari per 6 hari,
// 90 hari per minggu (kelompok terakhir bisa kurang dari 7 hari).
export const BIN_SIZE = { 7: 1, 30: 6, 90: 7 }
export const BIN_LABEL = { 7: 'per hari', 30: 'per 6 hari', 90: 'per minggu' }

export function binChart(rows, days) {
  const size = BIN_SIZE[days] ?? 1
  const bins = []
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size)
    const first = chunk[0].date
    const last = chunk[chunk.length - 1].date
    const sum = (k) => chunk.reduce((a, r) => a + (r[k] ?? 0), 0)
    bins.push({
      short: shortDay(first),
      label: shortRange(first, last),
      users: sum('users'),
      logbooks: sum('logbooks'),
      checklists: sum('checklists'),
      reviews: sum('reviews'),
    })
  }
  return bins
}

// perbandingan dengan periode sebelumnya: { tone: 'up'|'down'|'flat', text }
export function compare({ current, previous }) {
  if (current === previous) return { tone: 'flat', text: current === 0 ? 'Sama, belum ada' : 'Sama dengan periode sebelumnya' }
  const up = current > previous
  if (previous === 0) return { tone: 'up', text: `Naik dari 0` }
  const pct = Math.round((Math.abs(current - previous) / previous) * 100)
  return { tone: up ? 'up' : 'down', text: `${up ? 'Naik' : 'Turun'} ${pct}%` }
}

export const formatRupiah = (n) => `Rp${Number(n ?? 0).toLocaleString('id-ID')}`
export const formatNumber = (n) => Number(n ?? 0).toLocaleString('id-ID')
export const formatRating = (r) => (r ? r.toFixed(1).replace('.', ',') : '–')

// tanggal lengkap pendek: '2026-11-08' atau ISO lengkap → "8 Nov 2026" (zona WIB untuk ISO lengkap)
export function dayLabel(iso) {
  if (!iso) return '–'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const { y, m, d } = parts(iso)
    return `${d} ${MONTHS[m]} ${y}`
  }
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
}

export const difficultyLabel = { beginner: 'Pemula', medium: 'Sedang', hard: 'Sulit' }
export const difficultyVariant = { beginner: 'default', medium: 'default', hard: 'warn' }

export const statusLabel = { open: 'Buka', quota_full: 'Kuota Penuh', closed: 'Tutup' }
export const statusVariant = { open: 'ok', quota_full: 'warn', closed: 'warn' }

export const formatElevation = (meters) => `${meters.toLocaleString('id-ID')} mdpl`

const DEFAULT_GRADIENT = ['#3E6B54', '#16281F']

// cover dari backend: URL foto https atau null (gunung belum punya foto → gradien hijau bawaan).
// Pasangan warna [dari, ke] tetap diterima untuk latar poster.
export function coverBackground(cover) {
  if (typeof cover === 'string' && cover) {
    // lapisan gelap tipis supaya teks putih di atas foto tetap terbaca
    return `linear-gradient(180deg, rgba(0,0,0,0.08), rgba(0,0,0,0.45)), center / cover no-repeat url("${cover}")`
  }
  const [from, to] = Array.isArray(cover) ? cover : DEFAULT_GRADIENT
  return `linear-gradient(160deg, ${from}, ${to})`
}
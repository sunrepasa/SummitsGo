// Tampilan slide carousel beranda, dipakai bersama oleh HeroCarousel (beranda) dan pratinjau Promosi Beranda (admin).

// Palet latar slide mode text: bg dari backend adalah indeks 0-4 ke daftar ini (Revisi SRS, collection promotions).
// Tiga warna pertama sama dengan slide awal sebelumnya; dua terakhir dari warna cover gunung.
export const SLIDE_PALETTE = [
  ['#24473A', '#142822'],
  ['#2E5A44', '#12271D'],
  ['#3B6350', '#16281F'],
  ['#4A5A3E', '#1A2314'],
  ['#5A7A8C', '#1F343E'],
]

const FOCUS = { left: 'left center', center: 'center', right: 'right center' }

// s.image = URL gambar latar (opsional), diberi lapisan warna palet supaya teks tetap terbaca
export function textBackground(s) {
  const [from, to] = SLIDE_PALETTE[s.bg] ?? SLIDE_PALETTE[0]
  const gradient = `linear-gradient(160deg, ${from} 0%, ${to} 78%)`
  if (!s.image) return gradient
  return `linear-gradient(160deg, ${from}E6 0%, ${to}B3 78%), ${FOCUS[s.focus] ?? 'center'} / cover no-repeat url("${s.image}")`
}

// Ukuran judul di HP mengikuti panjang judul (maks. 70 karakter): makin panjang, makin kecil hurufnya
export function mobileTitleSize(title) {
  const n = (title ?? '').trim().length
  if (n <= 30) return { key: 'lg', label: 'Besar (23 px)' }
  if (n <= 45) return { key: 'md', label: 'Sedang (20 px)' }
  return { key: 'sm', label: 'Kecil (18 px)' }
}

// Pesan error untuk pengguna dari error API yang sudah dirapikan api/client.js ({ message, code, status }).
// Pesan backend sudah berbahasa Indonesia dan spesifik (misalnya batas paket), jadi dipakai langsung
// untuk error 4xx. Error 5xx dan yang tidak dikenal memakai pesan cadangan dari pemanggil.
export function errorText(err, fallback = 'Gagal memproses. Coba lagi.') {
  if (err?.code === 'NETWORK_ERROR') return 'Server tidak bisa dihubungi. Periksa koneksi lalu coba lagi.'
  if (err?.code === 'RATE_LIMITED') return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'
  if (err?.code && err.status >= 400 && err.status < 500 && err.message) return err.message
  return fallback
}

// { text, planLimit } untuk ditampilkan lewat <ErrorNote>; planLimit = tampilkan ajakan ke paket Pro
export const describeError = (err, fallback) => ({ text: errorText(err, fallback), planLimit: err?.code === 'PLAN_LIMIT' })

// halaman Upgrade ke Pro (keuntungan + pilihan paket); status dan riwayat ada di /settings/plan
export const PLAN_PAGE = '/pro'

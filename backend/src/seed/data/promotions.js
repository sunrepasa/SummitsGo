// Slide awal beranda (dulu konfigurasi tetap di src/data/promotions.js). Teksnya sama seperti sebelumnya;
// warna latar sekarang berupa indeks palet bawaan (bg 0-2), palet warnanya ada di frontend.
export const seedPromotions = [
  { eyebrow: 'Rencanakan pendakianmu', title: 'Temukan info gunung yang lengkap & terpercaya', cta: 'Mulai Jelajah', to: '/search', bg: 0 },
  { eyebrow: 'Gunung Pulau Bali', title: 'Jelajahi Batur, Agung, Abang, Batukaru, dan Catur', cta: 'Lihat Daftar', to: '/search', bg: 1 },
  { eyebrow: 'Sebelum berangkat', title: 'Cek aturan adat dan jadwal penutupan jalur sebelum mendaki', cta: 'Cari Gunung', to: '/search', bg: 2 },
].map((slide, order) => ({ ...slide, mode: 'text', type: 'info', focus: 'center', external: false, published: true, order }))

// Tautan toko mitra untuk Rekomendasi Barang checklist (FR-017). Konfigurasi tetap, bukan collection.
//
// CONTOH: SummitsGo belum punya mitra afiliasi nyata, jadi semua tautan di bawah memakai domain
// example.com (domain khusus contoh) dan respons API menandainya dengan isExample: true.
// Saat sudah ada mitra, ganti store dan url di sini lalu ubah IS_EXAMPLE menjadi false.
//
// key sama dengan key rekomendasi di frontend (jacket, water, battery); name sama dengan nama barang
// yang ditambahkan ke checklist, supaya tautan juga bisa dicocokkan dengan nama barang.
export const IS_EXAMPLE = true

export const AFFILIATE_LABEL = 'Tautan mitra'

export const AFFILIATE_LINKS = [
  { key: 'jacket', name: 'Jaket tebal / thermal', store: 'Toko Contoh', url: 'https://example.com/mitra/jaket-thermal' },
  { key: 'water', name: 'Air minum ekstra', store: 'Toko Contoh', url: 'https://example.com/mitra/botol-air' },
  { key: 'battery', name: 'Power bank tambahan', store: 'Toko Contoh', url: 'https://example.com/mitra/power-bank' },
]

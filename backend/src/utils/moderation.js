// Penanda "Perlu dicek" (Revisi SRS 3.2 catatan 8): dihitung setiap kali dibaca, tidak disimpan,
// supaya aturan bisa diperbaiki kapan saja tanpa mengubah data lama.
// Hasilnya daftar alasan; daftar kosong = tidak ada yang mencurigakan.

// nomor HP/telepon Indonesia: 08xx, +628xx, 628xx, boleh dipisah spasi/titik/strip (minimal 9 digit)
const PHONE = /(?:\+?62|\b0)\s?8[\d\s.-]{7,}\d/
// tautan: http(s)://, www., wa.me, atau nama domain umum (contoh: tokoku.com, promo.id)
const LINK = /https?:\/\/|www\.|wa\.me|\b[a-z0-9-]+\.(?:com|id|co\.id|net|org|shop|store|xyz|link|me)\b/i
// kata yang lazim muncul di spam promosi
const PROMO = /\b(?:promo|diskon|murah|jual|dijual|order|pesan sekarang|open trip|hubungi|whatsapp|wa|dm|slot terbatas|endorse)\b/i

export function detectFlags(...texts) {
  const text = texts.filter(Boolean).join(' ')
  const flags = []
  if (PHONE.test(text)) flags.push('phone')
  if (LINK.test(text)) flags.push('link')
  if (PROMO.test(text)) flags.push('promo')
  return flags
}

// label alasan penolakan ulasan untuk teks notifikasi (id-nya di REJECT_REASONS, utils/schemas.js)
export const REJECT_REASON_LABELS = {
  spam: 'Spam/promosi',
  irrelevant: 'Tidak relevan',
  offensive: 'Bahasa tidak pantas',
  misleading: 'Informasi menyesatkan',
  other: 'Lainnya',
}

// label alasan peringatan/penonaktifan akun (id-nya di ACCOUNT_REASONS, utils/schemas.js)
export const ACCOUNT_REASON_LABELS = {
  spam: 'Spam/promosi',
  offensive: 'Bahasa tidak pantas',
  inappropriate: 'Konten tidak pantas',
  misleading: 'Informasi menyesatkan',
  other: 'Lainnya',
}

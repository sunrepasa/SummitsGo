// Label alasan peringatan/penonaktifan akun; kuncinya sama dengan ACCOUNT_REASON_LABELS di backend
export const ACCOUNT_REASON_LABELS = {
  spam: 'Spam/promosi',
  offensive: 'Bahasa tidak pantas',
  inappropriate: 'Konten tidak pantas',
  misleading: 'Informasi menyesatkan',
  other: 'Lainnya',
}

// "Akun ini dinonaktifkan Admin karena Spam/promosi. Catatan: ..."
export function disabledMessage({ reason, note } = {}) {
  const label = ACCOUNT_REASON_LABELS[reason]
  const base = label ? `Akun ini dinonaktifkan Admin karena ${label}.` : 'Akun ini dinonaktifkan oleh Admin SummitsGo.'
  return note ? `${base} Catatan: ${note}` : base
}

// pesan umum untuk error tanpa kode khusus di form
export function requestErrorMessage(err, fallback) {
  if (err.code === 'RATE_LIMITED') return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'
  if (err.code === 'NETWORK_ERROR') return 'Server tidak bisa dihubungi. Periksa koneksi lalu coba lagi.'
  return fallback
}

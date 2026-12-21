import { PLANS } from '../config/plans.js'

const DAY_MS = 24 * 60 * 60 * 1000

// Menghitung ulang proUntil seorang pengguna dari riwayat payments-nya, dengan aturan yang sama seperti
// extendPro: pembayaran lunas menambah masa dari proUntil bila masih aktif, atau dari saat bayar bila sudah
// habis; pencabutan Admin (status revoked) mengosongkan Pro. Dipakai skrip pembersih pembayaran uji untuk
// mengembalikan masa Pro setelah sebagian pembayaran dihapus.
// payments: daftar dokumen Payment milik satu pengguna (status lain diabaikan). Hasil: Date atau null.
export function replayProUntil(payments) {
  const events = payments
    .filter((p) => (p.status === 'paid' && p.paidAt && PLANS[p.plan]) || (p.status === 'revoked' && p.periodStart))
    .map((p) => ({ at: new Date(p.status === 'paid' ? p.paidAt : p.periodStart).getTime(), payment: p }))
    .sort((a, b) => a.at - b.at)

  let until = null
  for (const { at, payment } of events) {
    if (payment.status === 'revoked') {
      until = null
      continue
    }
    const start = until && until > at ? until : at
    until = start + PLANS[payment.plan].days * DAY_MS
  }
  return until === null ? null : new Date(until)
}

// proUntil di database dianggap cocok dengan hasil hitung ulang bila selisihnya kurang dari satu menit
// (paidAt dan perpanjangan Pro dicatat dalam perintah terpisah, jadi selisih beberapa milidetik wajar)
export function sameProUntil(a, b) {
  if (!a || !b) return !a && !b
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 60 * 1000
}

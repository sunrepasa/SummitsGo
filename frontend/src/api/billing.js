import client from './client'

// { isPro, proUntil, usage } milik pengguna yang sedang masuk
export async function getMyPlan() {
  const { data } = await client.get('/billing/me')
  return data
}

// { plans, limits, perks } — tabel paket jarang berubah, jadi cukup diambil sekali per sesi.
// Bila gagal, cache dibuang supaya percobaan berikutnya meminta ulang.
let plansPromise = null
export function getPlans() {
  plansPromise ??= client.get('/billing/plans').then(({ data }) => data).catch((err) => {
    plansPromise = null
    throw err
  })
  return plansPromise
}

// POST /billing/checkout → { paymentId, orderId, redirectUrl }. Harga ditentukan server dari id paket.
export async function startCheckout(plan) {
  const { data } = await client.post('/billing/checkout', { plan })
  return data
}

// GET /billing/payments — riwayat pembayaran sendiri, terbaru di atas
export async function getMyPayments() {
  const { data } = await client.get('/billing/payments')
  return data
}

// POST /billing/checkout dengan metode Core API (qris, bca_va, ...) → { paymentId, orderId, redirectUrl: null, payment }.
// Bila akun Midtrans belum punya akses Core API, backend memakai Snap: redirectUrl terisi, tanpa payment.
// Instruksi bayar ditampilkan di halaman bayar SummitsGo (/pay/:id), bukan halaman Midtrans.
export async function startPayment(plan, method) {
  const { data } = await client.post('/billing/checkout', { plan, method })
  return data
}

// GET /billing/payments/:id — detail + instruksi bayar selama masih menunggu; server ikut mencocokkan status ke Midtrans
// silent: tanpa progress bar (dipakai saat menanyakan status berkala)
export async function getMyPayment(id, { silent = false } = {}) {
  const { data } = await client.get(`/billing/payments/${id}`, { silent })
  return data
}

// POST /billing/payments/:id/cancel — batalkan tagihan yang belum dibayar (409 NOT_PENDING bila sudah tidak menunggu)
export async function cancelMyPayment(id) {
  const { data } = await client.post(`/billing/payments/${id}/cancel`)
  return data
}

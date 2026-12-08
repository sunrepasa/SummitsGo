import crypto from 'node:crypto'
import { env } from '../config/env.js'

// Klien kecil Midtrans Snap tanpa SDK: cukup dua hal, membuat transaksi dan memeriksa signature webhook.
// Dibungkus satu objek supaya tes bisa mengganti createTransaction dengan tiruan (tidak memanggil layanan luar).

const SNAP_URL = () =>
  env.midtrans.isProduction ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions'

export const midtrans = {
  // Membuat transaksi Snap → { token, redirectUrl }. Gagal (key kosong, jaringan, ditolak Midtrans) → throw Error.
  async createTransaction({ orderId, amount, item, customer }) {
    if (!env.midtrans.serverKey) throw new Error('MIDTRANS_SERVER_KEY belum diisi')
    const response = await fetch(SNAP_URL(), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${env.midtrans.serverKey}:`).toString('base64')}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: amount },
        item_details: [{ id: item.id, price: amount, quantity: 1, name: item.name }],
        customer_details: { first_name: customer.name, email: customer.email },
        // setelah bayar (berhasil, pending, atau batal) pengguna dikembalikan ke halaman Paket Pro.
        // Status di URL kembalian tidak dipercaya; status Pro tetap hanya diubah oleh webhook.
        callbacks: { finish: `${env.frontendUrl}/settings/plan` },
      }),
      signal: AbortSignal.timeout(15000),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.redirect_url) {
      throw new Error(`Midtrans ${response.status}: ${(data.error_messages ?? []).join(', ') || 'tanpa keterangan'}`)
    }
    return { token: data.token, redirectUrl: data.redirect_url }
  },
}

// Signature notifikasi Midtrans = SHA512(order_id + status_code + gross_amount + ServerKey)
export function signatureOf({ order_id, status_code, gross_amount }, serverKey = env.midtrans.serverKey) {
  return crypto.createHash('sha512').update(`${order_id}${status_code}${gross_amount}${serverKey}`).digest('hex')
}

export function isValidSignature(body) {
  if (!env.midtrans.serverKey || typeof body?.signature_key !== 'string') return false
  const expected = Buffer.from(signatureOf(body))
  const given = Buffer.from(body.signature_key)
  return expected.length === given.length && crypto.timingSafeEqual(expected, given)
}

// transaction_status Midtrans → status payments. null = diabaikan (misalnya refund, ditangani di luar sistem).
export function paymentStatusOf({ transaction_status, fraud_status }) {
  if (transaction_status === 'settlement') return 'paid'
  if (transaction_status === 'capture') return fraud_status === 'accept' ? 'paid' : fraud_status === 'deny' ? 'failed' : null
  if (transaction_status === 'pending') return 'pending'
  if (['deny', 'cancel', 'failure'].includes(transaction_status)) return 'failed'
  if (transaction_status === 'expire') return 'expired'
  return null
}

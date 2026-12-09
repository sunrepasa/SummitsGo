import crypto from 'node:crypto'
import { env } from '../config/env.js'

// Klien kecil Midtrans tanpa SDK: Snap (halaman bayar Midtrans), Core API (QRIS dan Virtual Account yang
// ditampilkan di halaman bayar SummitsGo sendiri), cek status, batal, dan pemeriksaan signature webhook.
// Dibungkus satu objek supaya tes bisa mengganti setiap fungsi dengan tiruan (tidak memanggil layanan luar).

const SNAP_URL = () =>
  env.midtrans.isProduction ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions'
const API_URL = () => (env.midtrans.isProduction ? 'https://api.midtrans.com/v2' : 'https://api.sandbox.midtrans.com/v2')

const headers = () => ({
  Accept: 'application/json',
  'Content-Type': 'application/json',
  Authorization: `Basic ${Buffer.from(`${env.midtrans.serverKey}:`).toString('base64')}`,
  // hanya alamat https yang diterima Midtrans sebagai tujuan notifikasi
  ...(/^https:\/\//.test(env.midtrans.notificationUrl) && { 'X-Override-Notification': env.midtrans.notificationUrl }),
})

async function callApi(path, body) {
  if (!env.midtrans.serverKey) throw new Error('MIDTRANS_SERVER_KEY belum diisi')
  const response = await fetch(`${API_URL()}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: headers(),
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await response.json().catch(() => ({}))
  return { ok: response.ok, httpStatus: response.status, data }
}

// metode bayar Core API yang didukung → isi permintaan charge
export const PAYMENT_METHODS = {
  qris: { payment_type: 'qris', qris: { acquirer: 'gopay' } },
  bca_va: { payment_type: 'bank_transfer', bank_transfer: { bank: 'bca' } },
  bni_va: { payment_type: 'bank_transfer', bank_transfer: { bank: 'bni' } },
  bri_va: { payment_type: 'bank_transfer', bank_transfer: { bank: 'bri' } },
  permata_va: { payment_type: 'bank_transfer', bank_transfer: { bank: 'permata' } },
  mandiri_bill: { payment_type: 'echannel', echannel: { bill_info1: 'Pembayaran', bill_info2: 'SummitsGo Pro' } },
}

// batas waktu bayar: QRIS pendek (kode QR dinamis), Virtual Account satu hari
export const EXPIRY_MINUTES = { qris: 30, default: 24 * 60 }

// "2026-12-09 10:00:00" (WIB, dari Midtrans) → Date
const fromMidtransTime = (text) => (text ? new Date(`${String(text).replace(' ', 'T')}+07:00`) : null)

// Respons charge → instruksi bayar yang disimpan di payments dan ditampilkan ulang kapan pun
export function instructionsOf(method, data) {
  if (method === 'qris') {
    const qrUrl = (data.actions ?? []).find((a) => a.name === 'generate-qr-code')?.url ?? null
    return { type: 'qris', qrString: data.qr_string ?? null, qrUrl }
  }
  if (method === 'mandiri_bill') return { type: 'bill', bank: 'mandiri', billerCode: data.biller_code ?? null, billKey: data.bill_key ?? null }
  const bank = method.replace('_va', '')
  const vaNumber = bank === 'permata' ? data.permata_va_number : data.va_numbers?.[0]?.va_number
  return { type: 'va', bank, vaNumber: vaNumber ?? null }
}

// Metode SummitsGo → kanal di halaman Snap (cadangan saat Core API ditolak), supaya pengguna langsung
// melihat metode yang tadi ia pilih.
export const SNAP_CHANNELS = {
  qris: ['other_qris', 'gopay', 'shopeepay'],
  bca_va: ['bca_va'],
  bni_va: ['bni_va'],
  bri_va: ['bri_va'],
  permata_va: ['permata_va'],
  mandiri_bill: ['echannel'],
}

// galat dari Midtrans membawa kode HTTP/status Midtrans (403 = akses Core API ditolak akun)
const midtransError = (status, message) => Object.assign(new Error(`Midtrans ${status}: ${message ?? 'tanpa keterangan'}`), { status: Number(status) })
export const isAccessDenied = (err) => err?.status === 401 || err?.status === 403

export const midtrans = {
  // Membuat transaksi Snap → { token, redirectUrl }. Gagal (key kosong, jaringan, ditolak Midtrans) → throw Error.
  // enabledPayments: batasi kanal yang tampil; expiryMinutes: batas bayar (kosong = bawaan Snap 24 jam)
  // finishPath: halaman frontend tujuan setelah pengguna selesai di Snap (bawaan halaman Paket Pro)
  async createTransaction({ orderId, amount, item, customer, enabledPayments, expiryMinutes, finishPath = '/settings/plan' }) {
    if (!env.midtrans.serverKey) throw new Error('MIDTRANS_SERVER_KEY belum diisi')
    const response = await fetch(SNAP_URL(), {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        ...(enabledPayments && { enabled_payments: enabledPayments }),
        ...(expiryMinutes && { expiry: { unit: 'minutes', duration: expiryMinutes } }),
        transaction_details: { order_id: orderId, gross_amount: amount },
        item_details: [{ id: item.id, price: amount, quantity: 1, name: item.name }],
        customer_details: { first_name: customer.name, email: customer.email },
        // setelah bayar (berhasil, pending, atau batal) pengguna dikembalikan ke frontend. Mengalahkan
        // Redirection URLs di dashboard. Status di URL kembalian tidak dipercaya; status Pro hanya dari webhook/cek status.
        callbacks: { finish: `${env.frontendUrl}${finishPath}` },
      }),
      signal: AbortSignal.timeout(15000),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.redirect_url) {
      throw midtransError(response.status, (data.error_messages ?? []).join(', ') || data.error)
    }
    return { token: data.token, redirectUrl: data.redirect_url }
  },

  // Core API: membuat tagihan QRIS/VA → { instructions, expiresAt }. Ditolak Midtrans → throw Error.
  async charge({ orderId, amount, item, customer, method }) {
    const minutes = EXPIRY_MINUTES[method] ?? EXPIRY_MINUTES.default
    const { ok, httpStatus, data } = await callApi('/charge', {
      ...PAYMENT_METHODS[method],
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: item.id, price: amount, quantity: 1, name: item.name }],
      customer_details: { first_name: customer.name, email: customer.email },
      custom_expiry: { expiry_duration: minutes, unit: 'minute' },
    })
    // Core API membalas HTTP 200 dengan status_code di badan; tagihan baru = 201
    if (!ok || String(data.status_code) !== '201') {
      throw midtransError(data.status_code ?? httpStatus, data.status_message ?? data.error)
    }
    return {
      instructions: instructionsOf(method, data),
      expiresAt: fromMidtransTime(data.expiry_time) ?? new Date(Date.now() + minutes * 60 * 1000),
    }
  },

  // Status transaksi → badan respons Midtrans (transaction_status, fraud_status, gross_amount, ...).
  // null bila Midtrans belum mengenal order ini (misalnya halaman Snap dibuka tapi metode belum dipilih).
  async getStatus(orderId) {
    const { ok, httpStatus, data } = await callApi(`/${encodeURIComponent(orderId)}/status`)
    if (String(data.status_code) === '404' || httpStatus === 404) return null
    if (!ok || !data.transaction_status) throw midtransError(data.status_code ?? httpStatus, data.status_message ?? data.error)
    return data
  },

  // Membatalkan tagihan yang belum dibayar. Gagal (misalnya sudah lunas) → throw Error.
  async cancel(orderId) {
    const { ok, httpStatus, data } = await callApi(`/${encodeURIComponent(orderId)}/cancel`, {})
    if (!ok || !['200', '404'].includes(String(data.status_code))) {
      throw midtransError(data.status_code ?? httpStatus, data.status_message ?? data.error)
    }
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

import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { LIMITS, PERKS, PLANS } from '../config/plans.js'
import Payment from '../models/Payment.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { EXPIRY_MINUTES, SNAP_CHANNELS, isAccessDenied, isValidSignature, midtrans } from '../utils/midtrans.js'
import { applyGatewayStatus, syncPayment } from '../utils/paymentSync.js'
import { isPro, usageOf } from '../utils/plan.js'

// I. Langganan & Sponsor

const iso = (date) => (date ? new Date(date).toISOString() : null)

// GET /billing/plans — tanpa login: daftar paket, harga, masa berlaku, dan tabel batas Free/Pro
export function listPlans(req, res) {
  res.json({
    plans: Object.entries(PLANS).map(([id, p]) => ({ id, label: p.label, price: p.price, days: p.days })),
    limits: LIMITS,
    perks: PERKS,
  })
}

// GET /billing/me — { isPro, proUntil, usage }
export async function myBilling(req, res) {
  const user = await User.findById(req.user.id).select('proUntil').lean()
  res.json({ isPro: isPro(user), proUntil: iso(user.proUntil), usage: await usageOf(user) })
}

// "SG-<waktu>-<acak>": unik, pendek (batas Midtrans 50 karakter), dan tidak memuat data pengguna
const newOrderId = () => `SG-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`.toUpperCase()

// POST /billing/checkout — buat pembayaran pending.
// Tanpa method: halaman bayar Midtrans Snap (redirectUrl). Dengan method (qris, bca_va, ...): tagihan Core API
// yang ditampilkan di halaman bayar SummitsGo sendiri (redirectUrl null, instruksi di payment).
export async function checkout(req, res) {
  // Paket Pro hanya untuk akun pengguna; pembelian dari akun Admin akan tercampur di laporan pendapatan
  if (req.user.role === 'admin') throw new AppError('Paket Pro hanya bisa dibeli akun pengguna', 'FORBIDDEN', 403)
  const { plan, method } = req.valid.body
  const { price, label } = PLANS[plan]
  const user = await User.findById(req.user.id).select('name email').lean()
  const payment = await Payment.create({
    user_id: user._id,
    plan,
    amount: price,
    source: 'gateway',
    orderId: newOrderId(),
    method: method ?? null,
  })
  const input = {
    orderId: payment.orderId,
    amount: price,
    item: { id: plan, name: `SummitsGo ${label}` },
    customer: { name: user.name, email: user.email },
  }

  let set
  try {
    if (method) {
      try {
        const { instructions, expiresAt } = await midtrans.charge({ ...input, method })
        set = { instructions, expiresAt }
      } catch (err) {
        // akun Midtrans belum diberi akses Core API: pakai halaman Snap dengan kanal yang sama supaya
        // pengguna tetap bisa membayar. Begitu Core API aktif, halaman bayar SummitsGo dipakai lagi.
        if (!isAccessDenied(err)) throw err
        if (!env.isTest) console.warn('[midtrans] Core API ditolak, memakai halaman Snap:', err.message)
        set = await snapFallback({ ...input, finishPath: `/pay/${payment._id}` }, method)
      }
    } else {
      const snap = await midtrans.createTransaction(input)
      set = { redirectUrl: snap.redirectUrl }
    }
  } catch (err) {
    if (!env.isTest) console.error('[midtrans] gagal membuat transaksi:', err.message)
    await Payment.updateOne({ _id: payment._id }, { $set: { status: 'failed' } })
    throw new AppError('Pembayaran belum bisa dibuat. Coba lagi beberapa saat lagi.', 'PAYMENT_FAILED', 502)
  }
  await Payment.updateOne({ _id: payment._id }, { $set: set })
  const saved = await Payment.findById(payment._id).lean()
  res.status(201).json({
    paymentId: String(payment._id),
    orderId: payment.orderId,
    redirectUrl: saved.redirectUrl,
    ...(method && !saved.redirectUrl && { payment: toPaymentDetail(saved) }),
  })
}

const snapFallback = async (input, method) => {
  const minutes = EXPIRY_MINUTES[method] ?? EXPIRY_MINUTES.default
  let snap
  try {
    snap = await midtrans.createTransaction({ ...input, enabledPayments: SNAP_CHANNELS[method], expiryMinutes: minutes })
  } catch {
    // kanal itu belum diaktifkan di akun Midtrans: tampilkan semua kanal yang aktif
    snap = await midtrans.createTransaction({ ...input, expiryMinutes: minutes })
  }
  return { redirectUrl: snap.redirectUrl, expiresAt: new Date(Date.now() + minutes * 60 * 1000) }
}

// POST /billing/webhook — notifikasi status dari Midtrans (tanpa login; keasliannya dari signature).
// Dibalas 200 untuk notifikasi yang sudah diproses atau tidak dikenal, supaya Midtrans tidak mengirim ulang.
export async function webhook(req, res) {
  const body = req.body ?? {}
  if (!isValidSignature(body)) throw new AppError('Signature tidak valid', 'INVALID_SIGNATURE', 400)

  const payment = await Payment.findOne({ orderId: String(body.order_id), source: 'gateway' })
  if (!payment) return res.json({ received: true })
  if (Number(body.gross_amount) !== payment.amount) throw new AppError('Jumlah pembayaran tidak cocok', 'VALIDATION_ERROR', 400)

  await applyGatewayStatus(payment, body)
  res.json({ received: true })
}

export const toPayment = (p) => ({
  id: String(p._id),
  plan: p.plan,
  label: PLANS[p.plan]?.label ?? p.plan,
  amount: p.amount,
  source: p.source,
  orderId: p.orderId,
  status: p.status,
  paidAt: iso(p.paidAt),
  periodStart: iso(p.periodStart),
  periodEnd: iso(p.periodEnd),
  createdAt: iso(p.createdAt),
  method: p.method ?? null,
  expiresAt: iso(p.expiresAt),
})

// Detail untuk halaman bayar: instruksi (kode QR, nomor VA, atau tautan Snap) hanya selama masih menunggu
export const toPaymentDetail = (p) => ({
  ...toPayment(p),
  reason: p.reason ?? null,
  // true = Midtrans mode sandbox: tagihan hanya bisa dibayar lewat simulator Midtrans, bukan aplikasi bank
  sandbox: !env.midtrans.isProduction,
  // instruksi Core API, atau tautan halaman Snap (checkout tanpa metode, atau cadangan saat Core API ditolak)
  instructions: p.status !== 'pending' ? null : (p.instructions ?? (p.redirectUrl ? { type: 'snap', redirectUrl: p.redirectUrl } : null)),
})

// GET /billing/payments — riwayat pembayaran milik sendiri, terbaru di atas
export async function myPayments(req, res) {
  const payments = await Payment.find({ user_id: req.user.id }).sort({ createdAt: -1, _id: -1 }).lean()
  res.json(payments.map(toPayment))
}

const paymentNotFound = () => new AppError('Pembayaran tidak ditemukan', 'NOT_FOUND', 404)

async function findOwnPayment(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw paymentNotFound()
  const payment = await Payment.findOne({ _id: req.params.id, user_id: req.user.id, source: 'gateway' }).lean()
  if (!payment) throw paymentNotFound()
  return payment
}

// GET /billing/payments/:id — detail pembayaran sendiri untuk halaman bayar. Selagi pending, statusnya
// dicocokkan ke Midtrans (paling sering sekali per 8 detik), jadi halaman yang menanyakan berkala tetap
// tahu saat pembayaran lunas walaupun webhook terlambat atau tidak sampai.
export async function getMyPayment(req, res) {
  const payment = await syncPayment(await findOwnPayment(req), { minGapMs: 8000 })
  res.json(toPaymentDetail(payment))
}

// POST /billing/payments/:id/cancel — batalkan tagihan yang belum dibayar (misalnya ingin ganti metode).
// Bila ternyata sudah dibayar, status lunasnya yang dipakai dan pembatalan ditolak 409.
export async function cancelMyPayment(req, res) {
  let payment = await findOwnPayment(req)
  if (payment.status !== 'pending') throw new AppError('Pembayaran ini sudah tidak menunggu', 'NOT_PENDING', 409)

  try {
    await midtrans.cancel(payment.orderId)
  } catch (err) {
    payment = await syncPayment(payment)
    if (payment.status !== 'pending') throw new AppError('Pembayaran ini sudah tidak menunggu', 'NOT_PENDING', 409)
    if (!env.isTest) console.error('[midtrans] gagal membatalkan:', err.message)
    throw new AppError('Pembayaran belum bisa dibatalkan. Coba lagi beberapa saat lagi.', 'PAYMENT_FAILED', 502)
  }
  await Payment.updateOne({ _id: payment._id, status: 'pending' }, { $set: { status: 'failed', reason: 'Dibatalkan pengguna' } })
  res.json(toPaymentDetail(await Payment.findById(payment._id).lean()))
}

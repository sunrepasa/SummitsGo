import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { LIMITS, PERKS, PLANS } from '../config/plans.js'
import Payment from '../models/Payment.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { isValidSignature, midtrans, paymentStatusOf } from '../utils/midtrans.js'
import { notifyProActivated } from '../utils/notify.js'
import { extendPro, isPro, usageOf } from '../utils/plan.js'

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

// POST /billing/checkout — buat pembayaran pending lalu minta halaman bayar ke Midtrans Snap
export async function checkout(req, res) {
  const { plan } = req.valid.body
  const { price, label } = PLANS[plan]
  const user = await User.findById(req.user.id).select('name email').lean()
  const payment = await Payment.create({ user_id: user._id, plan, amount: price, source: 'gateway', orderId: newOrderId() })

  let snap
  try {
    snap = await midtrans.createTransaction({
      orderId: payment.orderId,
      amount: price,
      item: { id: plan, name: `SummitsGo ${label}` },
      customer: { name: user.name, email: user.email },
    })
  } catch (err) {
    if (!env.isTest) console.error('[midtrans] gagal membuat transaksi:', err.message)
    await Payment.updateOne({ _id: payment._id }, { $set: { status: 'failed' } })
    throw new AppError('Pembayaran belum bisa dibuat. Coba lagi beberapa saat lagi.', 'PAYMENT_FAILED', 502)
  }
  res.status(201).json({ paymentId: String(payment._id), orderId: payment.orderId, redirectUrl: snap.redirectUrl })
}

// POST /billing/webhook — notifikasi status dari Midtrans (tanpa login; keasliannya dari signature).
// Dibalas 200 untuk notifikasi yang sudah diproses atau tidak dikenal, supaya Midtrans tidak mengirim ulang.
export async function webhook(req, res) {
  const body = req.body ?? {}
  if (!isValidSignature(body)) throw new AppError('Signature tidak valid', 'INVALID_SIGNATURE', 400)

  const payment = await Payment.findOne({ orderId: String(body.order_id), source: 'gateway' })
  if (!payment) return res.json({ received: true })
  if (Number(body.gross_amount) !== payment.amount) throw new AppError('Jumlah pembayaran tidak cocok', 'VALIDATION_ERROR', 400)

  const status = paymentStatusOf(body)
  if (status === 'paid') {
    // ditandai lunas dengan syarat "belum lunas" di perintah yang sama: webhook paid yang datang dua kali
    // (atau bersamaan) hanya memperpanjang Pro sekali
    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $in: ['pending', 'failed', 'expired'] } },
      { $set: { status: 'paid', paidAt: new Date() } },
      { returnDocument: 'after' },
    )
    if (claimed) {
      const period = await extendPro(payment.user_id, PLANS[payment.plan].days)
      await Payment.updateOne({ _id: payment._id }, { $set: period })
      await notifyProActivated(payment.user_id, period.periodEnd)
    }
  } else if (status && status !== 'pending') {
    // gagal/kedaluwarsa hanya mengubah pembayaran yang masih menunggu; yang sudah lunas tidak diturunkan
    await Payment.updateOne({ _id: payment._id, status: 'pending' }, { $set: { status } })
  }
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
})

// GET /billing/payments — riwayat pembayaran milik sendiri, terbaru di atas
export async function myPayments(req, res) {
  const payments = await Payment.find({ user_id: req.user.id }).sort({ createdAt: -1, _id: -1 }).lean()
  res.json(payments.map(toPayment))
}

import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { PLANS } from '../config/plans.js'
import Payment from '../models/Payment.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { notifyProActivated } from '../utils/notify.js'
import { escapeRegex } from '../utils/pagination.js'
import { syncPayment } from '../utils/paymentSync.js'
import { extendPro, isPro } from '../utils/plan.js'
import { toPayment } from './billing.controller.js'
import { period, revenueBetween } from './adminStats.controller.js'

// H9. Pembayaran (Revisi SRS, Fase 9). Pemberian dan pencabutan Pro oleh Admin dicatat di collection
// payments dengan source "admin" dan amount 0, jadi tidak ikut dihitung sebagai pendapatan.

const iso = (date) => (date ? new Date(date).toISOString() : null)
const userNotFound = () => new AppError('Pengguna tidak ditemukan', 'NOT_FOUND', 404)

// "ADM-<waktu>-<acak>": orderId wajib unik, walau catatan Admin tidak pernah dikirim ke Midtrans
const newAdminOrderId = () => `ADM-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`.toUpperCase()

const toAdminPayment = (p) => ({
  ...toPayment(p),
  reason: p.reason ?? null,
  checkedAt: iso(p.checkedAt),
  user: p.user_id ? { id: String(p.user_id._id), name: p.user_id.name, username: p.user_id.username, email: p.user_id.email } : null,
})

// ---- GET /admin/payments?status&q&days&page&limit ----

// Daftar dibatasi periode menurut tanggal dibuat; total pendapatan periode dihitung dari pembayaran
// gateway yang lunas di periode itu (menurut paidAt), tidak terpengaruh filter status atau kata kunci.
export async function listAdminPayments(req, res) {
  const { status, q, days, page, limit } = req.valid.query
  const range = period(days)

  const match = { createdAt: { $gte: range.from } }
  if (status !== 'all') match.status = status
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    const users = await User.find({ $or: [{ name: pattern }, { username: pattern }, { email: pattern }] }).select('_id').lean()
    match.$or = [{ orderId: pattern }, { user_id: { $in: users.map((u) => u._id) } }]
  }

  const [total, payments, revenue] = await Promise.all([
    Payment.countDocuments(match),
    Payment.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user_id', 'name username email')
      .lean(),
    revenueBetween(range.from, range.to),
  ])

  res.json({
    items: payments.map(toAdminPayment),
    total,
    revenue: { days, from: range.firstDay, to: range.today, amount: revenue.amount, count: revenue.count },
  })
}

// ---- POST /admin/users/:id/pro ----

async function findManagedUser(id) {
  if (!mongoose.isValidObjectId(id)) throw userNotFound()
  const user = await User.findOne({ _id: id, role: 'user' }).select('_id').lean()
  if (!user) throw userNotFound()
  return user
}

const proState = async (userId) => {
  const user = await User.findById(userId).select('proUntil').lean()
  return { isPro: isPro(user), proUntil: iso(user.proUntil) }
}

// Beri Pro: masa ditambah seperti pembelian (dari proUntil bila masih aktif) dan pengguna diberi tahu.
async function grantPro(userId, plan, reason) {
  const now = new Date()
  const period = await extendPro(userId, PLANS[plan].days, now)
  const payment = await Payment.create({
    user_id: userId,
    plan,
    amount: 0,
    source: 'admin',
    orderId: newAdminOrderId(),
    status: 'paid',
    reason,
    paidAt: now,
    ...period,
  })
  await notifyProActivated(userId, period.periodEnd)
  return payment
}

// Cabut Pro: proUntil dikosongkan dengan syarat "masih Pro" di perintah yang sama, supaya dua pencabutan
// bersamaan tidak membuat dua catatan. Periode di catatannya = sisa masa Pro yang dibatalkan
// (dipakai Admin bila perlu refund manual). Tidak ada notifikasi karena belum ada tipe untuk itu di SRS.
async function revokePro(userId, reason) {
  const now = new Date()
  const before = await User.findOneAndUpdate(
    { _id: userId, proUntil: { $gt: now } },
    { $set: { proUntil: null, proReminderAt: null } },
  )
    .select('proUntil')
    .lean()
  if (!before) throw new AppError('Pengguna ini sedang tidak Pro', 'NOT_PRO', 409)
  return Payment.create({
    user_id: userId,
    plan: null,
    amount: 0,
    source: 'admin',
    orderId: newAdminOrderId(),
    status: 'revoked',
    reason,
    periodStart: now,
    periodEnd: before.proUntil,
  })
}

export async function setUserPro(req, res) {
  const user = await findManagedUser(req.params.id)
  const { plan, revoke, reason } = req.valid.body

  const payment = revoke ? await revokePro(user._id, reason) : await grantPro(user._id, plan, reason)
  res.status(revoke ? 200 : 201).json({ ...(await proState(user._id)), payment: toPayment(payment.toObject()) })
}

// ---- POST /admin/payments/:id/sync ----

// Pembayaran "nyangkut" (pengguna sudah bayar tapi status masih menunggu, biasanya karena webhook gagal
// sampai): statusnya ditanyakan langsung ke Midtrans lalu diterapkan seperti webhook. Lunas → Pro aktif.
// Hanya pembayaran gateway yang masih pending yang dicek; selain itu dikembalikan apa adanya.
export async function syncAdminPayment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Pembayaran tidak ditemukan', 'NOT_FOUND', 404)
  const payment = await Payment.findById(req.params.id).lean()
  if (!payment) throw new AppError('Pembayaran tidak ditemukan', 'NOT_FOUND', 404)

  const before = payment.status
  try {
    await syncPayment(payment, { strict: true })
  } catch {
    throw new AppError('Midtrans tidak bisa dihubungi. Coba lagi beberapa saat lagi.', 'PAYMENT_FAILED', 502)
  }
  const fresh = await Payment.findById(payment._id).populate('user_id', 'name username email').lean()
  res.json({ ...toAdminPayment(fresh), previousStatus: before, changed: fresh.status !== before })
}

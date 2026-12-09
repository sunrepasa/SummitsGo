import { env } from '../config/env.js'
import { PLANS } from '../config/plans.js'
import Payment from '../models/Payment.js'
import { midtrans, paymentStatusOf } from './midtrans.js'
import { notifyProActivated } from './notify.js'
import { extendPro } from './plan.js'

// Menerapkan status transaksi Midtrans ke satu pembayaran gateway. Dipakai webhook, halaman bayar
// (cek berkala), dan tombol "Cek status" Admin, supaya ketiganya berperilaku sama.
// gateway = { transaction_status, fraud_status, ... } dari webhook atau GET status Midtrans.
export async function applyGatewayStatus(payment, gateway) {
  const status = paymentStatusOf(gateway)
  if (status === 'paid') {
    // ditandai lunas dengan syarat "belum lunas" di perintah yang sama: notifikasi paid yang datang dua kali
    // (atau bersamaan dengan cek status) hanya memperpanjang Pro sekali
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
  return status
}

// Snap tidak memberi tahu batas waktu sebelum metode dipilih; transaksinya berlaku 24 jam
const SNAP_LIFETIME = 24 * 60 * 60 * 1000
const deadlineOf = (p) => p.expiresAt ?? new Date(new Date(p.createdAt).getTime() + SNAP_LIFETIME)

// Mencocokkan pembayaran pending ke Midtrans. Untuk lokal (webhook tidak bisa menjangkau localhost) dan
// pembayaran "nyangkut" karena webhook gagal terkirim. minGapMs membatasi cek berulang (halaman bayar
// menanyakan status setiap beberapa detik). Mengembalikan dokumen terbaru.
// strict = true: kegagalan menghubungi Midtrans dilempar (dipakai Admin); false: diabaikan.
export async function syncPayment(payment, { minGapMs = 0, strict = false } = {}) {
  if (payment.source !== 'gateway' || payment.status !== 'pending') return payment
  if (minGapMs && payment.checkedAt && Date.now() - new Date(payment.checkedAt).getTime() < minGapMs) return payment

  await Payment.updateOne({ _id: payment._id }, { $set: { checkedAt: new Date() } })
  let gateway
  try {
    gateway = await midtrans.getStatus(payment.orderId)
  } catch (err) {
    if (strict) throw err
    if (!env.isTest) console.error('[midtrans] gagal cek status:', err.message)
    return Payment.findById(payment._id).lean()
  }

  if (gateway) {
    if (Number(gateway.gross_amount) === payment.amount) await applyGatewayStatus(payment, gateway)
  } else if (deadlineOf(payment) < new Date()) {
    // Midtrans tidak mengenal order ini dan batas waktunya lewat: pengguna tidak pernah memilih metode bayar
    await Payment.updateOne({ _id: payment._id, status: 'pending' }, { $set: { status: 'expired' } })
  }
  return Payment.findById(payment._id).lean()
}

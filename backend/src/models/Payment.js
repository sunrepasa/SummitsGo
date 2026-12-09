import mongoose from 'mongoose'
import { PLANS } from '../config/plans.js'

const { Schema } = mongoose

// Pembayaran pass Pro (Revisi SRS, Collection 12). source "gateway" dibuat lewat checkout Midtrans;
// source "admin" dibuat saat Admin memberi atau mencabut Pro (Fase 9c).
const paymentSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    // null hanya untuk catatan pencabutan Pro oleh Admin (status revoked)
    plan: {
      type: String,
      enum: [...Object.keys(PLANS), null],
      default: null,
      required: [function () { return this.status !== 'revoked' }, 'Paket wajib diisi'],
    },
    // rupiah, selalu dihitung server dari plan
    amount: { type: Number, required: true, min: 0 },
    source: { type: String, enum: ['gateway', 'admin'], default: 'gateway' },
    // dikirim ke payment gateway; dipakai mencocokkan webhook
    orderId: { type: String, required: true },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'expired', 'revoked'], default: 'pending' },
    reason: { type: String, default: null },
    paidAt: { type: Date, default: null },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    // metode Core API (qris, bca_va, ...); null = halaman Snap Midtrans atau catatan Admin
    method: { type: String, default: null },
    // instruksi bayar dari Midtrans (kode QR, nomor VA) supaya halaman bayar bisa dibuka ulang
    instructions: { type: Schema.Types.Mixed, default: null },
    // halaman Snap; bisa dibuka ulang selama transaksi belum kedaluwarsa
    redirectUrl: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    // terakhir kali status dicocokkan ke Midtrans (membatasi pengecekan berulang)
    checkedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'payments' },
)

paymentSchema.index({ orderId: 1 }, { unique: true })
paymentSchema.index({ user_id: 1, createdAt: -1 })

export default mongoose.model('Payment', paymentSchema)

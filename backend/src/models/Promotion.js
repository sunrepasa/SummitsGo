import mongoose from 'mongoose'

const { Schema } = mongoose

// Slide promosi di bagian atas beranda (Revisi SRS, Collection 10).
// Mode text: teks + warna latar bawaan (bg = indeks 0-4, palet warnanya ada di frontend), gambar latar opsional.
// Mode image: gambar buatan sendiri untuk desktop dan mobile, dengan teks alternatif.
const promotionSchema = new Schema(
  {
    mode: { type: String, enum: ['text', 'image'], required: true },
    type: { type: String, enum: ['info', 'trail', 'sponsor'], default: 'info' },
    eyebrow: { type: String, trim: true, maxlength: 40, default: null },
    title: { type: String, trim: true, maxlength: 70, default: null },
    cta: { type: String, trim: true, maxlength: 20, default: null },
    bg: { type: Number, min: 0, max: 4, default: null },
    image: { type: String, default: null },
    focus: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
    imageDesktop: { type: String, default: null },
    imageMobile: { type: String, default: null },
    alt: { type: String, trim: true, maxlength: 100, default: null },
    // rute internal ("/search"), atau https:// khusus slide sponsor
    to: { type: String, required: true, trim: true },
    external: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: false },
    // tanggal tanpa jam (00:00 UTC), sama seperti tanggal logbook; null = tanpa batas
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
    // jumlah klik pengunjung (Fase 9d); dipakai sebagai bukti untuk sponsor
    clicks: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, collection: 'promotions' },
)

promotionSchema.index({ published: 1, order: 1 })

export default mongoose.model('Promotion', promotionSchema)

import mongoose from 'mongoose'

const { Schema } = mongoose

// Pengumuman Admin ke lonceng notifikasi pengguna (Revisi SRS, Collection 11). Satu pengumuman
// menjadi satu notifikasi "announcement" per penerima; notifications.announcement_id menunjuk ke sini.
const announcementSchema = new Schema(
  {
    message: { type: String, required: true, trim: true, maxlength: 200 },
    // rute internal yang dibuka saat notifikasi diketuk; null = tidak membuka halaman lain
    to: { type: String, default: null },
    target: { type: String, enum: ['all', 'mountain'], required: true },
    mountain_id: { type: Schema.Types.ObjectId, ref: 'Mountain', default: null },
    // jumlah penerima saat dikirim
    total: { type: Number, default: 0 },
    sentAt: { type: Date, default: Date.now },
    withdrawnAt: { type: Date, default: null },
  },
  { collection: 'announcements' },
)

announcementSchema.index({ sentAt: -1 })

export default mongoose.model('Announcement', announcementSchema)

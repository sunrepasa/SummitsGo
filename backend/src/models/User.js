import mongoose from 'mongoose'
import { adminActionSchema, moderationLogSchema } from './moderation.js'

const { Schema } = mongoose

// peringatan Admin disimpan sebagai riwayat; tidak ada nonaktif otomatis berdasarkan jumlahnya
const warningSchema = new Schema(
  {
    reason: { type: String, required: true },
    note: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

// akun nonaktif: login dan token lama ditolak (403 ACCOUNT_DISABLED)
const disabledSchema = new Schema(
  {
    reason: { type: String, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    // true = ulasan yang sudah tayang ikut disembunyikan dari publik
    hideReviews: { type: Boolean, default: false },
  },
  { _id: false },
)

// bentuk socials dan display mengikuti data mock frontend (profileOf di utils/profile.js),
// bukan SRS yang hanya mencatat instagram
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    usernameChangedAt: { type: Date, default: null },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    bio: { type: String, default: '', maxlength: 160 },
    socials: {
      tiktok: { type: String, default: '' },
      instagram: { type: String, default: '' },
      website: { type: String, default: '' },
    },
    display: {
      joinedSince: { type: Boolean, default: true },
      extraStats: { type: Boolean, default: true },
      tiktok: { type: Boolean, default: true },
      instagram: { type: Boolean, default: true },
      website: { type: Boolean, default: true },
      // null = belum memilih (otomatis); array = id lencana pilihan pengguna
      shownBadges: { type: Schema.Types.Mixed, default: null },
    },
    isProfilePublic: { type: Boolean, default: true },
    savedMountains: [{ type: Schema.Types.ObjectId, ref: 'Mountain' }],
    // ---- tindakan Admin (Fase 8). Semua boleh kosong, jadi akun lama tetap valid tanpa migrasi ----
    warnings: { type: [warningSchema], default: [] },
    disabled: { type: disabledSchema, default: null },
    profileHiddenByAdmin: { type: adminActionSchema, default: null },
    moderationLog: { type: [moderationLogSchema], default: [] },
    // ---- paket Pro (Fase 9). Pro bila proUntil lebih besar dari sekarang; tidak ada field status ----
    proUntil: { type: Date, default: null },
    // penanda pengingat pro_expiring sudah dibuat untuk masa Pro yang sekarang
    proReminderAt: { type: Date, default: null },
    // ---- pengingat lewat email. Bawaan aktif; pengguna bisa mematikannya di Pengaturan ----
    emailReminders: { type: Boolean, default: true },
    // penanda email "Pro segera berakhir" sudah dikirim untuk masa Pro yang sekarang
    proEmailAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users' },
)

userSchema.index({ proUntil: 1 })

export default mongoose.model('User', userSchema)

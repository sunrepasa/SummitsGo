import mongoose from 'mongoose'

const { Schema } = mongoose

// Potongan skema yang dipakai bersama oleh User dan Logbook untuk tindakan Admin (Revisi SRS 3.2).
// Ditaruh di satu file supaya bentuk "alasan + catatan + waktu" sama di semua tempat.

// tindakan Admin yang sedang berlaku (disembunyikan / dinonaktifkan); null = tidak ada
export const adminActionSchema = new Schema(
  {
    reason: { type: String, required: true },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

// riwayat sembunyikan/tampilkan; disimpan terus walau kontennya sudah ditampilkan lagi
export const moderationLogSchema = new Schema(
  {
    action: { type: String, enum: ['hide', 'show'], required: true },
    reason: { type: String, default: '' },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

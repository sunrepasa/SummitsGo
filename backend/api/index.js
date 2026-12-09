import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'

// Pintu masuk Vercel (serverless function). Satu fungsi melayani semua rute Express (lihat vercel.json).
// Koneksi MongoDB dibuat sekali per instance lalu dipakai ulang oleh permintaan berikutnya.
let ready = null

async function ensureDb() {
  ready ??= connectDB().catch((err) => {
    ready = null
    throw err
  })
  await ready
  // Vercel membekukan instance saat tidak ada permintaan, sehingga soket lama bisa terputus.
  // Ping memicu driver menyambung ulang sebelum permintaan dilayani.
  if (mongoose.connection.readyState !== 1) await mongoose.connection.db.admin().ping()
}

export default async function handler(req, res) {
  try {
    await ensureDb()
  } catch (err) {
    console.error('Gagal terhubung ke MongoDB:', err.message)
    res.statusCode = 503
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'Server sedang tidak bisa terhubung ke database. Coba lagi sebentar lagi.', code: 'DB_UNAVAILABLE' }))
    return
  }
  return app(req, res)
}

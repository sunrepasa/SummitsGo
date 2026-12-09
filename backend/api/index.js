import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'

// Pintu masuk Vercel (serverless function). Satu fungsi melayani semua rute Express (lihat vercel.json).
// Koneksi MongoDB dibuat sekali per instance lalu dipakai ulang oleh permintaan berikutnya;
// bila gagal, percobaan berikutnya menyambung ulang.
let ready = null

export default async function handler(req, res) {
  try {
    ready ??= connectDB()
    await ready
  } catch (err) {
    ready = null
    console.error('Gagal terhubung ke MongoDB:', err.message)
    res.statusCode = 503
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'Server sedang tidak bisa terhubung ke database. Coba lagi sebentar lagi.', code: 'DB_UNAVAILABLE' }))
    return
  }
  return app(req, res)
}

// Membersihkan riwayat pembayaran Pro milik akun Admin (sisa uji coba sebelum checkout Admin diblokir).
//   npm run clean:admin-payments            → uji coba: hanya menampilkan daftar, tidak mengubah apa pun
//   npm run clean:admin-payments -- --apply → benar-benar menghapus
// Pembayaran yang masih "pending" di gateway dibatalkan dulu di Midtrans supaya kode bayarnya tidak bisa dipakai.
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import Payment from '../models/Payment.js'
import User from '../models/User.js'
import { midtrans } from '../utils/midtrans.js'

const apply = process.argv.includes('--apply')

async function main() {
  await connectDB()
  const admins = await User.find({ role: 'admin' }).select('username proUntil').lean()
  const payments = await Payment.find({ user_id: { $in: admins.map((a) => a._id) } })
    .select('user_id orderId plan amount status source createdAt')
    .sort({ createdAt: 1 })
    .lean()
  const nameOf = new Map(admins.map((a) => [String(a._id), a.username]))

  console.log(`${payments.length} pembayaran milik akun Admin:`)
  for (const p of payments) {
    const day = new Date(p.createdAt).toISOString().slice(0, 10)
    console.log(`  - @${nameOf.get(String(p.user_id))}  ${p.orderId}  ${p.plan}  Rp${p.amount}  ${p.status}  ${p.source}  ${day}`)
  }
  for (const a of admins) {
    if (a.proUntil) console.log(`  catatan: @${a.username} punya proUntil ${new Date(a.proUntil).toISOString()} (tidak diubah skrip ini)`)
  }

  if (!apply) {
    console.log('\nUji coba saja, tidak ada yang dihapus. Jalankan dengan --apply untuk menghapus.')
    return
  }
  for (const p of payments.filter((x) => x.status === 'pending' && x.source === 'gateway')) {
    try {
      await midtrans.cancel(p.orderId)
      console.log(`  dibatalkan di Midtrans: ${p.orderId}`)
    } catch (err) {
      console.log(`  gagal membatalkan ${p.orderId} di Midtrans (akan kedaluwarsa sendiri): ${err.message}`)
    }
  }
  const { deletedCount } = await Payment.deleteMany({ _id: { $in: payments.map((p) => p._id) } })
  console.log(`\n${deletedCount} pembayaran dihapus.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())

// Membersihkan pembayaran uji coba Midtrans SANDBOX dari database, lalu mengembalikan masa Pro penggunanya.
//   npm run clean:sandbox-payments                          → uji coba: hanya menampilkan daftar, tidak mengubah apa pun
//   npm run clean:sandbox-payments -- --user <username>     → hanya pembayaran milik satu pengguna
//   npm run clean:sandbox-payments -- --apply               → benar-benar menghapus
//
// Pembayaran dianggap uji coba hanya bila Midtrans SANDBOX mengenal order-nya. Transaksi production tidak
// pernah ada di sandbox, jadi tidak akan ikut terhapus. Pembayaran yang tidak dikenal sandbox (misalnya
// halaman Snap dibuka tapi metode tidak pernah dipilih) dilewati dan hanya dilaporkan.
// Masa Pro dihitung ulang dari sisa riwayat pembayaran (utils/proTimeline.js). Bila proUntil pengguna tidak
// cocok dengan riwayatnya (diubah di luar sistem pembayaran), masa Pro-nya tidak diubah dan dilaporkan.
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { env } from '../config/env.js'
import Payment from '../models/Payment.js'
import User from '../models/User.js'
import { midtrans } from '../utils/midtrans.js'
import { replayProUntil, sameProUntil } from '../utils/proTimeline.js'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const onlyUser = args.includes('--user') ? String(args[args.indexOf('--user') + 1] ?? '').toLowerCase() : null

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '-')
const rupiah = (n) => `Rp${Number(n).toLocaleString('id-ID')}`

async function main() {
  if (!env.midtrans.serverKey.startsWith('SB-Mid-server-')) {
    console.error('MIDTRANS_SERVER_KEY di .env harus key SANDBOX (SB-Mid-server-...). Skrip dihentikan.')
    process.exitCode = 1
    return
  }
  // selalu menanyakan ke Midtrans sandbox, apa pun isi MIDTRANS_IS_PRODUCTION
  env.midtrans.isProduction = false

  await connectDB()

  const filter = { source: 'gateway' }
  if (onlyUser) {
    const user = await User.findOne({ username: onlyUser }).select('_id').lean()
    if (!user) {
      console.error(`Pengguna @${onlyUser} tidak ditemukan.`)
      process.exitCode = 1
      return
    }
    filter.user_id = user._id
  }
  const candidates = await Payment.find(filter).sort({ createdAt: 1 }).lean()
  console.log(`Memeriksa ${candidates.length} pembayaran gateway ke Midtrans sandbox...`)

  const sandbox = []
  const skipped = []
  for (const p of candidates) {
    try {
      const gateway = await midtrans.getStatus(p.orderId)
      if (gateway) sandbox.push({ ...p, gatewayStatus: gateway.transaction_status })
      else skipped.push({ ...p, why: 'tidak dikenal Midtrans sandbox' })
    } catch (err) {
      skipped.push({ ...p, why: `gagal cek: ${err.message}` })
    }
  }

  const userIds = [...new Set([...sandbox, ...skipped].map((p) => String(p.user_id)))]
  const users = await User.find({ _id: { $in: userIds } }).select('username proUntil').lean()
  const userOf = new Map(users.map((u) => [String(u._id), u]))
  const name = (p) => `@${userOf.get(String(p.user_id))?.username ?? '(akun terhapus)'}`
  const line = (p) => `${name(p)}  ${p.orderId}  ${p.plan}  ${rupiah(p.amount)}  ${p.status}  ${p.method ?? 'snap'}  ${day(p.createdAt)}`

  console.log(`\n${sandbox.length} pembayaran uji coba (dikenal Midtrans sandbox) akan dihapus:`)
  for (const p of sandbox) console.log(`  - ${line(p)}  [sandbox: ${p.gatewayStatus}]`)
  if (skipped.length) {
    console.log(`\n${skipped.length} pembayaran dilewati (tidak dihapus):`)
    for (const p of skipped) console.log(`  - ${line(p)}  (${p.why})`)
  }

  // masa Pro tiap pengguna yang pembayarannya dihapus
  const removedIds = new Set(sandbox.map((p) => String(p._id)))
  const proChanges = []
  for (const userId of new Set(sandbox.map((p) => String(p.user_id)))) {
    const user = userOf.get(userId)
    if (!user) continue
    const history = await Payment.find({ user_id: userId }).lean()
    if (!sameProUntil(user.proUntil, replayProUntil(history))) {
      console.log(`\n  catatan: @${user.username} punya proUntil ${day(user.proUntil)} yang tidak cocok dengan riwayat pembayarannya; masa Pro tidak diubah.`)
      continue
    }
    const next = replayProUntil(history.filter((p) => !removedIds.has(String(p._id))))
    if (!sameProUntil(user.proUntil, next)) proChanges.push({ user, next })
  }
  if (proChanges.length) {
    console.log('\nMasa Pro yang dikembalikan:')
    for (const { user, next } of proChanges) {
      const after = next && next > new Date() ? `Pro sampai ${day(next)}` : 'Free'
      console.log(`  - @${user.username}: Pro sampai ${day(user.proUntil)} → ${after}`)
    }
  }

  if (!apply) {
    console.log('\nUji coba saja, tidak ada yang diubah. Jalankan dengan --apply untuk menghapus.')
    return
  }

  for (const p of sandbox.filter((x) => x.status === 'pending')) {
    try {
      await midtrans.cancel(p.orderId)
      console.log(`  dibatalkan di Midtrans: ${p.orderId}`)
    } catch (err) {
      console.log(`  gagal membatalkan ${p.orderId} di Midtrans (akan kedaluwarsa sendiri): ${err.message}`)
    }
  }
  const { deletedCount } = await Payment.deleteMany({ _id: { $in: sandbox.map((p) => p._id) } })
  for (const { user, next } of proChanges) {
    await User.updateOne({ _id: user._id }, { $set: { proUntil: next, proReminderAt: null } })
  }
  console.log(`\n${deletedCount} pembayaran dihapus, masa Pro ${proChanges.length} pengguna dikembalikan.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())

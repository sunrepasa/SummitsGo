// Menjadikan akun yang sudah terdaftar lewat halaman Daftar sebagai Admin.
// Password tidak pernah lewat skrip ini: pemilik akun mendaftar sendiri di aplikasi.
//   npm run make-admin -- <username>          → uji coba: hanya menampilkan akunnya
//   npm run make-admin -- <username> --apply  → benar-benar menjadikan Admin
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import User from '../models/User.js'

const apply = process.argv.includes('--apply')
const username = process.argv.slice(2).find((arg) => !arg.startsWith('--'))?.toLowerCase()

async function main() {
  if (!username) {
    console.log('Pakai: npm run make-admin -- <username> [--apply]')
    process.exitCode = 1
    return
  }
  await connectDB()
  const user = await User.findOne({ username }).select('name username role disabled proUntil').lean()
  if (!user) {
    console.log(`Akun @${username} tidak ditemukan. Daftar dulu lewat halaman Daftar di aplikasi.`)
    process.exitCode = 1
    return
  }
  console.log(`Akun: @${user.username} (${user.name}), peran sekarang: ${user.role}`)
  if (user.role === 'admin') return console.log('Akun ini sudah Admin, tidak ada yang diubah.')
  if (user.disabled) console.log('Catatan: akun ini sedang dinonaktifkan, aktifkan dulu supaya bisa login.')

  if (!apply) {
    console.log('\nUji coba saja, tidak ada yang diubah. Jalankan dengan --apply untuk menjadikan Admin.')
    return
  }
  // Admin tidak memakai Pro (checkout Admin diblokir), jadi sisa masa Pro dikosongkan.
  await User.updateOne({ _id: user._id }, { $set: { role: 'admin', proUntil: null, proReminderAt: null } })
  console.log(`\n@${user.username} sekarang Admin. Logout lalu login lagi supaya menu Admin muncul.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())

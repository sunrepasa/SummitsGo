// Menjadikan akun yang sudah terdaftar lewat halaman Daftar sebagai Admin.
// Password tidak pernah lewat skrip ini: pemilik akun mendaftar sendiri di aplikasi.
//   npm run make-admin -- <username>          → uji coba: hanya menampilkan akunnya
//   npm run make-admin -- <username> --apply  → benar-benar menjadikan Admin
//   tambahkan --username <baru> untuk sekaligus mengganti username, termasuk ke nama yang dikunci untuk
//   pendaftaran umum (admin, summitsgo, admin_summitsgo)
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import User from '../models/User.js'
import { RESERVED_USERNAMES, usernameSchema } from '../utils/schemas.js'

const apply = process.argv.includes('--apply')
const args = process.argv.slice(2)
const renameAt = args.indexOf('--username')
const newUsername = renameAt >= 0 ? args[renameAt + 1]?.toLowerCase() : null
const username = args.find((arg, i) => !arg.startsWith('--') && i !== renameAt + 1)?.toLowerCase()

async function main() {
  if (!username) {
    console.log('Pakai: npm run make-admin -- <username> [--apply]')
    process.exitCode = 1
    return
  }
  if (renameAt >= 0) {
    const parsed = usernameSchema.safeParse(newUsername ?? '')
    if (!parsed.success && !RESERVED_USERNAMES.has(newUsername)) {
      console.log(`Username baru tidak valid: ${parsed.error.issues[0].message}`)
      process.exitCode = 1
      return
    }
  }
  await connectDB()
  const user = await User.findOne({ username }).select('name username role disabled proUntil').lean()
  if (!user) {
    console.log(`Akun @${username} tidak ditemukan. Daftar dulu lewat halaman Daftar di aplikasi.`)
    process.exitCode = 1
    return
  }
  console.log(`Akun: @${user.username} (${user.name}), peran sekarang: ${user.role}`)
  if (newUsername) {
    if (await User.exists({ username: newUsername, _id: { $ne: user._id } })) {
      console.log(`Username @${newUsername} sudah dipakai akun lain.`)
      process.exitCode = 1
      return
    }
    console.log(`Username akan diganti: @${user.username} → @${newUsername}`)
  }
  if (user.role === 'admin' && !newUsername) return console.log('Akun ini sudah Admin, tidak ada yang diubah.')
  if (user.disabled) console.log('Catatan: akun ini sedang dinonaktifkan, aktifkan dulu supaya bisa login.')

  if (!apply) {
    console.log('\nUji coba saja, tidak ada yang diubah. Jalankan dengan --apply untuk menjadikan Admin.')
    return
  }
  // Admin tidak memakai Pro (checkout Admin diblokir), jadi sisa masa Pro dikosongkan.
  const changes = { role: 'admin', proUntil: null, proReminderAt: null, ...(newUsername && { username: newUsername }) }
  await User.updateOne({ _id: user._id }, { $set: changes })
  console.log(`\n@${newUsername ?? user.username} sekarang Admin. Logout lalu login lagi supaya menu Admin muncul.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())

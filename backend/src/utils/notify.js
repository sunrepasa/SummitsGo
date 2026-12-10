import mongoose from 'mongoose'
import Checklist from '../models/Checklist.js'
import Mountain from '../models/Mountain.js'
import Notification from '../models/Notification.js'
import User from '../models/User.js'
import { badgeNotificationText, newBadgesFrom } from './badges.js'
import { addDays, parseDay, toDateOnly } from './date.js'

const { ObjectId } = mongoose.Types

// Pengingat rencana dikirim bila tanggal rencana tinggal sebanyak ini hari atau kurang
export const REMINDER_DAYS = 3

// Notifikasi hanya pelengkap. Bila menyimpannya gagal, aksi utama (mengundang, bergabung, menyukai)
// tetap dianggap berhasil, jadi error di sini dicatat saja dan tidak dilempar ke controller.
async function safely(task) {
  try {
    await task()
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('[notify] gagal membuat notifikasi:', err.message)
  }
}

// Satu pintu untuk membuat notifikasi. Akun nonaktif tidak dikirimi notifikasi apa pun (Revisi SRS 3.3-G).
async function deliver(userId, type, text, to, extra = {}) {
  if (await User.exists({ _id: userId, disabled: { $ne: null } })) return
  await Notification.create({ user_id: userId, type, text, to, ...extra })
}

export const notify = (userId, type, text, to, extra) => safely(() => deliver(userId, type, text, to, extra))

const nameOf = async (userId) => (await User.findById(userId).select('name').lean())?.name ?? 'Pengguna SummitsGo'
const mountainName = async (mountainId) => (await Mountain.findById(mountainId).select('name').lean())?.name ?? 'gunung'
const tripLabel = async (checklist) => `${await mountainName(checklist.mountain_id)} via ${checklist.route}`

// ---- pemicu yang dipanggil controller ----

// Ketua mengundang lewat username → yang diundang
export const notifyInvite = (checklist, inviterId, invitedUserId) =>
  safely(async () => {
    const text = `${await nameOf(inviterId)} mengundangmu ke checklist ${await tripLabel(checklist)}.`
    await deliver(invitedUserId, 'checklist_invite', text, '/checklist')
  })

// Anggota baru bergabung (terima undangan atau lewat tautan) → Ketua
export const notifyMemberJoined = (checklist, joinedUserId) =>
  safely(async () => {
    const leader = checklist.members.find((m) => m.role === 'leader')
    if (!leader || String(leader.user_id) === String(joinedUserId)) return
    const text = `${await nameOf(joinedUserId)} bergabung ke checklist ${await tripLabel(checklist)}.`
    await deliver(leader.user_id, 'member_joined', text, `/checklist/${checklist._id}`)
  })

// Draf pendakian dikonfirmasi → pemiliknya
export const notifyTripVerified = (entry) =>
  safely(async () => {
    const text = `Pendakian ${await mountainName(entry.mountain_id)} terverifikasi dan masuk ke logbook-mu.`
    await deliver(entry.user_id, 'trip_verified', text, `/logbook/${entry._id}`)
  })

// Lencana yang baru didapat karena entri itu terverifikasi → pemiliknya (satu notifikasi per tingkat)
export const notifyBadgesEarned = (entry) =>
  safely(async () => {
    for (const badge of await newBadgesFrom(entry.user_id, entry._id)) {
      await deliver(entry.user_id, 'badge_earned', badgeNotificationText(badge), '/profile')
    }
  })

// Orang lain menyukai entri → pemiliknya. Selama notifikasi suka untuk entri yang sama belum dibaca,
// notifikasi itu diperbarui ("Rani dan 2 lainnya…"), bukan ditambah baru, supaya lonceng tidak dibanjiri.
export const notifyLike = (entry, likerId) =>
  safely(async () => {
    if (String(entry.user_id) === String(likerId)) return
    if (await User.exists({ _id: entry.user_id, disabled: { $ne: null } })) return
    // penyuka selain pemilik (pemilik boleh menyukai entrinya sendiri, tetapi tidak dihitung di sini)
    const others = (entry.likedBy ?? []).filter((id) => String(id) !== String(entry.user_id)).length
    const name = await nameOf(likerId)
    const who = others > 1 ? `${name} dan ${others - 1} lainnya` : name
    const text = `${who} menyukai logbook ${await mountainName(entry.mountain_id)}-mu.`
    // upsert: perbarui yang belum dibaca, atau buat baru bila tidak ada
    await Notification.updateOne(
      { user_id: entry.user_id, type: 'entry_liked', to: `/logbook/${entry._id}`, read: false },
      { $set: { text, createdAt: new Date() } },
      { upsert: true },
    )
  })

// Admin menyetujui atau menolak ulasan → penulisnya. Alasan penolakan ikut ditulis supaya penulis
// tahu apa yang perlu diperbaiki bila ingin menulis ulang.
export const notifyReviewDecision = (review, mountain, reasonLabel) =>
  safely(async () => {
    const to = `/mountain/${mountain.slug}`
    if (review.status === 'approved') {
      await deliver(review.user_id, 'review_approved', `Ulasanmu untuk ${mountain.name} sudah tayang.`, to)
    } else if (review.status === 'rejected') {
      const note = review.rejectNote ? ` (${review.rejectNote})` : ''
      const text = `Ulasanmu untuk ${mountain.name} tidak ditayangkan. Alasan: ${reasonLabel}${note}.`
      await deliver(review.user_id, 'review_rejected', text.slice(0, 300), to)
    }
  })

// Admin memberi peringatan → pengguna itu. Nomor peringatan ikut ditulis supaya pengguna tahu
// pelanggarannya berulang (teks mengikuti mockup Kelola User).
export const notifyAccountWarning = (userId, number, reasonLabel, note) =>
  safely(async () => {
    const detail = note ? ` ${note}` : ''
    const text = `Peringatan ke-${number}: ${reasonLabel}.${detail} Pelanggaran berulang dapat membuat akunmu dinonaktifkan.`
    await deliver(userId, 'account_warning', text.slice(0, 300), '/profile')
  })

// Admin menarik peringatan yang keliru → pengguna itu
export const notifyAccountWarningRevoked = (userId, reasonLabel) =>
  safely(() =>
    deliver(
      userId,
      'account_warning_revoked',
      `Admin menarik peringatan "${reasonLabel}" yang sebelumnya dikirim ke akunmu. Peringatan itu tidak lagi tercatat.`,
      '/profile',
    ),
  )

// Admin mengaktifkan kembali akun → pengguna itu. Dipanggil setelah disabled dikosongkan,
// karena deliver tidak mengirim apa pun ke akun yang masih nonaktif.
export const notifyAccountRestored = (userId) =>
  safely(() => deliver(userId, 'account_restored', 'Akunmu aktif kembali. Kamu bisa memakai SummitsGo seperti biasa.', '/profile'))

// "karena spam/promosi"; alasan "Lainnya" dibaca "karena alasan lain" supaya kalimatnya wajar
const becauseOf = (reasonLabel) => (reasonLabel === 'Lainnya' ? 'alasan lain' : reasonLabel.toLowerCase())

// Admin menyembunyikan satu entri publik → pemiliknya (teks mengikuti mockup Entri Publik)
export const notifyEntryHidden = (entry, reasonLabel, note) =>
  safely(async () => {
    const detail = note ? ` ${note}` : ''
    const text = `Entri logbook-mu di ${await mountainName(entry.mountain_id)} (${entry.route}) disembunyikan dari publik karena ${becauseOf(reasonLabel)}.${detail} Kamu masih bisa melihat dan mengeditnya.`
    await deliver(entry.user_id, 'entry_hidden', text.slice(0, 300), `/logbook/${entry._id}`)
  })

// Admin menyembunyikan profil publik → pemiliknya
export const notifyProfileHidden = (userId, reasonLabel, note) =>
  safely(async () => {
    const detail = note ? ` ${note}` : ''
    const text = `Profil publikmu disembunyikan karena ${becauseOf(reasonLabel)}.${detail} Profil dan entri publikmu tidak terlihat pengunjung, tapi akunmu tetap aktif.`
    await deliver(userId, 'profile_hidden', text.slice(0, 300), '/profile')
  })

const MOUNTAIN_STATUS_LABELS = { open: 'Jalur Buka', quota_full: 'Kuota Penuh', closed: 'Jalur Tutup' }

// Orang yang "berkaitan" dengan satu gunung: yang menyimpan gunung itu + anggota checklist ke gunung itu
// yang rencananya belum lewat (atau belum bertanggal). Dipakai notifikasi status gunung dan pengumuman
// bertarget gunung. Satu orang hanya muncul sekali.
export async function mountainAudienceIds(mountainId) {
  const today = parseDay(toDateOnly(new Date()))
  const [savers, checklists] = await Promise.all([
    User.find({ savedMountains: mountainId }).select('_id').lean(),
    Checklist.find({ mountain_id: mountainId, $or: [{ plannedDate: null }, { plannedDate: { $gte: today } }] })
      .select('members.user_id')
      .lean(),
  ])
  return [...new Set([...savers.map((u) => String(u._id)), ...checklists.flatMap((c) => c.members.map((m) => String(m.user_id)))])]
}

// Admin mengubah status gunung → semua yang berkaitan dengan gunung itu
export const notifyMountainStatus = (mountain) =>
  safely(async () => {
    const text = `Status ${mountain.name} sekarang ${MOUNTAIN_STATUS_LABELS[mountain.status]}.`
    for (const userId of await mountainAudienceIds(mountain._id)) await deliver(userId, 'mountain_status', text, `/mountain/${mountain.slug}`)
  })

// Penerima pengumuman: pengguna biasa yang aktif (bukan Admin, bukan akun nonaktif).
// target "mountain" dibatasi ke orang yang berkaitan dengan gunung itu.
export async function announcementRecipientIds(target, mountainId = null) {
  const filter = { role: 'user', disabled: null }
  if (target === 'mountain') filter._id = { $in: (await mountainAudienceIds(mountainId)).map((id) => new ObjectId(id)) }
  return (await User.find(filter).select('_id').lean()).map((u) => u._id)
}

// Satu notifikasi per penerima, dibuat sekaligus. Penerima sudah disaring announcementRecipientIds,
// jadi aturan "akun nonaktif tidak dikirimi notifikasi" tetap berlaku. Tanpa tautan, notifikasi
// membuka halaman notifikasi itu sendiri (kolom "to" notifikasi wajib terisi).
export async function deliverAnnouncement(announcement, userIds) {
  const createdAt = announcement.sentAt
  await Notification.insertMany(
    userIds.map((userId) => ({
      user_id: userId,
      type: 'announcement',
      text: announcement.message,
      to: announcement.to ?? '/notifications',
      announcement_id: announcement._id,
      createdAt,
    })),
    { ordered: false },
  )
}

// Dipanggil setiap kali daftar atau jumlah notifikasi dibaca (keputusan Fase 7: tanpa cron).
// Checklist yang tanggal rencananya tinggal REMINDER_DAYS hari atau kurang mendapat satu pengingat
// per anggota. Penanda remindedAt diubah dalam perintah yang sama dengan syarat "belum diingatkan",
// jadi dua request bersamaan tidak membuat pengingat ganda.
async function createPlanReminders(userId) {
  const me = new ObjectId(userId)
  const todayText = toDateOnly(new Date())
  const today = parseDay(todayText)
  const due = await Checklist.find({
    plannedDate: { $gte: today, $lte: addDays(today, REMINDER_DAYS) },
    members: { $elemMatch: { user_id: me, remindedAt: null } },
  })
    .select('mountain_id route plannedDate')
    .lean()

  for (const checklist of due) {
    const claimed = await Checklist.updateOne(
      { _id: checklist._id, members: { $elemMatch: { user_id: me, remindedAt: null } } },
      { $set: { 'members.$.remindedAt': new Date() } },
    )
    if (claimed.modifiedCount === 0) continue

    const days = Math.round((checklist.plannedDate - today) / (24 * 60 * 60 * 1000))
    const when = days === 0 ? 'hari ini' : days === 1 ? 'besok' : `tinggal ${days} hari lagi`
    const text = `Rencana pendakian ${await tripLabel(checklist)} ${when}. Cek lagi barang bawaanmu.`
    await deliver(me, 'plan_reminder', text, `/checklist/${checklist._id}`)
  }
}

// ---- paket Pro (Fase 9) ----

const PRO_REMINDER_DAYS = 3
const longDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
export const formatLongDate = (date) => longDate.format(date)

// halaman Paket Pro di frontend (riwayat pembayaran dan perpanjangan)
const PLAN_PAGE = '/settings/plan'

// Pembayaran berhasil atau Admin memberi Pro. Dibuat sekali per pembayaran oleh pemanggil.
export const notifyProActivated = (userId, proUntil) =>
  notify(userId, 'pro_activated', `Pro aktif sampai ${formatLongDate(proUntil)}. Terima kasih sudah mendukung SummitsGo!`, PLAN_PAGE)

// Pro tinggal PRO_REMINDER_DAYS hari → satu pengingat per masa Pro. Penanda proReminderAt diisi dengan
// syarat "belum diingatkan" di perintah yang sama, jadi dua request bersamaan tidak membuat pengingat ganda.
async function createProReminder(userId, now = new Date()) {
  const user = await User.findOneAndUpdate(
    { _id: userId, proReminderAt: null, proUntil: { $gt: now, $lte: addDays(now, PRO_REMINDER_DAYS) } },
    { $set: { proReminderAt: now } },
    { returnDocument: 'after' },
  )
    .select('proUntil')
    .lean()
  if (!user) return
  const days = Math.max(1, Math.ceil((user.proUntil - now) / (24 * 60 * 60 * 1000)))
  const text = `Pro kamu berakhir ${days === 1 ? 'besok' : `${days} hari lagi`} (${formatLongDate(user.proUntil)}). Data yang sudah kamu buat tetap tersimpan; perpanjang supaya bisa terus menambah tanpa batas paket Free.`
  await deliver(userId, 'pro_expiring', text, PLAN_PAGE)
}

// Dipanggil setiap kali daftar atau jumlah notifikasi dibaca (tanpa cron). Pengingat yang gagal dibuat
// tidak boleh membuat daftar notifikasi ikut gagal dimuat.
export const ensurePlanReminders = async (userId) => {
  await safely(() => createPlanReminders(userId))
  await safely(() => createProReminder(userId))
}

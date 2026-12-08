import mongoose from 'mongoose'
import Announcement from '../models/Announcement.js'
import Mountain from '../models/Mountain.js'
import Notification from '../models/Notification.js'
import { AppError } from '../utils/AppError.js'
import { announcementRecipientIds, deliverAnnouncement } from '../utils/notify.js'
import { paginate } from '../utils/pagination.js'

// H7. Pengumuman. Dikirim seketika (pengumuman terjadwal ditunda karena backend tidak memakai cron).

const iso = (date) => (date ? new Date(date).toISOString() : null)
const notFound = () => new AppError('Pengumuman tidak ditemukan', 'NOT_FOUND', 404)

async function findAnnouncement(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound()
  const announcement = await Announcement.findById(id)
  if (!announcement) throw notFound()
  return announcement
}

// Gunung arsip tetap boleh dipilih: orang yang menyimpannya mungkin perlu kabar
async function findTargetMountain(target, slug) {
  if (target !== 'mountain') return null
  const mountain = await Mountain.findOne({ slug }).select('slug name').lean()
  if (!mountain) throw new AppError('Gunung tidak ditemukan', 'NOT_FOUND', 404)
  return mountain
}

// Jumlah pembaca = notifikasi pengumuman itu yang sudah dibaca. Notifikasi yang dihapus pengguna
// tidak terhitung lagi, dan setelah ditarik semua notifikasinya hilang, jadi read bernilai null.
async function readCounts(ids) {
  const rows = await Notification.aggregate([
    { $match: { announcement_id: { $in: ids }, read: true } },
    { $group: { _id: '$announcement_id', n: { $sum: 1 } } },
  ])
  return new Map(rows.map((r) => [String(r._id), r.n]))
}

function toAdminAnnouncement(a, mountains, reads) {
  const mountain = a.mountain_id ? mountains.get(String(a.mountain_id)) : null
  return {
    id: String(a._id),
    message: a.message,
    to: a.to ?? null,
    target: a.target,
    mountain: mountain ? { id: mountain.slug, name: mountain.name } : null,
    total: a.total,
    read: a.withdrawnAt ? null : (reads.get(String(a._id)) ?? 0),
    status: a.withdrawnAt ? 'withdrawn' : 'sent',
    sentAt: iso(a.sentAt),
    withdrawnAt: iso(a.withdrawnAt),
  }
}

async function present(docs) {
  const mountainIds = [...new Set(docs.filter((a) => a.mountain_id).map((a) => String(a.mountain_id)))]
  const [mountains, reads] = await Promise.all([
    Mountain.find({ _id: { $in: mountainIds } }).select('slug name').lean(),
    readCounts(docs.filter((a) => !a.withdrawnAt).map((a) => a._id)),
  ])
  const byId = new Map(mountains.map((m) => [String(m._id), m]))
  return docs.map((a) => toAdminAnnouncement(a, byId, reads))
}

// GET /admin/announcements — riwayat terbaru di atas
export async function listAnnouncements(req, res) {
  const { page, limit } = req.valid.query
  const { docs, total } = await paginate(Announcement, {}, { page, limit }, (q) => q.sort({ sentAt: -1, _id: -1 }))
  res.json({ items: await present(docs), total })
}

// GET /admin/announcements/recipients-count?target=all|mountain&mountainId=batur
export async function countRecipients(req, res) {
  const { target, mountainId } = req.valid.query
  const mountain = await findTargetMountain(target, mountainId)
  res.json({ count: (await announcementRecipientIds(target, mountain?._id)).length })
}

// POST /admin/announcements — kirim sekarang
export async function sendAnnouncement(req, res) {
  const { message, to, target, mountainId } = req.valid.body
  const mountain = await findTargetMountain(target, mountainId)
  const recipients = await announcementRecipientIds(target, mountain?._id)
  if (recipients.length === 0) throw new AppError('Belum ada penerima untuk target ini', 'VALIDATION_ERROR', 400)

  const announcement = await Announcement.create({ message, to, target, mountain_id: mountain?._id ?? null, total: recipients.length })
  await deliverAnnouncement(announcement, recipients)
  const [item] = await present([announcement.toObject()])
  res.status(201).json(item)
}

// GET /admin/announcements/:id
export async function getAnnouncement(req, res) {
  const announcement = await findAnnouncement(req.params.id)
  const [item] = await present([announcement.toObject()])
  res.json(item)
}

// POST /admin/announcements/:id/withdraw — hapus notifikasinya dari semua penerima
export async function withdrawAnnouncement(req, res) {
  const announcement = await findAnnouncement(req.params.id)
  if (announcement.withdrawnAt) throw new AppError('Pengumuman ini sudah ditarik', 'ALREADY_WITHDRAWN', 409)
  // ditandai dulu dengan syarat "belum ditarik" supaya dua klik bersamaan tidak sama-sama lolos
  const claimed = await Announcement.updateOne({ _id: announcement._id, withdrawnAt: null }, { $set: { withdrawnAt: new Date() } })
  if (claimed.modifiedCount === 0) throw new AppError('Pengumuman ini sudah ditarik', 'ALREADY_WITHDRAWN', 409)
  const { deletedCount } = await Notification.deleteMany({ announcement_id: announcement._id })
  const [item] = await present([await Announcement.findById(announcement._id).lean()])
  res.json({ ...item, removed: deletedCount })
}

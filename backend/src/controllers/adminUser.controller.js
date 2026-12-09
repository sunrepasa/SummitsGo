import mongoose from 'mongoose'
import Checklist from '../models/Checklist.js'
import Logbook from '../models/Logbook.js'
import Review from '../models/Review.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { ACCOUNT_REASON_LABELS } from '../utils/moderation.js'
import { recalcRatingsForAuthor } from '../utils/mountainRating.js'
import { isPro } from '../utils/plan.js'
import { notifyAccountRestored, notifyAccountWarning, notifyAccountWarningRevoked } from '../utils/notify.js'
import { escapeRegex } from '../utils/pagination.js'

const RECENT_REVIEWS = 3

const iso = (date) => (date ? new Date(date).toISOString() : null)
const userNotFound = () => new AppError('Pengguna tidak ditemukan', 'NOT_FOUND', 404)

// Akun Admin tidak dikelola di halaman ini (mockup: "Akun admin tidak ditampilkan di daftar"),
// sehingga Admin juga tidak bisa memberi peringatan atau menonaktifkan dirinya sendiri.
const MANAGED = { role: 'user' }

async function findManagedUser(id) {
  if (!mongoose.isValidObjectId(id)) throw userNotFound()
  const user = await User.findOne({ _id: id, ...MANAGED })
  if (!user) throw userNotFound()
  return user
}

const toDisabled = (disabled) =>
  disabled ? { reason: disabled.reason, note: disabled.note ?? '', at: iso(disabled.at), hideReviews: disabled.hideReviews } : null

const toWarning = (w) => ({ reason: w.reason, note: w.note ?? '', createdAt: iso(w.createdAt) })

// jumlah per status dari hasil $group { _id: status, n }
const countBy = (rows) => Object.fromEntries(rows.map((r) => [String(r._id), r.n]))

// ---- GET /admin/users ----

const LIST_FILTERS = {
  all: {},
  active: { disabled: null },
  warned: { 'warnings.0': { $exists: true } },
  disabled: { disabled: { $ne: null } },
}

// "peringatan terbanyak" seri diurutkan yang terbaru bergabung, sama seperti mockup
const LIST_SORTS = {
  new: { createdAt: -1, _id: -1 },
  warnings: { warningCount: -1, createdAt: -1, _id: -1 },
  name: { name: 1, _id: 1 },
}

export async function listAdminUsers(req, res) {
  const { q, filter, sort, page, limit } = req.valid.query
  const match = { ...MANAGED, ...LIST_FILTERS[filter] }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    match.$or = [{ name: pattern }, { username: pattern }, { email: pattern }]
  }

  const [total, users] = await Promise.all([
    User.countDocuments(match),
    User.aggregate([
      { $match: match },
      // akun lama (sebelum Fase 8) belum punya field warnings; $size gagal untuk field yang tidak ada
      { $addFields: { warningCount: { $size: { $ifNull: ['$warnings', []] } } } },
      { $sort: LIST_SORTS[sort] },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { name: 1, username: 1, email: 1, createdAt: 1, warningCount: 1, disabled: 1 } },
    ]).collation({ locale: 'id' }), // nama A-Z tanpa membedakan huruf besar/kecil
  ])

  // angka aktivitas hanya untuk pengguna di halaman ini, bukan seluruh koleksi
  const ids = users.map((u) => u._id)
  const [logbooks, reviews] = await Promise.all([
    Logbook.aggregate([{ $match: { user_id: { $in: ids }, isDraft: false } }, { $group: { _id: '$user_id', n: { $sum: 1 } } }]),
    Review.aggregate([
      { $match: { user_id: { $in: ids } } },
      { $group: { _id: '$user_id', n: { $sum: 1 }, pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } },
    ]),
  ])
  const logbookCount = countBy(logbooks)
  const reviewStats = new Map(reviews.map((r) => [String(r._id), r]))

  const items = users.map((u) => {
    const id = String(u._id)
    return {
      id,
      name: u.name,
      username: u.username,
      email: u.email,
      createdAt: iso(u.createdAt),
      status: u.disabled ? 'disabled' : 'active',
      warningCount: u.warningCount,
      logbookCount: logbookCount[id] ?? 0,
      reviewCount: reviewStats.get(id)?.n ?? 0,
      pendingReviewCount: reviewStats.get(id)?.pending ?? 0,
    }
  })

  res.json({ items, total })
}

// ---- GET /admin/users/:id ----

async function toAdminUserDetail(user) {
  const [logbooks, reviews, checklists, publicEntries, recent] = await Promise.all([
    Logbook.aggregate([{ $match: { user_id: user._id, isDraft: false } }, { $group: { _id: '$verified', n: { $sum: 1 } } }]),
    Review.aggregate([{ $match: { user_id: user._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Checklist.countDocuments({ 'members.user_id': user._id }),
    Logbook.countDocuments({ user_id: user._id, isPublic: true, isDraft: false, slug: { $type: 'string' } }),
    Review.find({ user_id: user._id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(RECENT_REVIEWS)
      .populate('mountain_id', 'slug name')
      .lean(),
  ])
  const lb = countBy(logbooks)
  const rv = countBy(reviews)

  return {
    id: String(user._id),
    name: user.name,
    username: user.username,
    email: user.email,
    createdAt: iso(user.createdAt),
    isProfilePublic: user.isProfilePublic,
    isPro: isPro(user),
    proUntil: iso(user.proUntil),
    status: user.disabled ? 'disabled' : 'active',
    disabled: toDisabled(user.disabled),
    profileHiddenByAdmin: user.profileHiddenByAdmin
      ? { reason: user.profileHiddenByAdmin.reason, note: user.profileHiddenByAdmin.note ?? '', at: iso(user.profileHiddenByAdmin.at) }
      : null,
    stats: {
      logbooks: { total: (lb.true ?? 0) + (lb.false ?? 0), verified: lb.true ?? 0, manual: lb.false ?? 0 },
      reviews: {
        total: (rv.approved ?? 0) + (rv.rejected ?? 0) + (rv.pending ?? 0),
        approved: rv.approved ?? 0,
        rejected: rv.rejected ?? 0,
        pending: rv.pending ?? 0,
      },
      checklists,
      publicEntries,
    },
    recentReviews: recent.map((r) => ({
      id: String(r._id),
      mountain: r.mountain_id ? { id: r.mountain_id.slug, name: r.mountain_id.name } : null,
      rating: r.rating,
      text: r.text,
      status: r.status,
      createdAt: iso(r.createdAt),
    })),
    // urut dari peringatan pertama, supaya nomor urutnya sama dengan "Peringatan ke-n" di notifikasi
    warnings: user.warnings.map(toWarning),
  }
}

export async function getAdminUser(req, res) {
  res.json(await toAdminUserDetail(await findManagedUser(req.params.id)))
}

// ---- POST /admin/users/:id/warnings ----

// Peringatan hanya dicatat dan dikirim; akun tidak pernah dinonaktifkan otomatis berapa pun jumlahnya.
// Akun nonaktif tetap boleh diberi peringatan (riwayat), tetapi notifikasinya tidak terkirim (aturan deliver).
export async function warnUser(req, res) {
  const user = await findManagedUser(req.params.id)
  const { reason, note } = req.valid.body

  user.warnings.push({ reason, note, createdAt: new Date() })
  await user.save()
  await notifyAccountWarning(user._id, user.warnings.length, ACCOUNT_REASON_LABELS[reason], note)

  res.status(201).json(await toAdminUserDetail(user))
}

// ---- DELETE /admin/users/:id/warnings?at= ----

// Untuk peringatan yang keliru: dihapus dari riwayat (jumlah peringatan ikut berkurang) dan pengguna diberi tahu.
// Dihapus lewat $pull dengan syarat waktu yang sama, jadi dua Admin yang menarik bersamaan tidak salah hapus.
export async function revokeWarning(req, res) {
  const user = await findManagedUser(req.params.id)
  const at = new Date(req.valid.query.at)
  const warning = user.warnings.find((w) => w.createdAt?.getTime() === at.getTime())
  const notFound = () => new AppError('Peringatan tidak ditemukan atau sudah ditarik', 'WARNING_NOT_FOUND', 404)
  if (!warning) throw notFound()

  const result = await User.updateOne({ _id: user._id }, { $pull: { warnings: { createdAt: at } } })
  if (result.modifiedCount === 0) throw notFound()
  await notifyAccountWarningRevoked(user._id, ACCOUNT_REASON_LABELS[warning.reason] ?? warning.reason)

  res.json(await toAdminUserDetail(await findManagedUser(req.params.id)))
}

// ---- POST /admin/users/:id/disable ----

// Tidak ada notifikasi: alasan ditampilkan saat pengguna mencoba masuk (403 ACCOUNT_DISABLED).
export async function disableUser(req, res) {
  const user = await findManagedUser(req.params.id)
  if (user.disabled) throw new AppError('Akun ini sudah nonaktif', 'ALREADY_DISABLED', 409)
  const { reason, note, hideReviews } = req.valid.body

  user.disabled = { reason, note, at: new Date(), hideReviews }
  await user.save()
  // ulasan yang disembunyikan tidak lagi dihitung di rating gunung
  if (hideReviews) await recalcRatingsForAuthor(user._id)

  res.json(await toAdminUserDetail(user))
}

// ---- POST /admin/users/:id/enable ----

// Riwayat peringatan tetap disimpan; hanya status nonaktif yang dihapus.
export async function enableUser(req, res) {
  const user = await findManagedUser(req.params.id)
  if (!user.disabled) throw new AppError('Akun ini sudah aktif', 'NOT_DISABLED', 409)
  const reviewsWereHidden = user.disabled.hideReviews

  user.disabled = null
  await user.save()
  if (reviewsWereHidden) await recalcRatingsForAuthor(user._id)
  await notifyAccountRestored(user._id)

  res.json(await toAdminUserDetail(user))
}

import Mountain from '../models/Mountain.js'
import Review from '../models/Review.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { detectFlags, REJECT_REASON_LABELS } from '../utils/moderation.js'
import { recalcMountainRating } from '../utils/mountainRating.js'
import { notifyReviewDecision } from '../utils/notify.js'
import { daysAgo, escapeRegex, paginate } from '../utils/pagination.js'

// riwayat keputusan default 30 hari terakhir (keputusan 24 Nov)
const HISTORY_DAYS = 30

// Bentuk satu ulasan di halaman Moderasi Review. Berbeda dari daftar publik: Admin perlu tahu
// penulisnya (id + username), status, alasan, dan penanda "Perlu dicek".
const toAdminReview = (review, mountain, author) => ({
  id: String(review._id),
  mountain: mountain ? { id: mountain.slug, name: mountain.name } : null,
  author: author ? { id: String(author._id), name: author.name, username: author.username } : null,
  rating: review.rating,
  tags: review.tags,
  text: review.text,
  route: review.route,
  verified: review.verified,
  status: review.status,
  rejectReason: review.rejectReason ?? null,
  rejectNote: review.rejectNote ?? '',
  moderatedAt: review.moderatedAt ? review.moderatedAt.toISOString() : null,
  createdAt: review.createdAt.toISOString(),
  flags: detectFlags(review.text),
})

// GET /admin/reviews — antrean (pending) atau riwayat (decided), dengan paginasi { items, total }
export async function listAdminReviews(req, res) {
  const { status, decision, q, mountainId, days, page, limit } = req.valid.query
  const filter = {}

  if (status === 'pending') {
    filter.status = 'pending'
    if (days) filter.createdAt = { $gte: daysAgo(days) }
  } else {
    filter.status = decision ?? { $in: ['approved', 'rejected'] }
    filter.moderatedAt = { $gte: daysAgo(days ?? HISTORY_DAYS) }
  }

  if (mountainId) {
    const mountain = await Mountain.findOne({ slug: mountainId }).select('_id').lean()
    if (!mountain) return res.json({ items: [], total: 0 })
    filter.mountain_id = mountain._id
  }

  // kata kunci dicari di isi ulasan, nama penulis, atau username penulis
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    const authors = await User.find({ $or: [{ name: pattern }, { username: pattern }] }).select('_id').lean()
    filter.$or = [{ text: pattern }, { user_id: { $in: authors.map((a) => a._id) } }]
  }

  // antrean: yang paling lama menunggu di atas (adil, urut datang); riwayat: keputusan terbaru di atas
  const sort = status === 'pending' ? { createdAt: 1, _id: 1 } : { moderatedAt: -1, _id: -1 }
  const { docs, total } = await paginate(Review, filter, { page, limit }, (query) =>
    query.sort(sort).populate('mountain_id', 'slug name').populate('user_id', 'name username'),
  )

  res.json({ items: docs.map((r) => toAdminReview(r, r.mountain_id, r.user_id)), total })
}

// PATCH /admin/reviews/:id — setujui, tolak (alasan wajib), atau urungkan ke pending
export async function moderateReview(req, res) {
  const { status, reason, note } = req.valid.body
  const review = await Review.findById(req.params.id)
  if (!review) throw new AppError('Ulasan tidak ditemukan', 'NOT_FOUND', 404)

  const before = review.status
  const sameDecision =
    before === status && (status !== 'rejected' || (review.rejectReason === reason && review.rejectNote === note))

  // Ulasan yang ditolak boleh ditulis ulang oleh penulisnya (aturan Fase 3). Kalau Admin lalu mengubah
  // keputusan lama itu menjadi approved/pending, penulis bisa punya dua ulasan aktif di satu gunung.
  if (before === 'rejected' && status !== 'rejected') {
    const other = await Review.exists({
      _id: { $ne: review._id },
      mountain_id: review.mountain_id,
      user_id: review.user_id,
      status: { $in: ['pending', 'approved'] },
    })
    if (other) throw new AppError('Penulis sudah punya ulasan lain yang aktif untuk gunung ini', 'ALREADY_REVIEWED', 409)
  }

  if (!sameDecision) {
    review.status = status
    review.rejectReason = status === 'rejected' ? reason : null
    review.rejectNote = status === 'rejected' ? note : ''
    // urungkan = kembali ke antrean seperti belum pernah diputuskan
    review.moderatedAt = status === 'pending' ? null : new Date()
    await review.save()

    // rating gunung hanya dari ulasan approved, jadi dihitung ulang bila approved terlibat
    if (before === 'approved' || status === 'approved') await recalcMountainRating(review.mountain_id)
  }

  const [mountain, author] = await Promise.all([
    Mountain.findById(review.mountain_id).select('slug name').lean(),
    User.findById(review.user_id).select('name username').lean(),
  ])

  // notifikasi hanya untuk keputusan baru; mengurungkan ke pending tidak mengirim apa pun
  if (!sameDecision && mountain) await notifyReviewDecision(review, mountain, REJECT_REASON_LABELS[review.rejectReason])

  res.json(toAdminReview(review, mountain, author))
}

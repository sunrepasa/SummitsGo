import mongoose from 'mongoose'
import Mountain from '../models/Mountain.js'
import Review from '../models/Review.js'
import { hiddenReviewAuthorIds } from './accountStatus.js'

// rating dan reviewCount gunung hanya dihitung dari ulasan yang sudah disetujui dan masih tampil
// di daftar publik (ulasan akun nonaktif dengan hideReviews tidak ikut).
// Dipanggil saat seed, saat admin menyetujui/menolak ulasan, dan saat akun dinonaktifkan/diaktifkan.
export async function recalcMountainRating(mountainId) {
  const id = new mongoose.Types.ObjectId(String(mountainId))
  const hidden = await hiddenReviewAuthorIds()
  const [stats] = await Review.aggregate([
    { $match: { mountain_id: id, status: 'approved', user_id: { $nin: hidden } } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])

  const rating = stats ? Math.round(stats.avg * 10) / 10 : 0 // satu angka di belakang koma, misal 4.7
  await Mountain.updateOne({ _id: id }, { $set: { rating, reviewCount: stats?.count ?? 0 } })
}

// semua gunung yang punya ulasan tayang dari penulis ini
export async function recalcRatingsForAuthor(userId) {
  const mountainIds = await Review.distinct('mountain_id', { user_id: userId, status: 'approved' })
  for (const mountainId of mountainIds) await recalcMountainRating(mountainId)
}

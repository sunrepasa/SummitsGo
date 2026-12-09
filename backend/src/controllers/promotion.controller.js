import mongoose from 'mongoose'
import Promotion from '../models/Promotion.js'
import { AppError } from '../utils/AppError.js'
import { LIVE_FILTER, MAX_ACTIVE_PROMOTIONS, toPublicPromotion } from '../utils/promotions.js'

// GET /promotions — slide yang tayang hari ini, urut sesuai susunan Admin
export async function listPromotions(req, res) {
  const slides = await Promotion.find(LIVE_FILTER()).sort({ order: 1, _id: 1 }).limit(MAX_ACTIVE_PROMOTIONS).lean()
  res.json(slides.map(toPublicPromotion))
}

// POST /promotions/:id/click — tanpa login; dipanggil frontend saat slide diklik (FR-017).
// Hanya slide yang sedang tayang yang dihitung; draf, terjadwal, atau berakhir dibalas 404.
// Penambahan memakai $inc, jadi klik yang datang bersamaan tidak saling menimpa.
export async function clickPromotion(req, res) {
  const notFound = () => new AppError('Slide tidak ditemukan', 'NOT_FOUND', 404)
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound()
  const { modifiedCount } = await Promotion.updateOne({ _id: req.params.id, ...LIVE_FILTER() }, { $inc: { clicks: 1 } })
  if (modifiedCount === 0) throw notFound()
  res.status(204).end()
}

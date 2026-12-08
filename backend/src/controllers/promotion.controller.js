import Promotion from '../models/Promotion.js'
import { LIVE_FILTER, MAX_ACTIVE_PROMOTIONS, toPublicPromotion } from '../utils/promotions.js'

// GET /promotions — slide yang tayang hari ini, urut sesuai susunan Admin
export async function listPromotions(req, res) {
  const slides = await Promotion.find(LIVE_FILTER()).sort({ order: 1, _id: 1 }).limit(MAX_ACTIVE_PROMOTIONS).lean()
  res.json(slides.map(toPublicPromotion))
}

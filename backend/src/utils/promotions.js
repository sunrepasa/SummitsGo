import { parseDay, toDateOnly, toDay } from './date.js'
import { publicPhotoUrl } from './photos.js'

// Maksimal 5 slide aktif di beranda (Revisi SRS, PROMOTION_SLOTS_FULL)
export const MAX_ACTIVE_PROMOTIONS = 5

// "Hari ini" menurut WIB sebagai Date 00:00 UTC, supaya bisa dibandingkan dengan startAt/endAt
export const todayDate = () => parseDay(toDateOnly(new Date()))

// Slide yang sudah ditayangkan dan belum berakhir (tayang atau terjadwal) memakai satu slot
export const ACTIVE_FILTER = () => ({ published: true, $or: [{ endAt: null }, { endAt: { $gte: todayDate() } }] })

// Slide yang tampil di beranda hari ini
export const LIVE_FILTER = () => {
  const today = todayDate()
  return {
    published: true,
    $and: [{ $or: [{ startAt: null }, { startAt: { $lte: today } }] }, { $or: [{ endAt: null }, { endAt: { $gte: today } }] }],
  }
}

// draft | scheduled | ended | live
export function promotionStatus(p, today = toDateOnly(new Date())) {
  if (!p.published) return 'draft'
  if (p.endAt && toDay(p.endAt) < today) return 'ended'
  if (p.startAt && toDay(p.startAt) > today) return 'scheduled'
  return 'live'
}

const imageUrl = (url) => (url ? publicPhotoUrl(url) : null)

// Bentuk slide untuk beranda (GET /promotions)
export const toPublicPromotion = (p) => ({
  id: String(p._id),
  mode: p.mode,
  type: p.type,
  eyebrow: p.eyebrow ?? null,
  title: p.title ?? null,
  cta: p.cta ?? null,
  bg: p.bg ?? null,
  image: imageUrl(p.image),
  focus: p.focus ?? 'center',
  imageDesktop: imageUrl(p.imageDesktop),
  imageMobile: imageUrl(p.imageMobile),
  alt: p.alt ?? null,
  to: p.to,
  external: Boolean(p.external),
})

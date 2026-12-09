import mongoose from 'mongoose'
import Promotion from '../models/Promotion.js'
import { AppError } from '../utils/AppError.js'
import { parseDay, toDateOnly, toDay } from '../utils/date.js'
import { deletePhotoFiles, savePhoto } from '../utils/photos.js'
import { ACTIVE_FILTER, MAX_ACTIVE_PROMOTIONS, promotionStatus, toPublicPromotion } from '../utils/promotions.js'

// H6. Promosi Beranda

const iso = (date) => (date ? new Date(date).toISOString() : null)
const notFound = () => new AppError('Slide tidak ditemukan', 'NOT_FOUND', 404)
const invalid = (message) => new AppError(message, 'VALIDATION_ERROR', 400)

async function findPromotion(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound()
  const promotion = await Promotion.findById(id)
  if (!promotion) throw notFound()
  return promotion
}

function toAdminPromotion(p, today) {
  return {
    ...toPublicPromotion(p),
    order: p.order,
    published: p.published,
    status: promotionStatus(p, today),
    // slide lama (sebelum Fase 9d) belum punya field clicks
    clicks: p.clicks ?? 0,
    startAt: toDay(p.startAt),
    endAt: toDay(p.endAt),
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
  }
}

// slide yang ditayangkan dan belum berakhir memakai slot; maksimal 5
async function assertSlotAvailable(exceptId = null) {
  const filter = ACTIVE_FILTER()
  if (exceptId) filter._id = { $ne: exceptId }
  if ((await Promotion.countDocuments(filter)) >= MAX_ACTIVE_PROMOTIONS) {
    throw new AppError(`Maksimal ${MAX_ACTIVE_PROMOTIONS} slide aktif. Jadikan draf slide lain dulu.`, 'PROMOTION_SLOTS_FULL', 409)
  }
}

const usesSlot = (published, endAt) => published && (!endAt || toDay(endAt) >= toDateOnly(new Date()))

function parseDates({ startAt, endAt }) {
  const start = startAt ? parseDay(startAt) : null
  const end = endAt ? parseDay(endAt) : null
  if (startAt && !start) throw invalid('Tanggal mulai tidak valid')
  if (endAt && !end) throw invalid('Tanggal selesai tidak valid')
  return { startAt: start, endAt: end }
}

// Isi slide dari body; field milik mode lain dikosongkan supaya data tidak bercampur
function slideFields(body, dates) {
  const text = body.mode === 'text'
  return {
    mode: body.mode,
    type: body.type,
    eyebrow: text ? (body.eyebrow ?? null) : null,
    title: text ? body.title : null,
    cta: text ? body.cta : null,
    bg: text ? body.bg : null,
    focus: body.focus,
    alt: text ? null : body.alt,
    to: body.to,
    external: body.type === 'sponsor',
    published: body.published,
    ...dates,
  }
}

const fileOf = (req, field) => req.files?.[field]?.[0] ?? null

// Simpan gambar yang dikirim. Bila salah satu ditolak (bukan JPG/PNG/WEBP), gambar yang sudah tersimpan dihapus lagi.
async function saveImages(req, fields) {
  const saved = {}
  try {
    for (const field of fields) {
      const file = fileOf(req, field)
      if (file) saved[field] = await savePhoto(file)
    }
  } catch (err) {
    await deletePhotoFiles(Object.values(saved))
    throw err
  }
  return saved
}

const IMAGE_KEYS = ['image', 'imageDesktop', 'imageMobile']
const imagesOf = (p) => IMAGE_KEYS.map((key) => p[key]).filter(Boolean)

async function listResponse() {
  const today = toDateOnly(new Date())
  const slides = await Promotion.find().sort({ order: 1, _id: 1 }).lean()
  const items = slides.map((p) => toAdminPromotion(p, today))
  const counts = { live: 0, scheduled: 0, ended: 0, draft: 0 }
  for (const item of items) counts[item.status]++
  return { items, total: items.length, counts }
}

// GET /admin/promotions — semua slide berikut hitungan status
export async function listAdminPromotions(req, res) {
  res.json(await listResponse())
}

// POST /admin/promotions — slide baru ditaruh paling akhir
export async function createPromotion(req, res) {
  const body = req.valid.body
  const fields = slideFields(body, parseDates(body))
  if (body.mode === 'image') {
    if (!fileOf(req, 'imageDesktop')) throw invalid('Unggah gambar desktop (field imageDesktop)')
    if (!fileOf(req, 'imageMobile')) throw invalid('Unggah gambar mobile (field imageMobile)')
  }
  if (usesSlot(fields.published, fields.endAt)) await assertSlotAvailable()

  const images = await saveImages(req, body.mode === 'text' ? ['image'] : ['imageDesktop', 'imageMobile'])
  const last = await Promotion.findOne().sort({ order: -1 }).select('order').lean()
  try {
    const promotion = await Promotion.create({ ...fields, ...images, order: last ? last.order + 1 : 0 })
    res.status(201).json(toAdminPromotion(promotion.toObject(), toDateOnly(new Date())))
  } catch (err) {
    await deletePhotoFiles(Object.values(images))
    throw err
  }
}

// PUT /admin/promotions/:id — ganti isi slide. Gambar yang tidak dikirim ulang tetap dipakai,
// kecuali mode berganti atau removeImage: true (mode text).
export async function updatePromotion(req, res) {
  const promotion = await findPromotion(req.params.id)
  const body = req.valid.body
  const fields = slideFields(body, parseDates(body))
  const sameMode = promotion.mode === body.mode

  const keep = {
    image: body.mode === 'text' && sameMode && !body.removeImage ? promotion.image : null,
    imageDesktop: body.mode === 'image' && sameMode ? promotion.imageDesktop : null,
    imageMobile: body.mode === 'image' && sameMode ? promotion.imageMobile : null,
  }
  if (body.mode === 'image') {
    if (!keep.imageDesktop && !fileOf(req, 'imageDesktop')) throw invalid('Unggah gambar desktop (field imageDesktop)')
    if (!keep.imageMobile && !fileOf(req, 'imageMobile')) throw invalid('Unggah gambar mobile (field imageMobile)')
  }
  if (usesSlot(fields.published, fields.endAt) && !usesSlot(promotion.published, promotion.endAt)) {
    await assertSlotAvailable(promotion._id)
  }

  const saved = await saveImages(req, body.mode === 'text' ? ['image'] : ['imageDesktop', 'imageMobile'])
  const before = imagesOf(promotion)
  Object.assign(promotion, fields, keep, saved)
  try {
    await promotion.save()
  } catch (err) {
    await deletePhotoFiles(Object.values(saved))
    throw err
  }
  const now = new Set(imagesOf(promotion))
  await deletePhotoFiles(before.filter((url) => !now.has(url)))
  res.json(toAdminPromotion(promotion.toObject(), toDateOnly(new Date())))
}

// PATCH /admin/promotions/:id/publish — tayangkan atau jadikan draf
export async function setPromotionPublished(req, res) {
  const promotion = await findPromotion(req.params.id)
  const { published } = req.valid.body
  if (usesSlot(published, promotion.endAt) && !usesSlot(promotion.published, promotion.endAt)) {
    await assertSlotAvailable(promotion._id)
  }
  promotion.published = published
  await promotion.save()
  res.json(toAdminPromotion(promotion.toObject(), toDateOnly(new Date())))
}

// PUT /admin/promotions/order — ids berisi semua slide, masing-masing tepat sekali, sesuai urutan baru
export async function reorderPromotions(req, res) {
  const { ids } = req.valid.body
  const existing = (await Promotion.find().select('_id').lean()).map((p) => String(p._id))
  const unique = new Set(ids)
  if (unique.size !== ids.length || ids.length !== existing.length || !existing.every((id) => unique.has(id))) {
    throw invalid('Urutan harus berisi semua slide, masing-masing tepat satu kali')
  }
  await Promotion.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })))
  res.json(await listResponse())
}

// DELETE /admin/promotions/:id — hapus slide beserta berkas gambarnya
export async function deletePromotion(req, res) {
  const promotion = await findPromotion(req.params.id)
  await Promotion.deleteOne({ _id: promotion._id })
  await deletePhotoFiles(imagesOf(promotion))
  res.json({ message: 'Slide dihapus' })
}

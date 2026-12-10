import mongoose from 'mongoose'
import Checklist from '../models/Checklist.js'
import Logbook from '../models/Logbook.js'
import Mountain from '../models/Mountain.js'
import Review from '../models/Review.js'
import Route from '../models/Route.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { parseGpx } from '../utils/gpx.js'
import { notifyMountainStatus } from '../utils/notify.js'
import { deletePhotoFiles, ownPhotoPath, photosOfKind, publicPhotoUrl, savePhoto } from '../utils/photos.js'
import { escapeRegex } from '../utils/pagination.js'
import { VOLCANO_LABELS } from '../utils/schemas.js'

// H1. Gunung dan Jalur. Endpoint tulis memakai path lama /mountains dan /routes (SRS 3.3-H baris
// bertanda *), sedangkan daftar lengkap dan pratinjau GPX ada di /admin.

const COLLATION = { locale: 'id', strength: 2 }
const iso = (date) => (date ? new Date(date).toISOString() : null)
const mountainNotFound = () => new AppError('Gunung tidak ditemukan', 'NOT_FOUND', 404)
const routeNotFound = () => new AppError('Jalur tidak ditemukan', 'NOT_FOUND', 404)

// Admin boleh membuka gunung yang diarsipkan (endpoint publik tidak)
async function findAnyMountain(slug) {
  const mountain = await Mountain.findOne({ slug: String(slug).toLowerCase() })
  if (!mountain) throw mountainNotFound()
  return mountain
}

async function findRoute(id) {
  if (!mongoose.isValidObjectId(id)) throw routeNotFound()
  const route = await Route.findById(id)
  if (!route) throw routeNotFound()
  return route
}

// "Gunung Batur" → "batur", sama dengan slug data seed. Slug dibuat sekali saat gunung ditambahkan
// dan tidak ikut berubah saat nama diganti, karena dipakai di URL, logbook, dan checklist.
const slugFromName = (name) =>
  name
    .replace(/^gunung\s+/i, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)

// ---------------- bentuk data ----------------

// "?? []" untuk dokumen lama yang belum punya field ini (lean tidak mengisi default skema)
const checkpointOf = (route, type, name) =>
  (route.checkpoints ?? []).find((c) => c.type === type && (name === undefined || c.name === name))
const coordOf = (checkpoint) => ({ lat: checkpoint?.lat ?? null, lng: checkpoint?.lng ?? null })

// Bentuk jalur untuk Admin: sama dengan body PUT /routes/:routeId, ditambah id dan info peta.
// Koordinat basecamp, pos, dan puncak disimpan di checkpoints (dipakai peta jalur publik).
function toAdminRoute(route) {
  const basecamp = route.basecamp
  return {
    id: String(route._id),
    name: route.name,
    difficulty: route.difficulty,
    duration: route.duration ?? null,
    description: route.description ?? '',
    basecamp: basecamp
      ? {
          name: basecamp.name ?? null,
          price: basecamp.price ?? null,
          address: basecamp.address ?? null,
          mapsUrl: basecamp.mapsUrl ?? null,
          whatsapp: basecamp.whatsapp ?? null,
          phone: basecamp.phone ?? null,
          ...coordOf(checkpointOf(route, 'basecamp')),
        }
      : null,
    summit: { name: route.summitName ?? 'Puncak', ...coordOf(checkpointOf(route, 'summit')) },
    posts: (route.posts ?? []).map((p) => ({
      name: p.name,
      distance: p.distance ?? null,
      duration: p.duration ?? null,
      facilities: p.facilities ?? [],
      dangerNote: p.dangerNote ?? null,
      ...coordOf(checkpointOf(route, 'post', p.name)),
    })),
    mapAvailable: (route.path ?? []).length >= 2,
    pathPointCount: (route.path ?? []).length,
  }
}

// Data yang belum diisi (aturan sama dengan mockup Kelola Gunung). Dihitung saat dibaca, tidak disimpan.
function missingOf(mountain, routes) {
  const general = []
  if (!mountain.cover) general.push('cover')
  if (!mountain.hikingInfo?.registration) general.push('registration')
  if (!mountain.hikingInfo?.officialLink?.url) general.push('officialLink')
  if (!(mountain.emergency ?? []).some((e) => e.phone)) general.push('emergency')
  if (!mountain.weather?.adm4) general.push('weather')
  if (!routes.length) general.push('routes')

  const perRoute = routes
    .map((r) => {
      const items = []
      if (!r.basecamp?.name) items.push('basecamp')
      if (r.basecamp?.price == null) items.push('price')
      if (!r.basecamp?.whatsapp && !r.basecamp?.phone) items.push('basecampContact')
      if (!r.posts.length) items.push('posts')
      if (!r.mapAvailable) items.push('map')
      return { routeId: r.id, name: r.name, items }
    })
    .filter((r) => r.items.length)

  return { general, routes: perRoute, count: general.length + perRoute.reduce((n, r) => n + r.items.length, 0) }
}

function toAdminMountain(mountain, routes, usage) {
  const adminRoutes = routes.map(toAdminRoute)
  return {
    id: mountain.slug,
    name: mountain.name,
    location: mountain.location,
    province: mountain.province,
    elevation: mountain.elevation,
    difficulty: mountain.difficulty,
    status: mountain.status,
    description: mountain.description ?? '',
    estimate: mountain.estimate ?? null,
    cover: mountain.cover ? publicPhotoUrl(mountain.cover) : null,
    volcano: mountain.volcano ?? null,
    hikingInfo: mountain.hikingInfo ?? null,
    weather: mountain.weather?.adm4 ? { adm4: mountain.weather.adm4, place: mountain.weather.place ?? null } : null,
    emergency: (mountain.emergency ?? []).map((e) => ({ type: e.type, name: e.name ?? null, phone: e.phone ?? null })),
    rating: mountain.rating,
    reviewCount: mountain.reviewCount,
    archivedAt: iso(mountain.archivedAt),
    updatedAt: iso(mountain.updatedAt),
    routes: adminRoutes,
    // jumlah data pengguna yang merujuk gunung ini; bila ada, gunung tidak boleh dihapus permanen
    usage,
    missing: missingOf(mountain, adminRoutes),
  }
}

async function usageOf(mountainIds) {
  const count = (model) => model.aggregate([{ $match: { mountain_id: { $in: mountainIds } } }, { $group: { _id: '$mountain_id', n: { $sum: 1 } } }])
  const [logbooks, checklists, reviews] = await Promise.all([count(Logbook), count(Checklist), count(Review)])
  const map = (rows) => new Map(rows.map((r) => [String(r._id), r.n]))
  const [l, c, r] = [map(logbooks), map(checklists), map(reviews)]
  return (id) => ({ logbooks: l.get(String(id)) ?? 0, checklists: c.get(String(id)) ?? 0, reviews: r.get(String(id)) ?? 0 })
}

async function adminMountainOf(mountain) {
  const [routes, usage] = await Promise.all([Route.find({ mountain_id: mountain._id }).sort({ _id: 1 }).lean(), usageOf([mountain._id])])
  return toAdminMountain(mountain, routes, usage(mountain._id))
}

// ---------------- GET /admin/mountains ----------------

export async function listAdminMountains(req, res) {
  const { q, status, archived, page, limit } = req.valid.query
  const filter = { archivedAt: archived === 'true' ? { $ne: null } : null }
  if (status) filter.status = status
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    filter.$or = [{ name: pattern }, { location: pattern }, { province: pattern }]
  }

  const [total, mountains] = await Promise.all([
    Mountain.countDocuments(filter),
    Mountain.find(filter)
      .sort(archived === 'true' ? { archivedAt: -1, _id: 1 } : { name: 1, _id: 1 })
      .collation(COLLATION)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  const ids = mountains.map((m) => m._id)
  const [routes, usage] = await Promise.all([Route.find({ mountain_id: { $in: ids } }).sort({ _id: 1 }).lean(), usageOf(ids)])

  const items = mountains.map((m) =>
    toAdminMountain(
      m,
      routes.filter((r) => String(r.mountain_id) === String(m._id)),
      usage(m._id),
    ),
  )
  res.json({ items, total })
}

// ---------------- gunung ----------------

// label gunung api diturunkan dari level, supaya keduanya tidak pernah bertentangan
const volcanoOf = (volcano) => (volcano ? { ...volcano, label: VOLCANO_LABELS[volcano.level] } : null)

const EMERGENCY_TITLES = { sar: 'SAR setempat', clinic: 'Klinik terdekat' }
const emergencyOf = (list) => list.map((e) => ({ ...e, title: EMERGENCY_TITLES[e.type] }))

const mountainFields = (body) => ({
  name: body.name,
  location: body.location,
  province: body.province,
  elevation: body.elevation,
  difficulty: body.difficulty,
  status: body.status,
  description: body.description,
  estimate: body.estimate,
  cover: body.cover,
  volcano: volcanoOf(body.volcano),
  hikingInfo: body.hikingInfo,
  emergency: emergencyOf(body.emergency),
  weather: body.weather ? { adm4: body.weather.adm4, place: body.weather.place ?? null } : null,
})

const COVER_KIND = 'mountain-cover'
// unggahan yang belum dipakai dalam rentang ini dianggap batal (form ditutup, atau foto diganti sebelum disimpan)
export const ORPHAN_COVER_AGE_MS = 6 * 60 * 60 * 1000

// Foto sampul diunggah sebelum form disimpan, jadi foto yang diganti atau dibatalkan di form tertinggal
// di database. Setiap unggahan baru membersihkan sampul lama yang tidak dipakai gunung mana pun.
export async function sweepUnusedCovers(now = Date.now()) {
  const candidates = await photosOfKind(COVER_KIND, new Date(now - ORPHAN_COVER_AGE_MS))
  if (!candidates.length) return 0
  const used = new Set((await Mountain.find({ cover: { $in: candidates } }, 'cover').lean()).map((m) => m.cover))
  const unused = candidates.filter((url) => !used.has(url))
  await deletePhotoFiles(unused)
  return unused.length
}

// POST /admin/mountains/cover — unggah foto sampul (field "photo"). Hanya menyimpan fotonya dan
// mengembalikan URL-nya; gunung baru memakainya setelah form disimpan.
export async function uploadMountainCover(req, res) {
  if (!req.file) throw new AppError('Pilih foto yang akan diunggah', 'VALIDATION_ERROR', 400)
  const url = await savePhoto(req.file, { kind: COVER_KIND })
  await sweepUnusedCovers()
  res.status(201).json({ url: publicPhotoUrl(url) })
}

const nameTaken = () => new AppError('Gunung dengan nama ini sudah ada', 'MOUNTAIN_NAME_TAKEN', 409)

// POST /mountains — slug dibuat dari nama; nama yang menghasilkan slug sama dianggap gunung yang sama
export async function createMountain(req, res) {
  const body = req.valid.body
  const slug = slugFromName(body.name)
  if (!slug) throw new AppError('Nama gunung harus memuat huruf atau angka', 'VALIDATION_ERROR', 400)
  if (await Mountain.exists({ slug })) throw nameTaken()

  let mountain
  try {
    mountain = await Mountain.create({ slug, ...mountainFields(body) })
  } catch (err) {
    if (err.code === 11000) throw nameTaken() // dua permintaan bersamaan dengan nama yang sama
    throw err
  }
  res.status(201).json(await adminMountainOf(mountain))
}

// PUT /mountains/:id — mengganti semua isian gunung (slug tetap). Perubahan status ikut memberi tahu pengguna.
export async function updateMountain(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  const before = mountain.status
  const oldCover = mountain.cover
  mountain.set(mountainFields(req.valid.body))
  await mountain.save()
  // foto sampul unggahan yang diganti/dihapus tidak dipakai lagi di mana pun
  if (oldCover !== mountain.cover && ownPhotoPath(oldCover)) await deletePhotoFiles([oldCover])
  if (mountain.status !== before && !mountain.archivedAt) await notifyMountainStatus(mountain)
  res.json(await adminMountainOf(mountain))
}

// PATCH /mountains/:id/status — notifikasi hanya bila status benar-benar berubah. Gunung arsip
// tidak tampil ke pengunjung, jadi perubahan statusnya tidak diberitahukan.
export async function setMountainStatus(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  const { status } = req.valid.body
  if (mountain.status !== status) {
    mountain.status = status
    await mountain.save()
    if (!mountain.archivedAt) await notifyMountainStatus(mountain)
  }
  res.json(await adminMountainOf(mountain))
}

// POST /mountains/:id/archive — data logbook, checklist, dan ulasan pengguna tetap utuh
export async function archiveMountain(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  if (!mountain.archivedAt) {
    mountain.archivedAt = new Date()
    await mountain.save()
  }
  res.json(await adminMountainOf(mountain))
}

// POST /mountains/:id/restore
export async function restoreMountain(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  if (mountain.archivedAt) {
    mountain.archivedAt = null
    await mountain.save()
  }
  res.json(await adminMountainOf(mountain))
}

// DELETE /mountains/:id — hanya untuk gunung yang belum pernah dipakai (Revisi SRS catatan 7)
export async function deleteMountain(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  const usage = (await usageOf([mountain._id]))(mountain._id)
  if (usage.logbooks || usage.checklists || usage.reviews) {
    throw new AppError('Gunung ini sudah dipakai pengguna. Arsipkan saja supaya tidak tampil ke pengunjung.', 'MOUNTAIN_IN_USE', 409, { usage })
  }

  await Promise.all([
    Route.deleteMany({ mountain_id: mountain._id }),
    User.updateMany({ savedMountains: mountain._id }, { $pull: { savedMountains: mountain._id } }),
  ])
  await mountain.deleteOne()
  if (ownPhotoPath(mountain.cover)) await deletePhotoFiles([mountain.cover])
  res.json({ message: 'Gunung dihapus permanen' })
}

// ---------------- jalur ----------------

// Koordinat dari body diubah menjadi checkpoints; titik tanpa koordinat tidak dicatat di peta
function routeFields(body) {
  const checkpoints = []
  const add = (type, name, point) => {
    if (point?.lat != null) checkpoints.push({ type, name, lat: point.lat, lng: point.lng })
  }
  add('basecamp', body.basecamp?.name ?? 'Basecamp', body.basecamp)
  body.posts.forEach((p) => add('post', p.name, p))
  add('summit', body.summit.name, body.summit)

  const fields = {
    name: body.name,
    difficulty: body.difficulty,
    duration: body.duration,
    description: body.description,
    basecamp: body.basecamp
      ? {
          name: body.basecamp.name,
          price: body.basecamp.price,
          address: body.basecamp.address,
          mapsUrl: body.basecamp.mapsUrl,
          whatsapp: body.basecamp.whatsapp,
          phone: body.basecamp.phone,
        }
      : null,
    posts: body.posts.map(({ lat, lng, ...post }) => post),
    summitName: body.summit.name,
    checkpoints,
  }
  // path tidak dikirim = garis lama dipertahankan (edit teks jalur tidak perlu mengirim ulang ribuan titik)
  if (body.path !== undefined) fields.path = body.path ?? []
  return fields
}

const routeNameTaken = () => new AppError('Nama jalur sudah dipakai di gunung ini', 'VALIDATION_ERROR', 400)

function uniquePostNames(body) {
  const names = body.posts.map((p) => p.name.toLowerCase())
  if (new Set(names).size !== names.length) {
    throw new AppError('Nama pos dalam satu jalur tidak boleh sama', 'VALIDATION_ERROR', 400)
  }
}

// "terakhir diperbarui" gunung ikut berubah saat jalurnya berubah
const touchMountain = (mountainId) => Mountain.updateOne({ _id: mountainId }, { $currentDate: { updatedAt: true } })

// POST /mountains/:id/routes
export async function createRoute(req, res) {
  const mountain = await findAnyMountain(req.params.id)
  const body = req.valid.body
  uniquePostNames(body)
  if (await Route.exists({ mountain_id: mountain._id, name: body.name })) throw routeNameTaken()

  let route
  try {
    route = await Route.create({ mountain_id: mountain._id, ...routeFields(body) })
  } catch (err) {
    if (err.code === 11000) throw routeNameTaken()
    throw err
  }
  await touchMountain(mountain._id)
  res.status(201).json(toAdminRoute(route))
}

// PUT /routes/:routeId — logbook, checklist, dan ulasan menyimpan nama jalur sebagai teks,
// jadi bila nama jalur diganti, rujukan lama ikut diganti supaya tetap cocok.
export async function updateRoute(req, res) {
  const route = await findRoute(req.params.routeId)
  const body = req.valid.body
  uniquePostNames(body)
  const oldName = route.name
  if (body.name !== oldName && (await Route.exists({ mountain_id: route.mountain_id, name: body.name }))) throw routeNameTaken()

  route.set(routeFields(body))
  await route.save()

  if (route.name !== oldName) {
    const rename = { mountain_id: route.mountain_id, route: oldName }
    await Promise.all([
      Logbook.updateMany(rename, { $set: { route: route.name } }),
      Checklist.updateMany(rename, { $set: { route: route.name } }),
      Review.updateMany(rename, { $set: { route: route.name } }),
    ])
  }
  await touchMountain(route.mountain_id)
  res.json(toAdminRoute(route))
}

// DELETE /routes/:routeId — riwayat pengguna menyimpan nama jalur sebagai teks, jadi tetap terbaca
export async function deleteRoute(req, res) {
  const route = await findRoute(req.params.routeId)
  await route.deleteOne()
  await touchMountain(route.mountain_id)
  res.json({ message: 'Jalur dihapus' })
}

// POST /admin/routes/gpx-preview — multipart, field "file"; tidak menyimpan apa pun
export async function previewGpx(req, res) {
  if (!req.file) throw new AppError('Pilih berkas GPX', 'VALIDATION_ERROR', 400)
  if (!/\.gpx$/i.test(req.file.originalname ?? '')) throw new AppError('Berkas harus berformat .gpx', 'VALIDATION_ERROR', 400)
  res.json({ fileName: req.file.originalname, ...parseGpx(req.file.buffer) })
}

// Untuk dashboard (H8): jumlah gunung tidak diarsipkan yang datanya belum lengkap, dengan aturan
// "missing" yang sama seperti daftar Admin di atas.
export async function countIncompleteMountains() {
  const mountains = await Mountain.find({ archivedAt: null }).lean()
  const routes = await Route.find({ mountain_id: { $in: mountains.map((m) => m._id) } }).lean()
  return mountains.filter((m) => {
    const own = routes.filter((r) => String(r.mountain_id) === String(m._id)).map(toAdminRoute)
    return missingOf(m, own).count > 0
  }).length
}

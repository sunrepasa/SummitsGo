import { Router } from 'express'
import {
  getMountain,
  getMountainRoutes,
  getMountainWeather,
  listMountains,
  listProvinces,
  recommendedMountains,
} from '../controllers/mountain.controller.js'
import {
  archiveMountain,
  createMountain,
  createRoute,
  deleteMountain,
  restoreMountain,
  setMountainStatus,
  updateMountain,
} from '../controllers/adminMountain.controller.js'
import { createReview, listReviews } from '../controllers/review.controller.js'
import { auth } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { validate } from '../middleware/validate.js'
import {
  mountainBodySchema,
  mountainListQuerySchema,
  mountainStatusSchema,
  reviewCreateSchema,
  routeBodySchema,
} from '../utils/schemas.js'

const router = Router()

// semua GET tanpa token (akses tamu). /provinces dan /recommended harus di atas /:id
router.get('/', validate(mountainListQuerySchema, 'query'), listMountains)
router.get('/provinces', listProvinces)
router.get('/recommended', recommendedMountains)
router.get('/:id', getMountain)
router.get('/:id/routes', getMountainRoutes)
router.get('/:id/weather', getMountainWeather)

// ulasan: membaca boleh tamu, menulis wajib login (auth dijalankan sebelum validasi agar tamu dapat 401, bukan 400)
router.get('/:id/reviews', listReviews)
router.post('/:id/reviews', auth, validate(reviewCreateSchema), createReview)

// H1. Kelola gunung dan jalur (khusus Admin). Path mengikuti SRS 3.3-H; auth dan requireAdmin
// dijalankan sebelum validasi supaya tamu dapat 401 dan pengguna biasa 403, bukan 400.
const admin = [auth, requireAdmin]
router.post('/', ...admin, validate(mountainBodySchema), createMountain)
router.put('/:id', ...admin, validate(mountainBodySchema), updateMountain)
router.patch('/:id/status', ...admin, validate(mountainStatusSchema), setMountainStatus)
router.post('/:id/archive', ...admin, archiveMountain)
router.post('/:id/restore', ...admin, restoreMountain)
router.delete('/:id', ...admin, deleteMountain)
router.post('/:id/routes', ...admin, validate(routeBodySchema), createRoute)

export default router

import { Router } from 'express'
import { deleteRoute, updateRoute } from '../controllers/adminMountain.controller.js'
import { auth } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { validate } from '../middleware/validate.js'
import { routeBodySchema } from '../utils/schemas.js'

// H1. Ubah dan hapus jalur (khusus Admin). :routeId = id jalur dari GET /admin/mountains
const router = Router()

router.use(auth, requireAdmin)
router.put('/:routeId', validate(routeBodySchema), updateRoute)
router.delete('/:routeId', deleteRoute)

export default router

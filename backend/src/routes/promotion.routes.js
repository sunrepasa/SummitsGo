import { Router } from 'express'
import { listPromotions } from '../controllers/promotion.controller.js'

const router = Router()

// publik (tanpa login): slide beranda yang tayang hari ini
router.get('/', listPromotions)

export default router

import { Router } from 'express'
import { clickPromotion, listPromotions } from '../controllers/promotion.controller.js'

const router = Router()

// publik (tanpa login): slide beranda yang tayang hari ini
router.get('/', listPromotions)
router.post('/:id/click', clickPromotion)

export default router

import { Router } from 'express'
import { listAffiliateLinks } from '../controllers/affiliate.controller.js'

const router = Router()

// publik (tanpa login): tautan toko mitra untuk Rekomendasi Barang
router.get('/', listAffiliateLinks)

export default router

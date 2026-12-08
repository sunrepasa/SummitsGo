import { Router } from 'express'
import { checkout, listPlans, myBilling, myPayments, webhook } from '../controllers/billing.controller.js'
import { auth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { checkoutSchema } from '../utils/schemas.js'

const router = Router()

router.get('/plans', listPlans)
router.get('/me', auth, myBilling)
router.post('/checkout', auth, validate(checkoutSchema), checkout)
// tanpa auth: dipanggil server Midtrans, keasliannya diperiksa lewat signature
router.post('/webhook', webhook)
router.get('/payments', auth, myPayments)

export default router

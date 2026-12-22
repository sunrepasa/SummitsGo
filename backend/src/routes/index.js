import { Router } from 'express'
import mongoose from 'mongoose'
import authRoutes from './auth.routes.js'
import userRoutes from './user.routes.js'
import mountainRoutes from './mountain.routes.js'
import publicRoutes from './public.routes.js'
import promotionRoutes from './promotion.routes.js'
import logbookRoutes from './logbook.routes.js'
import checklistRoutes from './checklist.routes.js'
import { inviteLinkRoutes, invitationRoutes, templateRoutes } from './invitation.routes.js'
import notificationRoutes from './notification.routes.js'
import adminRoutes from './admin.routes.js'
import routeRoutes from './route.routes.js'
import billingRoutes from './billing.routes.js'
import affiliateRoutes from './affiliate.routes.js'
import photoRoutes from './photo.routes.js'
import cronRoutes from './cron.routes.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/users', userRoutes)
router.use('/mountains', mountainRoutes)
router.use('/routes', routeRoutes)
router.use('/logbooks', logbookRoutes)
router.use('/checklists', checklistRoutes)
router.use('/checklist-templates', templateRoutes)
router.use('/invitations', invitationRoutes)
router.use('/invites', inviteLinkRoutes)
router.use('/notifications', notificationRoutes)
router.use('/public', publicRoutes)
router.use('/promotions', promotionRoutes)
router.use('/billing', billingRoutes)
router.use('/affiliate-links', affiliateRoutes)
router.use('/photos', photoRoutes)
router.use('/admin', adminRoutes)
router.use('/cron', cronRoutes)

// status database dicek dengan ping sungguhan (bukan sekadar status soket, yang di serverless bisa
// sesaat "disconnected" padahal driver langsung menyambung ulang)
router.get('/health', async (req, res) => {
  let connected = false
  try {
    await Promise.race([
      mongoose.connection.db?.admin().ping() ?? Promise.reject(new Error('belum tersambung')),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
    ])
    connected = true
  } catch {
    connected = false
  }
  res.json({ status: 'ok', database: connected ? 'connected' : 'disconnected', time: new Date().toISOString() })
})

export default router

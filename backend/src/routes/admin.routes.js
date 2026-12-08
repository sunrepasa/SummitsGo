import { Router } from 'express'
import {
  getPublicEntryAdmin,
  getPublicProfileAdmin,
  hidePublicEntry,
  hidePublicProfile,
  listPublicEntries,
  listPublicProfiles,
  showPublicEntry,
  showPublicProfile,
} from '../controllers/adminPublic.controller.js'
import { listAdminReviews, moderateReview } from '../controllers/adminReview.controller.js'
import { disableUser, enableUser, getAdminUser, listAdminUsers, warnUser } from '../controllers/adminUser.controller.js'
import { auth } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { validate } from '../middleware/validate.js'
import {
  accountDisableSchema,
  accountWarningSchema,
  adminPublicListQuerySchema,
  adminReviewListQuerySchema,
  adminUserListQuerySchema,
  contentHideSchema,
  reviewModerationSchema,
} from '../utils/schemas.js'

const router = Router()

// Semua endpoint /admin/*: tanpa token 401, token pengguna biasa 403 (Revisi SRS 3.3-H).
// Dipasang sekali di sini supaya tidak ada endpoint Admin yang lupa dilindungi.
router.use(auth, requireAdmin)

// H2. Moderasi Review
router.get('/reviews', validate(adminReviewListQuerySchema, 'query'), listAdminReviews)
router.patch('/reviews/:id', validate(reviewModerationSchema), moderateReview)

// H3. Kelola User
router.get('/users', validate(adminUserListQuerySchema, 'query'), listAdminUsers)
router.get('/users/:id', getAdminUser)
router.post('/users/:id/warnings', validate(accountWarningSchema), warnUser)
router.post('/users/:id/disable', validate(accountDisableSchema), disableUser)
router.post('/users/:id/enable', enableUser)

// H4. Entri dan Profil Publik
router.get('/public/entries', validate(adminPublicListQuerySchema, 'query'), listPublicEntries)
router.get('/public/entries/:id', getPublicEntryAdmin)
router.post('/public/entries/:id/hide', validate(contentHideSchema), hidePublicEntry)
router.post('/public/entries/:id/show', showPublicEntry)
router.get('/public/profiles', validate(adminPublicListQuerySchema, 'query'), listPublicProfiles)
router.get('/public/profiles/:userId', getPublicProfileAdmin)
router.post('/public/profiles/:userId/hide', validate(contentHideSchema), hidePublicProfile)
router.post('/public/profiles/:userId/show', showPublicProfile)

export default router

import { Router } from 'express'
import {
  countRecipients,
  getAnnouncement,
  listAnnouncements,
  sendAnnouncement,
  withdrawAnnouncement,
} from '../controllers/adminAnnouncement.controller.js'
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
import { listAdminMountains, previewGpx, uploadMountainCover } from '../controllers/adminMountain.controller.js'
import { getRegions, previewWeather } from '../controllers/adminWeather.controller.js'
import {
  createAdminTemplate,
  deleteAdminTemplate,
  duplicateAdminTemplate,
  listAdminTemplates,
  setTemplateVisibility,
  updateAdminTemplate,
} from '../controllers/adminTemplate.controller.js'
import {
  createPromotion,
  deletePromotion,
  listAdminPromotions,
  reorderPromotions,
  setPromotionPublished,
  updatePromotion,
} from '../controllers/adminPromotion.controller.js'
import { listAdminPayments, setUserPro, syncAdminPayment } from '../controllers/adminPayment.controller.js'
import { getMountainReport, getStats } from '../controllers/adminStats.controller.js'
import { listAdminReviews, moderateReview } from '../controllers/adminReview.controller.js'
import { disableUser, enableUser, getAdminUser, listAdminUsers, revokeWarning, warnUser } from '../controllers/adminUser.controller.js'
import { auth } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { uploadGpx, uploadPhoto, uploadPromotionImages } from '../middleware/upload.js'
import { validate } from '../middleware/validate.js'
import {
  accountDisableSchema,
  accountWarningSchema,
  warningRevokeQuerySchema,
  adminAnnouncementListQuerySchema,
  adminMountainListQuerySchema,
  adminPaymentListQuerySchema,
  adminProSchema,
  adminPublicListQuerySchema,
  adminReportQuerySchema,
  adminReviewListQuerySchema,
  adminStatsQuerySchema,
  adminTemplateBodySchema,
  adminUserListQuerySchema,
  announcementBodySchema,
  announcementRecipientsQuerySchema,
  contentHideSchema,
  promotionBodySchema,
  promotionOrderSchema,
  promotionPublishSchema,
  reviewModerationSchema,
  templateVisibilitySchema,
  regionQuerySchema,
  weatherPreviewQuerySchema,
} from '../utils/schemas.js'

const router = Router()

// Semua endpoint /admin/*: tanpa token 401, token pengguna biasa 403 (Revisi SRS 3.3-H).
// Dipasang sekali di sini supaya tidak ada endpoint Admin yang lupa dilindungi.
router.use(auth, requireAdmin)

// H1. Gunung dan Jalur (endpoint tulisnya ada di mountain.routes.js dan route.routes.js)
router.get('/mountains', validate(adminMountainListQuerySchema, 'query'), listAdminMountains)
router.post('/mountains/cover', uploadPhoto, uploadMountainCover)
router.post('/routes/gpx-preview', uploadGpx, previewGpx)
// lokasi cuaca BMKG untuk Kelola Gunung
router.get('/regions', validate(regionQuerySchema, 'query'), getRegions)
router.get('/weather/preview', validate(weatherPreviewQuerySchema, 'query'), previewWeather)

// H2. Moderasi Review
router.get('/reviews', validate(adminReviewListQuerySchema, 'query'), listAdminReviews)
router.patch('/reviews/:id', validate(reviewModerationSchema), moderateReview)

// H3. Kelola User
router.get('/users', validate(adminUserListQuerySchema, 'query'), listAdminUsers)
router.get('/users/:id', getAdminUser)
router.post('/users/:id/warnings', validate(accountWarningSchema), warnUser)
router.delete('/users/:id/warnings', validate(warningRevokeQuerySchema, 'query'), revokeWarning)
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

// H5. Template Checklist bawaan
router.get('/checklist-templates', listAdminTemplates)
router.post('/checklist-templates', validate(adminTemplateBodySchema), createAdminTemplate)
router.put('/checklist-templates/:id', validate(adminTemplateBodySchema), updateAdminTemplate)
router.patch('/checklist-templates/:id/visibility', validate(templateVisibilitySchema), setTemplateVisibility)
router.post('/checklist-templates/:id/duplicate', duplicateAdminTemplate)
router.delete('/checklist-templates/:id', deleteAdminTemplate)

// H6. Promosi Beranda (multipart: uploadPromotionImages mengisi req.body dan req.files, baru divalidasi).
// /order dipasang sebelum /:id supaya "order" tidak dibaca sebagai id slide.
router.get('/promotions', listAdminPromotions)
router.post('/promotions', uploadPromotionImages, validate(promotionBodySchema), createPromotion)
router.put('/promotions/order', validate(promotionOrderSchema), reorderPromotions)
router.put('/promotions/:id', uploadPromotionImages, validate(promotionBodySchema), updatePromotion)
router.patch('/promotions/:id/publish', validate(promotionPublishSchema), setPromotionPublished)
router.delete('/promotions/:id', deletePromotion)

// H7. Pengumuman (/recipients-count dipasang sebelum /:id)
router.get('/announcements', validate(adminAnnouncementListQuerySchema, 'query'), listAnnouncements)
router.get('/announcements/recipients-count', validate(announcementRecipientsQuerySchema, 'query'), countRecipients)
router.post('/announcements', validate(announcementBodySchema), sendAnnouncement)
router.get('/announcements/:id', getAnnouncement)
router.post('/announcements/:id/withdraw', withdrawAnnouncement)

// H8. Dashboard dan Laporan
router.get('/stats', validate(adminStatsQuerySchema, 'query'), getStats)
router.get('/reports/mountains', validate(adminReportQuerySchema, 'query'), getMountainReport)

// H9. Pembayaran (Fase 9)
router.get('/payments', validate(adminPaymentListQuerySchema, 'query'), listAdminPayments)
router.post('/payments/:id/sync', syncAdminPayment)
router.post('/users/:id/pro', validate(adminProSchema), setUserPro)

export default router

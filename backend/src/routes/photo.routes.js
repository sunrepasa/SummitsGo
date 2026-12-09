import { Router } from 'express'
import { getPhoto } from '../controllers/photo.controller.js'

const router = Router()

router.get('/:file', getPhoto)

export default router

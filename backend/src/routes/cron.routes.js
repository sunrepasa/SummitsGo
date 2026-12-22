import { Router } from 'express'
import { runReminders } from '../controllers/cron.controller.js'

// Tugas terjadwal. Dipanggil Vercel Cron (lihat "crons" di vercel.json), bukan oleh pengguna.
const router = Router()

router.get('/reminders', runReminders)

export default router

import { timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { AppError } from '../utils/AppError.js'
import { sendReminderEmails } from '../utils/reminderEmails.js'

// Vercel Cron mengirim header "Authorization: Bearer <CRON_SECRET>". Tanpa rahasia yang cocok, endpoint
// ditolak supaya orang lain tidak bisa memicu pengiriman email. CRON_SECRET kosong = selalu ditolak.
function isCronCaller(req) {
  if (!env.cronSecret) return false
  const given = Buffer.from(req.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${env.cronSecret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

// GET /cron/reminders — kirim email pengingat rencana pendakian dan Pro yang hampir berakhir
export async function runReminders(req, res) {
  if (!isCronCaller(req)) throw new AppError('Tidak diizinkan', 'UNAUTHORIZED', 401)
  res.json(await sendReminderEmails())
}

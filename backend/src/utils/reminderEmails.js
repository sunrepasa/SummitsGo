import Checklist from '../models/Checklist.js'
import Mountain from '../models/Mountain.js'
import User from '../models/User.js'
import { env } from '../config/env.js'
import { addDays, parseDay, toDateOnly } from './date.js'
import { emailConfigured, emailLayout, escapeHtml, mailer } from './email.js'
import { formatLongDate, REMINDER_DAYS } from './notify.js'

// Tugas harian pengingat email. Dijalankan Vercel Cron sekali sehari lewat GET /api/v1/cron/reminders,
// jadi pengingat sampai walau pengguna tidak membuka SummitsGo (notifikasi di aplikasi hanya terlihat
// ketika aplikasi dibuka).
//
// Aturannya sama dengan notifikasi di aplikasi:
// - rencana pendakian: checklist yang tanggalnya tinggal REMINDER_DAYS hari atau kurang, satu email per anggota
// - Pro: masa Pro tinggal PRO_EMAIL_DAYS hari, satu email per masa Pro
// Penanda (emailedAt, proEmailAt) diisi dulu dengan syarat "belum dikirim" sebelum email dikirim, jadi dua
// pemanggilan bersamaan tidak mengirim email ganda. Bila pengiriman gagal, penanda dikosongkan lagi supaya
// dicoba ulang besok.

const PRO_EMAIL_DAYS = 3
// batas per pemanggilan supaya fungsi serverless selesai sebelum batas waktunya; sisanya dikirim besok
const MAX_EMAILS_PER_RUN = 200
const DAY_MS = 24 * 60 * 60 * 1000

const longDay = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

// penerima yang boleh dikirimi: pengingat email aktif dan akun tidak dinonaktifkan Admin
const RECIPIENT = { emailReminders: { $ne: false }, disabled: null }

async function planReminders(budget) {
  const today = parseDay(toDateOnly(new Date()))
  const due = await Checklist.find({
    plannedDate: { $gte: today, $lte: addDays(today, REMINDER_DAYS) },
    'members.emailedAt': null,
  })
    .select('mountain_id route plannedDate members')
    .lean()

  const result = { sent: 0, failed: 0 }
  for (const checklist of due) {
    const memberIds = checklist.members.filter((m) => !m.emailedAt).map((m) => m.user_id)
    const users = await User.find({ _id: { $in: memberIds }, ...RECIPIENT }).select('name email').lean()
    if (users.length === 0) continue
    const mountain = (await Mountain.findById(checklist.mountain_id).select('name').lean())?.name ?? 'gunung'

    for (const user of users) {
      if (result.sent + result.failed >= budget) return result
      const claimed = await Checklist.updateOne(
        { _id: checklist._id, members: { $elemMatch: { user_id: user._id, emailedAt: null } } },
        { $set: { 'members.$.emailedAt': new Date() } },
      )
      if (claimed.modifiedCount === 0) continue
      try {
        await mailer.send(planEmail(user, checklist, mountain, today))
        result.sent++
      } catch (err) {
        result.failed++
        logFailure(err)
        await Checklist.updateOne(
          { _id: checklist._id, 'members.user_id': user._id },
          { $set: { 'members.$.emailedAt': null } },
        )
      }
    }
  }
  return result
}

async function proReminders(budget, now) {
  const result = { sent: 0, failed: 0 }
  while (result.sent + result.failed < budget) {
    const user = await User.findOneAndUpdate(
      { ...RECIPIENT, role: 'user', proEmailAt: null, proUntil: { $gt: now, $lte: addDays(now, PRO_EMAIL_DAYS) } },
      { $set: { proEmailAt: now } },
      { returnDocument: 'after' },
    )
      .select('name email proUntil')
      .lean()
    if (!user) break
    try {
      await mailer.send(proEmail(user, now))
      result.sent++
    } catch (err) {
      result.failed++
      logFailure(err)
      await User.updateOne({ _id: user._id }, { $set: { proEmailAt: null } })
      // berhenti di sini: bila layanan email sedang bermasalah, pengguna berikutnya juga akan gagal
      break
    }
  }
  return result
}

export async function sendReminderEmails(now = new Date()) {
  if (!emailConfigured()) return { skipped: true, reason: 'Email belum dikonfigurasi (BREVO_API_KEY, EMAIL_FROM)' }
  const plan = await planReminders(MAX_EMAILS_PER_RUN)
  const pro = await proReminders(MAX_EMAILS_PER_RUN - plan.sent - plan.failed, now)
  return { skipped: false, plan, pro }
}

function logFailure(err) {
  if (process.env.NODE_ENV !== 'test') console.error('[email] gagal mengirim pengingat:', err.message)
}

// ---- isi email ----

const googleCalendarUrl = (title, day, details) => {
  const start = day.toISOString().slice(0, 10).replaceAll('-', '')
  const end = addDays(day, 1).toISOString().slice(0, 10).replaceAll('-', '')
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${start}/${end}`, details })
  return `https://calendar.google.com/calendar/render?${params}`
}

function planEmail(user, checklist, mountain, today) {
  const days = Math.round((checklist.plannedDate - today) / DAY_MS)
  const when = days === 0 ? 'hari ini' : days === 1 ? 'besok' : `${days} hari lagi`
  const trip = `${mountain} via ${checklist.route}`
  const dateText = longDay.format(checklist.plannedDate)
  const link = `${env.frontendUrl}/checklist/${checklist._id}`
  const calendar = googleCalendarUrl(`Mendaki ${trip}`, checklist.plannedDate, `Checklist barang: ${link}`)

  return {
    to: user.email,
    toName: user.name,
    subject: `Pendakian ${mountain} ${when}, cek barang bawaanmu`,
    html: emailLayout({
      heading: `Pendakian ${when}!`,
      paragraphs: [
        `Halo ${escapeHtml(user.name)},`,
        `Rencana pendakian <b>${escapeHtml(trip)}</b> jatuh pada <b>${escapeHtml(dateText)}</b>.`,
        'Cek lagi checklist rombonganmu: barang mana yang sudah siap dan siapa yang membawa apa.',
        `Belum dicatat di kalender? <a href="${escapeHtml(calendar)}" style="color:#1F3A2E">Tambahkan ke Google Calendar</a>.`,
      ],
      button: { label: 'Buka Checklist', href: link },
    }),
    text: `Halo ${user.name}, rencana pendakian ${trip} jatuh pada ${dateText} (${when}). Cek checklist barangmu: ${link}`,
  }
}

function proEmail(user, now) {
  const days = Math.max(1, Math.ceil((user.proUntil - now) / DAY_MS))
  const when = days === 1 ? 'besok' : `${days} hari lagi`
  const until = formatLongDate(user.proUntil)
  const link = `${env.frontendUrl}/settings/plan`
  return {
    to: user.email,
    toName: user.name,
    subject: `Pro SummitsGo kamu berakhir ${when}`,
    html: emailLayout({
      heading: `Pro kamu berakhir ${when}`,
      paragraphs: [
        `Halo ${escapeHtml(user.name)},`,
        `Masa Pro kamu berlaku sampai <b>${escapeHtml(until)}</b>.`,
        'Data yang sudah kamu buat tetap tersimpan. Perpanjang supaya bisa terus menambah checklist, template, dan peta offline tanpa batas paket Free. Bila diperpanjang sebelum berakhir, sisa harimu tidak hilang.',
      ],
      button: { label: 'Perpanjang Pro', href: link },
    }),
    text: `Halo ${user.name}, Pro SummitsGo kamu berakhir ${when} (${until}). Perpanjang di ${link}`,
  }
}

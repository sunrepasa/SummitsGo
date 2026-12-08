import Checklist from '../models/Checklist.js'
import Logbook from '../models/Logbook.js'
import Mountain from '../models/Mountain.js'
import Payment from '../models/Payment.js'
import Promotion from '../models/Promotion.js'
import Review from '../models/Review.js'
import User from '../models/User.js'
import { addDays, parseDay, toDateOnly, toDay } from '../utils/date.js'
import { LIVE_FILTER } from '../utils/promotions.js'
import { countIncompleteMountains } from './adminMountain.controller.js'
import { countFlaggedPublic } from './adminPublic.controller.js'

// H8. Dashboard dan Laporan. Semua angka dihitung saat dibaca dari collection yang ada (Revisi SRS 3.2).
// Periode "N hari" = hari ini ditambah N-1 hari sebelumnya, dihitung per hari kalender WIB.
// Pembandingnya adalah N hari tepat sebelum periode itu.

const TZ = 'Asia/Jakarta'
const DAY_MS = 24 * 60 * 60 * 1000
// pengguna dengan peringatan sebanyak ini atau lebih masuk daftar "perlu tindakan"
export const MANY_WARNINGS = 2
const PLAN_DAYS = 7

const startOfDay = (dayText) => new Date(`${dayText}T00:00:00+07:00`)
const shiftDay = (dayText, days) => toDateOnly(new Date(startOfDay(dayText).getTime() + days * DAY_MS + 12 * 60 * 60 * 1000))

export function period(days) {
  const today = toDateOnly(new Date())
  const firstDay = shiftDay(today, -(days - 1))
  const from = startOfDay(firstDay)
  return { today, firstDay, from, to: new Date(), prevFrom: new Date(from.getTime() - days * DAY_MS) }
}

// isi utama tiap collection yang dihitung (logbook draf tidak dihitung, Admin bukan "pengguna baru")
const SOURCES = {
  users: { model: User, match: { role: 'user' } },
  logbooks: { model: Logbook, match: { isDraft: false } },
  checklists: { model: Checklist, match: {} },
  reviews: { model: Review, match: {} },
}

// Pendapatan = pembayaran gateway yang lunas di rentang itu (menurut paidAt). Catatan Admin (amount 0) tidak dihitung.
export async function revenueBetween(from, to) {
  const [row] = await Payment.aggregate([
    { $match: { source: 'gateway', status: 'paid', paidAt: { $gte: from, $lt: to } } },
    { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
  ])
  return { amount: row?.amount ?? 0, count: row?.count ?? 0 }
}

async function summary({ from, prevFrom, to }) {
  const entries = await Promise.all(
    Object.entries(SOURCES).map(async ([key, { model, match }]) => {
      const [current, previous] = await Promise.all([
        model.countDocuments({ ...match, createdAt: { $gte: from } }),
        model.countDocuments({ ...match, createdAt: { $gte: prevFrom, $lt: from } }),
      ])
      return [key, { current, previous, change: current - previous }]
    }),
  )
  const [revenueNow, revenuePrev, activePro] = await Promise.all([
    revenueBetween(from, to),
    revenueBetween(prevFrom, from),
    User.countDocuments({ role: 'user', proUntil: { $gt: to } }),
  ])
  return {
    ...Object.fromEntries(entries),
    // rupiah; pengguna Pro aktif dihitung saat ini (bukan per periode), jadi tanpa pembanding
    revenue: { current: revenueNow.amount, previous: revenuePrev.amount, change: revenueNow.amount - revenuePrev.amount },
    proUsers: { active: activePro },
  }
}

// grafik aktivitas: satu baris per hari, hari tanpa aktivitas tetap muncul dengan angka 0
async function chart({ from, firstDay }, days) {
  const rows = Array.from({ length: days }, (_, i) => ({ date: shiftDay(firstDay, i), users: 0, logbooks: 0, checklists: 0, reviews: 0 }))
  const byDate = new Map(rows.map((r) => [r.date, r]))
  await Promise.all(
    Object.entries(SOURCES).map(async ([key, { model, match }]) => {
      const counts = await model.aggregate([
        { $match: { ...match, createdAt: { $gte: from } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, n: { $sum: 1 } } },
      ])
      for (const c of counts) if (byDate.has(c._id)) byDate.get(c._id)[key] = c.n
    }),
  )
  return rows
}

// Rencana pendakian = checklist bertanggal rencana hari ini sampai 6 hari ke depan
async function upcomingPlans(today) {
  const start = parseDay(today)
  const checklists = await Checklist.find({ plannedDate: { $gte: start, $lt: addDays(start, PLAN_DAYS) } })
    .select('mountain_id plannedDate members')
    .lean()
  // tanggal rencana disimpan 00:00 UTC, jadi tanggalnya dibaca dari string ISO, bukan dari zona waktu
  const byDay = Array.from({ length: PLAN_DAYS }, (_, i) => ({ date: toDay(addDays(start, i)), checklists: 0, hikers: 0 }))
  const rowOf = new Map(byDay.map((r) => [r.date, r]))
  const perMountain = new Map()
  for (const c of checklists) {
    const row = rowOf.get(toDay(c.plannedDate))
    row.checklists++
    row.hikers += c.members.length
    const m = perMountain.get(String(c.mountain_id)) ?? { checklists: 0, hikers: 0 }
    m.checklists++
    m.hikers += c.members.length
    perMountain.set(String(c.mountain_id), m)
  }
  const total = byDay.reduce((acc, r) => ({ checklists: acc.checklists + r.checklists, hikers: acc.hikers + r.hikers }), { checklists: 0, hikers: 0 })
  return { total, byDay, perMountain }
}

// GET /admin/stats?days=7|30|90
export async function getStats(req, res) {
  const { days } = req.valid.query
  const range = period(days)

  const [pendingReviews, flagged, incompleteMountains, warnedUsers, livePromotions, sum, activity, plans, mountains] = await Promise.all([
    Review.countDocuments({ status: 'pending' }),
    countFlaggedPublic(),
    countIncompleteMountains(),
    User.countDocuments({ role: 'user', disabled: null, [`warnings.${MANY_WARNINGS - 1}`]: { $exists: true } }),
    Promotion.countDocuments(LIVE_FILTER()),
    summary(range),
    chart(range, days),
    upcomingPlans(range.today),
    Mountain.find({ archivedAt: null }).select('slug name status').sort({ name: 1 }).collation({ locale: 'id', strength: 2 }).lean(),
  ])

  res.json({
    days,
    from: range.firstDay,
    to: range.today,
    todo: {
      pendingReviews,
      flaggedEntries: flagged.entries,
      flaggedProfiles: flagged.profiles,
      incompleteMountains,
      warnedUsers,
      promotionsEmpty: livePromotions === 0,
    },
    summary: sum,
    mountains: mountains.map((m) => ({
      id: m.slug,
      name: m.name,
      status: m.status,
      plans: plans.perMountain.get(String(m._id)) ?? { checklists: 0, hikers: 0 },
    })),
    plans: { total: plans.total, byDay: plans.byDay },
    chart: activity,
  })
}

// ---------------- laporan per gunung ----------------

const STATUS_LABELS = { open: 'Jalur Buka', quota_full: 'Kuota Penuh', closed: 'Jalur Tutup' }

async function countBy(model, match) {
  const rows = await model.aggregate([{ $match: match }, { $group: { _id: '$mountain_id', n: { $sum: 1 } } }])
  return new Map(rows.map((r) => [String(r._id), r.n]))
}

async function mountainReport({ from }) {
  const mountains = await Mountain.find({ archivedAt: null }).sort({ name: 1 }).collation({ locale: 'id', strength: 2 }).lean()
  const since = { createdAt: { $gte: from } }
  const [logbooks, verified, checklists, reviews, saves] = await Promise.all([
    countBy(Logbook, { isDraft: false, ...since }),
    countBy(Logbook, { isDraft: false, verified: true, ...since }),
    countBy(Checklist, since),
    countBy(Review, { status: 'approved', ...since }),
    User.aggregate([{ $unwind: '$savedMountains' }, { $group: { _id: '$savedMountains', n: { $sum: 1 } } }]),
  ])
  const savedBy = new Map(saves.map((s) => [String(s._id), s.n]))
  return mountains.map((m) => {
    const id = String(m._id)
    return {
      id: m.slug,
      name: m.name,
      province: m.province,
      status: m.status,
      logbooks: logbooks.get(id) ?? 0,
      verifiedLogbooks: verified.get(id) ?? 0,
      checklists: checklists.get(id) ?? 0,
      newReviews: reviews.get(id) ?? 0,
      rating: m.rating ?? 0,
      reviewCount: m.reviewCount ?? 0,
      saves: savedBy.get(id) ?? 0,
    }
  })
}

// CSV untuk Excel/Google Sheets versi Indonesia: pemisah titik koma, desimal koma, dan BOM UTF-8
// supaya huruf non-ASCII terbaca benar saat dibuka langsung di Excel.
const CSV_COLUMNS = [
  ['Gunung', (r) => r.name],
  ['Provinsi', (r) => r.province],
  ['Status', (r) => STATUS_LABELS[r.status] ?? r.status],
  ['Logbook', (r) => r.logbooks],
  ['Logbook Terverifikasi', (r) => r.verifiedLogbooks],
  ['Checklist Dibuat', (r) => r.checklists],
  ['Ulasan Baru', (r) => r.newReviews],
  ['Rating', (r) => r.rating.toFixed(1).replace('.', ',')],
  ['Jumlah Ulasan', (r) => r.reviewCount],
  ['Disimpan', (r) => r.saves],
]
const csvCell = (value) => {
  const text = String(value ?? '')
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
const toCsv = (rows) =>
  '﻿' + [CSV_COLUMNS.map(([h]) => h), ...rows.map((r) => CSV_COLUMNS.map(([, get]) => get(r)))].map((line) => line.map(csvCell).join(';')).join('\r\n') + '\r\n'

// GET /admin/reports/mountains?days=7|30|90&format=json|csv
export async function getMountainReport(req, res) {
  const { days, format } = req.valid.query
  const range = period(days)
  const items = await mountainReport(range)
  if (format === 'csv') {
    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', `attachment; filename="laporan-gunung-${days}hari-${range.today}.csv"`)
    return res.send(toCsv(items))
  }
  res.json({ days, from: range.firstDay, to: range.today, items })
}

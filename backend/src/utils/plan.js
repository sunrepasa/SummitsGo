import { LIMITS } from '../config/plans.js'
import Checklist from '../models/Checklist.js'
import ChecklistTemplate from '../models/ChecklistTemplate.js'
import User from '../models/User.js'
import { AppError } from './AppError.js'
import { parseDay, toDateOnly } from './date.js'

// Status Pro tidak disimpan sebagai teks; dihitung dari proUntil saat dibaca (Revisi SRS 3.2).
export const isPro = (user, now = new Date()) => Boolean(user?.proUntil && new Date(user.proUntil) > now)

export const limitsFor = (user) => (isPro(user) ? LIMITS.pro : LIMITS.free)

// Paket seorang pengguna menurut id-nya (dipakai untuk batas yang mengikuti paket Ketua/pemilik)
export async function limitsOf(userId) {
  return limitsFor(await User.findById(userId).select('proUntil').lean())
}

// 403 PLAN_LIMIT; body menyertakan limit supaya frontend bisa menampilkan angka batasnya
export const planLimit = (message, limit) => new AppError(message, 'PLAN_LIMIT', 403, { limit })

export const memberLimit = (limit) =>
  planLimit(`Checklist ini sudah mencapai batas ${limit} anggota untuk paket Ketua.`, limit)

// Paket Ketua sebuah checklist menentukan batas anggotanya
export async function leaderLimits(checklist) {
  const leader = checklist.members.find((m) => m.role === 'leader')
  return limitsOf(leader.user_id)
}

// Checklist aktif = tanggal rencana belum lewat atau belum diisi (definisi yang sudah ada di Fase 7)
export async function countActiveLedChecklists(userId) {
  const today = parseDay(toDateOnly(new Date()))
  return Checklist.countDocuments({
    members: { $elemMatch: { user_id: userId, role: 'leader' } },
    $or: [{ plannedDate: null }, { plannedDate: { $gte: today } }],
  })
}

export const countOwnTemplates = (userId) => ChecklistTemplate.countDocuments({ user_id: userId })

// Pemakaian kuota yang dicek server; limit null = tanpa batas
export async function usageOf(user) {
  const limits = limitsFor(user)
  const [activeChecklists, templates] = await Promise.all([countActiveLedChecklists(user._id), countOwnTemplates(user._id)])
  return {
    activeChecklists: { used: activeChecklists, limit: limits.activeChecklists },
    templates: { used: templates, limit: limits.templates },
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

// Tambah masa Pro sebanyak `days` hari. Bila Pro masih aktif, dihitung dari proUntil (bukan dari hari ini).
// Dihitung di dalam satu perintah MongoDB supaya dua pembayaran yang datang bersamaan tidak saling menimpa.
// proReminderAt dan proEmailAt dikosongkan supaya pengingat pro_expiring (aplikasi dan email) berlaku lagi
// untuk masa yang baru.
export async function extendPro(userId, days, now = new Date()) {
  const updated = await User.findOneAndUpdate(
    { _id: userId },
    [
      {
        $set: {
          proUntil: { $add: [{ $max: [{ $ifNull: ['$proUntil', now] }, now] }, days * DAY_MS] },
          proReminderAt: null,
          proEmailAt: null,
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true },
  )
    .select('proUntil')
    .lean()
  const periodEnd = updated.proUntil
  return { periodStart: new Date(periodEnd.getTime() - days * DAY_MS), periodEnd }
}

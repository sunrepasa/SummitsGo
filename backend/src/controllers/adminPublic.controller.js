import mongoose from 'mongoose'
import Logbook from '../models/Logbook.js'
import Mountain from '../models/Mountain.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { toDay } from '../utils/date.js'
import { ACCOUNT_REASON_LABELS, detectFlags } from '../utils/moderation.js'
import { notifyEntryHidden, notifyProfileHidden } from '../utils/notify.js'
import { escapeRegex } from '../utils/pagination.js'
import { toPhoto } from '../utils/photos.js'

// H4. Entri dan Profil Publik.
// Penanda "Perlu dicek" dan status tampil dihitung di JavaScript saat dibaca (Revisi SRS 3.2 catatan 8),
// jadi filter flag/hidden dan paginasi dikerjakan setelah data diambil, bukan di query MongoDB.
// Jumlah konten publik di proyek ini kecil, sehingga cara ini cukup.

const iso = (date) => (date ? new Date(date).toISOString() : null)
const toAction = (a) => (a ? { reason: a.reason, note: a.note ?? '', at: iso(a.at) } : null)
const toLog = (log) => (log ?? []).map((l) => ({ action: l.action, reason: l.reason || null, note: l.note ?? '', at: iso(l.at) }))

// entri yang pernah dipublikkan dan masih relevan untuk Admin: sedang publik, atau sedang disembunyikan Admin
const ENTRY_SCOPE = { isDraft: false, slug: { $type: 'string' }, $or: [{ isPublic: true }, { hiddenByAdmin: { $ne: null } }] }
const PROFILE_SCOPE = { role: 'user', $or: [{ isProfilePublic: true }, { profileHiddenByAdmin: { $ne: null } }] }
// sama dengan syarat entri di halaman publik (public.controller.js)
const VISIBLE_ENTRY = { isPublic: true, isDraft: false, slug: { $type: 'string' }, hiddenByAdmin: null }

const OWNER_FIELDS = 'name username disabled profileHiddenByAdmin warnings'

// Urutan sama dengan mockup: akun nonaktif paling menentukan, lalu tindakan pada entri itu sendiri,
// lalu tindakan pada profil pemiliknya.
function entryState(entry, owner) {
  if (owner?.disabled) return 'account_disabled'
  if (entry.hiddenByAdmin) return 'hidden'
  if (owner?.profileHiddenByAdmin) return 'profile_hidden'
  return 'shown'
}

const profileState = (user) => (user.disabled ? 'account_disabled' : user.profileHiddenByAdmin ? 'hidden' : 'shown')

// Situs pribadi di profil selalu dianggap perlu dicek, karena sering dipakai untuk promosi (mockup Entri Publik)
function profileFlags(user) {
  const website = user.socials?.website ?? ''
  const flags = detectFlags(user.bio, website)
  if (website && !flags.includes('link')) flags.push('link')
  return flags
}

// "Perlu dicek" hanya untuk konten yang masih tampil; yang sudah tertutup tidak perlu ditindak lagi
const matchesFilter = (filter, state, flags) =>
  filter === 'all' || (filter === 'flag' && state === 'shown' && flags.length > 0) || (filter === 'hidden' && state !== 'shown')

const toOwner = (user) =>
  user
    ? {
        id: String(user._id),
        name: user.name,
        username: user.username,
        status: user.disabled ? 'disabled' : 'active',
        warningCount: user.warnings?.length ?? 0,
      }
    : null

const toMountainRef = (m) => (m ? { id: m.slug, name: m.name } : null)

async function byId(model, ids, fields) {
  const docs = await model.find({ _id: { $in: ids } }).select(fields).lean()
  return new Map(docs.map((d) => [String(d._id), d]))
}

const page = (items, { page: p, limit }) => items.slice((p - 1) * limit, p * limit)

// ---------------- entri ----------------

function toEntryItem(entry, owner, mountain) {
  const state = entryState(entry, owner)
  return {
    id: String(entry._id),
    slug: entry.slug,
    mountain: toMountainRef(mountain),
    route: entry.route,
    startDate: toDay(entry.startDate),
    nights: entry.nights ?? null,
    verified: entry.verified,
    note: entry.note ?? '',
    likes: entry.likes ?? 0,
    photoCount: entry.photos?.length ?? 0,
    cover: entry.photos?.length ? toPhoto(entry.photos[0]).url : null,
    owner: toOwner(owner),
    state,
    flags: detectFlags(entry.note),
    hiddenByAdmin: toAction(entry.hiddenByAdmin),
  }
}

// GET /admin/public/entries — pemilik, gunung, jalur, atau isi catatan bisa dicari lewat q
export async function listPublicEntries(req, res) {
  const { q, filter } = req.valid.query
  const match = { ...ENTRY_SCOPE }

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    const [owners, mountains] = await Promise.all([
      User.find({ $or: [{ name: pattern }, { username: pattern }] }).select('_id').lean(),
      Mountain.find({ name: pattern }).select('_id').lean(),
    ])
    match.$and = [
      {
        $or: [
          { note: pattern },
          { route: pattern },
          { user_id: { $in: owners.map((o) => o._id) } },
          { mountain_id: { $in: mountains.map((m) => m._id) } },
        ],
      },
    ]
  }

  const entries = await Logbook.find(match).select('-likedBy -crew').sort({ startDate: -1, createdAt: -1, _id: -1 }).lean()
  const [owners, mountains] = await Promise.all([
    byId(User, entries.map((e) => e.user_id), OWNER_FIELDS),
    byId(Mountain, entries.map((e) => e.mountain_id), 'slug name'),
  ])

  const items = entries
    .map((e) => toEntryItem(e, owners.get(String(e.user_id)), mountains.get(String(e.mountain_id))))
    .filter((item) => matchesFilter(filter, item.state, item.flags))

  res.json({ items: page(items, req.valid.query), total: items.length })
}

async function findScopedEntry(id) {
  if (!mongoose.isValidObjectId(id)) throw entryNotFound()
  const entry = await Logbook.findOne({ _id: id, ...ENTRY_SCOPE })
  if (!entry) throw entryNotFound()
  return entry
}

const entryNotFound = () => new AppError('Entri publik tidak ditemukan', 'NOT_FOUND', 404)

async function toEntryDetail(entry) {
  const [owner, mountain, crew] = await Promise.all([
    User.findById(entry.user_id).select(OWNER_FIELDS).lean(),
    Mountain.findById(entry.mountain_id).select('slug name').lean(),
    User.find({ _id: { $in: entry.crew ?? [] } }).select('name username').lean(),
  ])
  return {
    ...toEntryItem(entry, owner, mountain),
    endDate: toDay(entry.endDate),
    isPublic: entry.isPublic,
    photos: (entry.photos ?? []).map(toPhoto),
    crew: crew.map((c) => ({ name: c.name, username: c.username })),
    moderationLog: toLog(entry.moderationLog),
  }
}

// GET /admin/public/entries/:id
export async function getPublicEntryAdmin(req, res) {
  res.json(await toEntryDetail(await findScopedEntry(req.params.id)))
}

// POST /admin/public/entries/:id/hide — menyembunyikan yang sudah tersembunyi tidak mengubah apa pun
export async function hidePublicEntry(req, res) {
  const entry = await findScopedEntry(req.params.id)
  if (!entry.hiddenByAdmin) {
    const { reason, note } = req.valid.body
    const at = new Date()
    entry.hiddenByAdmin = { reason, note, at }
    entry.moderationLog.push({ action: 'hide', reason, note, at })
    await entry.save()
    await notifyEntryHidden(entry, ACCOUNT_REASON_LABELS[reason], note)
  }
  res.json(await toEntryDetail(entry))
}

// POST /admin/public/entries/:id/show — tanpa notifikasi (Revisi SRS 3.3-G tidak punya tipe untuk ini)
export async function showPublicEntry(req, res) {
  const entry = await findScopedEntry(req.params.id)
  if (entry.hiddenByAdmin) {
    entry.hiddenByAdmin = null
    entry.moderationLog.push({ action: 'show', at: new Date() })
    await entry.save()
  }
  res.json(await toEntryDetail(entry))
}

// ---------------- profil ----------------

function toProfileItem(user, publicEntryCount) {
  const socials = user.socials ?? {}
  return {
    id: String(user._id),
    name: user.name,
    username: user.username,
    bio: user.bio ?? '',
    socials: { instagram: socials.instagram ?? '', tiktok: socials.tiktok ?? '', website: socials.website ?? '' },
    joinedAt: iso(user.createdAt),
    publicEntryCount,
    state: profileState(user),
    flags: profileFlags(user),
    hiddenByAdmin: toAction(user.profileHiddenByAdmin),
  }
}

// GET /admin/public/profiles — nama, username, atau bio bisa dicari lewat q
export async function listPublicProfiles(req, res) {
  const { q, filter } = req.valid.query
  const match = { ...PROFILE_SCOPE }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    match.$and = [{ $or: [{ name: pattern }, { username: pattern }, { bio: pattern }] }]
  }

  const users = await User.find(match).select('name username bio socials createdAt disabled profileHiddenByAdmin').sort({ createdAt: -1, _id: -1 }).lean()
  const counts = await Logbook.aggregate([
    { $match: { ...VISIBLE_ENTRY, user_id: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user_id', n: { $sum: 1 } } },
  ])
  const countOf = new Map(counts.map((c) => [String(c._id), c.n]))

  const items = users
    .map((u) => toProfileItem(u, countOf.get(String(u._id)) ?? 0))
    .filter((item) => matchesFilter(filter, item.state, item.flags))

  res.json({ items: page(items, req.valid.query), total: items.length })
}

const profileNotFound = () => new AppError('Profil publik tidak ditemukan', 'NOT_FOUND', 404)

async function findScopedProfile(userId) {
  if (!mongoose.isValidObjectId(userId)) throw profileNotFound()
  const user = await User.findOne({ _id: userId, ...PROFILE_SCOPE })
  if (!user) throw profileNotFound()
  return user
}

async function toProfileDetail(user) {
  const entries = await Logbook.find({ user_id: user._id, ...ENTRY_SCOPE })
    .select('mountain_id route startDate slug hiddenByAdmin')
    .sort({ startDate: -1, createdAt: -1 })
    .lean()
  const mountains = await byId(Mountain, entries.map((e) => e.mountain_id), 'slug name')

  return {
    ...toProfileItem(user, entries.filter((e) => !e.hiddenByAdmin).length),
    isProfilePublic: user.isProfilePublic,
    account: toOwner(user),
    entries: entries.map((e) => ({
      id: String(e._id),
      slug: e.slug,
      mountain: toMountainRef(mountains.get(String(e.mountain_id))),
      route: e.route,
      startDate: toDay(e.startDate),
      state: entryState(e, user),
    })),
    moderationLog: toLog(user.moderationLog),
  }
}

// GET /admin/public/profiles/:userId
export async function getPublicProfileAdmin(req, res) {
  res.json(await toProfileDetail(await findScopedProfile(req.params.userId)))
}

// POST /admin/public/profiles/:userId/hide — profil dan semua entri publiknya tertutup, akun tetap aktif
export async function hidePublicProfile(req, res) {
  const user = await findScopedProfile(req.params.userId)
  if (!user.profileHiddenByAdmin) {
    const { reason, note } = req.valid.body
    const at = new Date()
    user.profileHiddenByAdmin = { reason, note, at }
    user.moderationLog.push({ action: 'hide', reason, note, at })
    await user.save()
    await notifyProfileHidden(user._id, ACCOUNT_REASON_LABELS[reason], note)
  }
  res.json(await toProfileDetail(user))
}

// POST /admin/public/profiles/:userId/show — entri yang disembunyikan satu per satu tetap tersembunyi
export async function showPublicProfile(req, res) {
  const user = await findScopedProfile(req.params.userId)
  if (user.profileHiddenByAdmin) {
    user.profileHiddenByAdmin = null
    user.moderationLog.push({ action: 'show', at: new Date() })
    await user.save()
  }
  res.json(await toProfileDetail(user))
}

// Untuk dashboard (H8): entri dan profil yang masih tampil dan punya penanda "Perlu dicek",
// dengan aturan yang sama seperti filter "flag" di daftar Admin.
export async function countFlaggedPublic() {
  const [entries, users] = await Promise.all([
    Logbook.find(ENTRY_SCOPE).select('user_id note hiddenByAdmin').lean(),
    User.find(PROFILE_SCOPE).select('bio socials disabled profileHiddenByAdmin').lean(),
  ])
  const owners = await byId(User, entries.map((e) => e.user_id), OWNER_FIELDS)
  const flaggedEntries = entries.filter((e) => matchesFilter('flag', entryState(e, owners.get(String(e.user_id))), detectFlags(e.note))).length
  const flaggedProfiles = users.filter((u) => matchesFilter('flag', profileState(u), profileFlags(u))).length
  return { entries: flaggedEntries, profiles: flaggedProfiles }
}

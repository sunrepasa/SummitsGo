import Logbook from '../models/Logbook.js'
import User from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { toDateOnly } from '../utils/date.js'
import { setLike } from '../utils/likes.js'
import { likeState, mountainMap, toPublicCard } from '../utils/logbookView.js'
import { notifyLike } from '../utils/notify.js'
import { isPro } from '../utils/plan.js'

// entri yang boleh dilihat publik: dipublikkan, bukan draf, sudah punya slug, dan tidak disembunyikan Admin
const PUBLIC_ENTRY = { isPublic: true, isDraft: false, slug: { $type: 'string' }, hiddenByAdmin: null }

// Profil dan entri publik seseorang tertutup bila akunnya nonaktif atau profilnya disembunyikan Admin
// (Revisi SRS: perubahan GET /public/users/:username dan /public/entries/:slug)
const closedByAdmin = (user) => Boolean(user.disabled || user.profileHiddenByAdmin)
const OPEN_OWNER = { disabled: null, profileHiddenByAdmin: null }

// Slug yang diminta HARUS ditulis setelah PUBLIC_ENTRY. Bila ditulis sebelumnya, kunci slug milik
// PUBLIC_ENTRY menimpanya dan pencarian berubah menjadi "entri publik mana saja" (bug yang pernah terjadi).
const publicEntryBySlug = (slug) => ({ ...PUBLIC_ENTRY, slug: String(slug) })

const entryNotFound = () => new AppError('Entri tidak tersedia', 'NOT_FOUND', 404)

// Hanya isian yang pemiliknya pilih untuk ditampilkan yang dikirim. Isian yang disembunyikan
// dikosongkan di server, bukan hanya disembunyikan di tampilan, supaya tidak terbaca lewat API.
function toPublicUser(user) {
  const display = user.display ?? {}
  const socials = user.socials ?? {}
  const shown = (key) => (display[key] !== false ? (socials[key] ?? '') : '')
  return {
    name: user.name,
    username: user.username,
    bio: user.bio ?? '',
    socials: { tiktok: shown('tiktok'), instagram: shown('instagram'), website: shown('website') },
    display: {
      joinedSince: display.joinedSince ?? true,
      extraStats: display.extraStats ?? true,
      tiktok: display.tiktok ?? true,
      instagram: display.instagram ?? true,
      website: display.website ?? true,
      shownBadges: Array.isArray(display.shownBadges) ? display.shownBadges : null,
    },
    joinedAt: display.joinedSince === false ? null : toDateOnly(user.createdAt),
    // penanda "Pro" di profil publik (Fase 9)
    isPro: isPro(user),
  }
}

// GET /public/users/:username — tamu boleh. Profil privat dibalas 404 (keputusan #2), sama persis
// dengan profil yang tidak ada, supaya orang lain tidak bisa memastikan sebuah akun ada.
export async function getPublicProfile(req, res) {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() }).lean()
  // akun nonaktif menyembunyikan profil dan entri publiknya otomatis (Revisi SRS 3.2)
  // akun Admin tidak punya profil publik (tidak ikut moderasi Entri Publik), walau datanya masih isProfilePublic
  if (!user || user.role === 'admin' || !user.isProfilePublic || closedByAdmin(user)) {
    throw new AppError('Profil tidak ditemukan', 'NOT_FOUND', 404)
  }

  const docs = await Logbook.find({ user_id: user._id, ...PUBLIC_ENTRY }).sort({ startDate: -1, createdAt: -1 }).lean()
  const mountains = await mountainMap(docs)
  const entries = docs
    .filter((d) => mountains.has(String(d.mountain_id)))
    .map((d) => toPublicCard(d, mountains.get(String(d.mountain_id)), req.user?.id))

  res.json({ user: toPublicUser(user), entries })
}

// GET /public/entries/:slug — tamu boleh. Status publik entri berdiri sendiri dari profil publik:
// entri publik tetap bisa dibuka walau profil pemiliknya privat (FR-013).
export async function getPublicEntry(req, res) {
  const doc = await Logbook.findOne(publicEntryBySlug(req.params.slug)).lean()
  if (!doc) throw entryNotFound()

  const [owner, mountains, members] = await Promise.all([
    User.findById(doc.user_id).select('name username isProfilePublic disabled profileHiddenByAdmin proUntil').lean(),
    mountainMap([doc]),
    User.find({ _id: { $in: doc.crew ?? [] } }).select('name username isProfilePublic disabled profileHiddenByAdmin').lean(),
  ])
  const mountain = mountains.get(String(doc.mountain_id))
  if (!owner || closedByAdmin(owner) || !mountain) throw entryNotFound()

  // Rombongan: pemilik selalu tampil; anggota lain hanya bila profilnya publik. Anggota berprofil
  // privat tidak dikirim namanya sama sekali, hanya dihitung (rangkuman fitur 7f: "+N anggota lainnya").
  const byId = new Map(members.map((m) => [String(m._id), m]))
  const crew = []
  let hiddenCrewCount = 0
  for (const id of doc.crew ?? []) {
    const member = byId.get(String(id))
    if (!member) continue // akun anggota sudah dihapus
    const isOwner = String(id) === String(doc.user_id)
    // anggota yang profilnya tertutup Admin diperlakukan seperti profil privat: hanya dihitung, karena profilnya 404
    if (isOwner || (member.isProfilePublic && !closedByAdmin(member))) {
      crew.push({ name: member.name, username: member.username, isProfilePublic: member.isProfilePublic, isOwner })
    } else {
      hiddenCrewCount++
    }
  }
  crew.sort((a, b) => Number(b.isOwner) - Number(a.isOwner)) // pemilik di urutan pertama

  res.json({
    ...toPublicCard(doc, mountain, req.user?.id),
    owner: { name: owner.name, username: owner.username, isProfilePublic: owner.isProfilePublic, isPro: isPro(owner) },
    crew,
    hiddenCrewCount,
  })
}

// PUT/DELETE /public/entries/:slug/like — wajib login
export async function likePublicEntry(req, res) {
  const doc = await Logbook.findOne(publicEntryBySlug(req.params.slug)).select('_id user_id').lean()
  if (!doc || !(await User.exists({ _id: doc.user_id, ...OPEN_OWNER }))) throw entryNotFound()

  const changed = await setLike(doc._id, req.user.id, req.method === 'PUT')

  const fresh = await Logbook.findById(doc._id).select('user_id mountain_id likes likedBy').lean()
  // hanya suka yang benar-benar baru; batal suka tidak menghapus notifikasi yang sudah ada
  if (changed && req.method === 'PUT') await notifyLike(fresh, req.user.id)
  res.json(likeState(fresh, req.user.id))
}

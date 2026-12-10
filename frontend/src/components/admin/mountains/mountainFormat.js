import { distanceMeters, nearestOnPath } from '../../../utils/geo'

// URL yang bisa dipratinjau: https dari situs lain, atau foto unggahan di server SummitsGo sendiri
export const previewableCover = (url) => /^https:\/\/\S+\.\S+$/.test(url) || /\/api\/v1\/photos\/[0-9a-f]{24}\.(jpg|png|webp)$/.test(url)

// Label, aturan, dan konversi data Kelola Gunung (mockup v2 mobile & v9 desktop).
// Bentuk data mengikuti GET /admin/mountains; body simpan mengikuti skema backend (strict),
// jadi body selalu disusun ulang dari isian form, tidak meneruskan objek dari server apa adanya.

export const BASE = '/admin/mountains'

export const DIFFICULTIES = [
  ['beginner', 'Pemula'],
  ['medium', 'Sedang'],
  ['hard', 'Sulit'],
]
export const DIFF_LABEL = Object.fromEntries(DIFFICULTIES)

export const STATUSES = [
  ['open', 'Jalur Buka'],
  ['quota_full', 'Kuota Penuh'],
  ['closed', 'Jalur Tutup'],
]
export const STATUS_LABEL = Object.fromEntries(STATUSES)

// warna chip status (sama dengan kartu status gunung di dashboard)
export const STATUS_CHIP = {
  open: 'bg-[#E3EEE6] text-leaf-deep',
  quota_full: 'bg-[#FBEFCB] text-[#9A6A12]',
  closed: 'bg-warnbg text-warn',
}

// warna chip pilihan status saat dipilih di form/menu (Kuota Penuh kuning, Tutup merah)
export const STATUS_TONE = {
  quota_full: 'border-[#E2B94A] bg-[#FBEFCB] text-[#9A6A12]',
  closed: 'border-warn bg-warnbg text-warn',
}

export const VOLCANO_LEVELS = [
  [1, 'Normal', 'Level I'],
  [2, 'Waspada', 'Level II'],
  [3, 'Siaga', 'Level III'],
  [4, 'Awas', 'Level IV'],
]

export const FACILITIES = [
  ['water', 'Sumber Air'],
  ['camp', 'Area Camp'],
  ['blankspot', 'Blank Spot'],
  ['danger', 'Titik Bahaya'],
]
export const FACILITY_LABEL = Object.fromEntries(FACILITIES)

export const GUIDE_CHOICES = ['Wajib', 'Disarankan', 'Tidak wajib']

export const MAX_POSTS = 30

// ---- kelengkapan data (aturan sama dengan backend missingOf) ----

const MISSING_GENERAL = {
  cover: 'Foto sampul',
  registration: 'Cara daftar',
  officialLink: 'Tautan resmi',
  emergency: 'Kontak darurat',
  weather: 'Lokasi cuaca BMKG',
  routes: 'Jalur',
}
const MISSING_ROUTE = { basecamp: 'basecamp', price: 'harga', basecampContact: 'kontak basecamp', posts: 'pos', map: 'peta' }

// dihitung ulang di frontend setelah jalur berubah, karena endpoint jalur hanya mengembalikan jalurnya
export function missingOf(m) {
  const general = []
  if (!m.cover) general.push('cover')
  if (!m.hikingInfo?.registration) general.push('registration')
  if (!m.hikingInfo?.officialLink?.url) general.push('officialLink')
  if (!(m.emergency ?? []).some((e) => e.phone)) general.push('emergency')
  if (!m.weather?.adm4) general.push('weather')
  if (!m.routes.length) general.push('routes')
  const routes = m.routes
    .map((r) => {
      const items = []
      if (!r.basecamp?.name) items.push('basecamp')
      if (r.basecamp?.price == null) items.push('price')
      if (!r.basecamp?.whatsapp && !r.basecamp?.phone) items.push('basecampContact')
      if (!r.posts.length) items.push('posts')
      if (!r.mapAvailable) items.push('map')
      return { routeId: r.id, name: r.name, items }
    })
    .filter((r) => r.items.length)
  return { general, routes, count: general.length + routes.reduce((n, r) => n + r.items.length, 0) }
}

export const missingGeneralText = (missing) => missing.general.map((k) => MISSING_GENERAL[k]).join(', ')
export const missingRouteText = (r) => r.items.map((k) => MISSING_ROUTE[k]).join(', ')

// ganti satu jalur (atau tambah/hapus) lalu hitung ulang kelengkapan
export function withRoutes(m, routes) {
  const next = { ...m, routes, updatedAt: new Date().toISOString() }
  return { ...next, missing: missingOf(next) }
}

// ---- pemakaian pengguna ----

export const usageTotal = (u) => (u ? u.logbooks + u.checklists + u.reviews : 0)
export const usageText = (u) =>
  [
    [u?.logbooks, 'logbook'],
    [u?.checklists, 'checklist'],
    [u?.reviews, 'ulasan'],
  ]
    .filter(([n]) => n)
    .map(([n, label]) => `${n} ${label}`)
    .join(', ')

export const postCount = (m) => m.routes.reduce((n, r) => n + r.posts.length, 0)

// ---- tampilan kecil ----

export const formatRp = (n) => (n == null ? 'Harga belum diisi' : `Rp${Number(n).toLocaleString('id-ID')}`)
export const hasCoord = (p) => p?.lat != null && p?.lng != null
export const coordText = (p) => (hasCoord(p) ? `${p.lat}, ${p.lng}` : null)
export const placeText = (m) => [m.location, m.province].filter(Boolean).join(' · ')

// "2,1" → "2,1 km"; teks yang sudah bersatuan dibiarkan
export const distanceText = (v) => {
  const t = (v ?? '').trim()
  return /^\d+([.,]\d+)?$/.test(t) ? `${t} km` : t
}

// ---- pemandu: disimpan satu teks "Pilihan. keterangan" (backend hanya punya satu kolom) ----

export function parseGuide(text) {
  if (!text) return { choice: '', note: '' }
  const m = /^(Wajib|Disarankan|Tidak wajib)(?:\.\s*([\s\S]*))?$/.exec(text.trim())
  return m ? { choice: m[1], note: m[2] ?? '' } : { choice: '', note: text }
}

export function joinGuide(choice, note) {
  const n = note.trim()
  if (choice && n) return `${choice}. ${n}`
  return choice || n || null
}

// ---- waktu verifikasi gunung api: disimpan sebagai teks yang langsung tampil ke pengunjung ----

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

// "2026-11-24T08:30" → "24 Nov 2026, 08.30 WIB"
export function verifiedText(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local ?? '')
  if (!m) return null
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}, ${m[4]}.${m[5]} WIB`
}

// kebalikan verifiedText; teks lain (data lama) → null, teks aslinya dipertahankan oleh form
export function verifiedLocal(text) {
  const m = /^(\d{1,2}) (\w{3}) (\d{4}), (\d{2})\.(\d{2}) WIB$/.exec(text ?? '')
  const month = m ? MONTHS.indexOf(m[2]) : -1
  if (month < 0) return ''
  return `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4]}:${m[5]}`
}

// ---- form gunung ----

const s = (v) => (v == null ? '' : String(v))
const orNull = (v) => (v.trim() ? v.trim() : null)
const HTTPS = /^https:\/\/\S+\.\S+$/

export function toMountainForm(m) {
  const sar = m?.emergency?.find((e) => e.type === 'sar')
  const clinic = m?.emergency?.find((e) => e.type === 'clinic')
  const guide = parseGuide(m?.hikingInfo?.guide)
  return {
    name: s(m?.name),
    province: s(m?.province),
    location: s(m?.location),
    elevation: s(m?.elevation),
    difficulty: m?.difficulty ?? '',
    cover: s(m?.cover),
    description: s(m?.description),
    status: m?.status ?? 'open',
    isVolcano: Boolean(m?.volcano),
    volcanoLevel: m?.volcano?.level ?? null,
    sourceLabel: s(m?.volcano?.source?.label),
    sourceUrl: s(m?.volcano?.source?.url),
    verifiedAt: verifiedLocal(m?.volcano?.verifiedAt),
    registration: s(m?.hikingInfo?.registration),
    linkLabel: s(m?.hikingInfo?.officialLink?.label),
    linkUrl: s(m?.hikingInfo?.officialLink?.url),
    guideChoice: guide.choice,
    guideNote: guide.note,
    rules: s(m?.hikingInfo?.rules),
    bestTime: s(m?.hikingInfo?.bestTime),
    sarName: s(sar?.name),
    sarPhone: s(sar?.phone),
    clinicName: s(clinic?.name),
    clinicPhone: s(clinic?.phone),
    // lokasi cuaca BMKG: kode desa basecamp + nama yang ditampilkan ke pendaki
    weatherAdm4: m?.weather?.adm4 ?? '',
    weatherPlace: s(m?.weather?.place),
  }
}

// pesan per isian; kunci = nama isian form
export function validateMountain(f) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nama gunung wajib diisi'
  if (!f.province.trim()) e.province = 'Provinsi wajib diisi'
  if (!f.location.trim()) e.location = 'Lokasi/kabupaten wajib diisi'
  const ele = Number(f.elevation)
  if (!/^\d+$/.test(f.elevation.trim()) || ele < 1) e.elevation = 'Isi ketinggian dengan angka'
  else if (ele > 9000) e.elevation = 'Ketinggian tidak masuk akal'
  if (!f.difficulty) e.difficulty = 'Pilih tingkat kesulitan'
  if (f.cover.trim() && !previewableCover(f.cover.trim())) e.cover = 'Unggah foto, atau tempel tautan gambar yang diawali https://'
  if (f.linkUrl.trim() && !HTTPS.test(f.linkUrl.trim())) e.linkUrl = 'Tautan harus diawali https://'
  if (f.isVolcano) {
    if (!f.volcanoLevel) e.volcanoLevel = 'Pilih level aktivitas'
    if (f.sourceUrl.trim() && !HTTPS.test(f.sourceUrl.trim())) e.sourceUrl = 'Tautan harus diawali https://'
  }
  return e
}

// original = data gunung sebelum diubah: estimasi dan teks verifikasi lama ikut dikirim karena PUT mengganti semua isian
export function toMountainBody(f, original) {
  const link = (label, url) => (orNull(url) || orNull(label) ? { label: orNull(label), url: orNull(url) } : null)
  const info = {
    registration: orNull(f.registration),
    officialLink: link(f.linkLabel, f.linkUrl),
    guide: joinGuide(f.guideChoice, f.guideNote),
    rules: orNull(f.rules),
    bestTime: orNull(f.bestTime),
  }
  const emergency = [
    ['sar', f.sarName, f.sarPhone],
    ['clinic', f.clinicName, f.clinicPhone],
  ]
    .filter(([, name, phone]) => name.trim() || phone.trim())
    .map(([type, name, phone]) => ({ type, name: orNull(name), phone: orNull(phone) }))
  const oldVerified = original?.volcano?.verifiedAt ?? null
  return {
    name: f.name.trim(),
    location: f.location.trim(),
    province: f.province.trim(),
    elevation: Number(f.elevation),
    difficulty: f.difficulty,
    status: f.status,
    description: f.description.trim(),
    estimate: original?.estimate ?? null,
    cover: orNull(f.cover),
    volcano: f.isVolcano
      ? {
          level: f.volcanoLevel,
          // teks lama yang bukan dari form ini dipertahankan selama tanggal tidak diganti
          verifiedAt: verifiedText(f.verifiedAt) ?? (verifiedLocal(oldVerified) ? null : oldVerified),
          source: link(f.sourceLabel, f.sourceUrl),
        }
      : null,
    hikingInfo: Object.values(info).some((v) => v) ? info : null,
    emergency,
    weather: f.weatherAdm4 ? { adm4: f.weatherAdm4, place: orNull(f.weatherPlace) } : null,
  }
}

// ---- jalur & pos ----

const coordIn = (p) => ({ lat: s(p?.lat), lng: s(p?.lng) })
const coordOut = (c) => ({ lat: c.lat.trim() === '' ? null : Number(c.lat), lng: c.lng.trim() === '' ? null : Number(c.lng) })

export function toRouteForm(r) {
  return {
    name: s(r?.name),
    duration: s(r?.duration),
    price: s(r?.basecamp?.price),
    difficulty: r?.difficulty ?? '',
    description: s(r?.description),
    bcName: s(r?.basecamp?.name),
    bcWhatsapp: s(r?.basecamp?.whatsapp),
    bcPhone: s(r?.basecamp?.phone),
    bcAddress: s(r?.basecamp?.address),
    bcMapsUrl: s(r?.basecamp?.mapsUrl),
    bc: coordIn(r?.basecamp),
    summitName: r?.summit?.name ?? 'Puncak',
    summit: coordIn(r?.summit),
  }
}

// cek pasangan koordinat; prefix = kunci error (mis. 'bc' → bcLat/bcLng)
export function coordErrors(c, prefix, e) {
  const ok = (v, max) => v.trim() === '' || (/^-?\d+([.,]\d+)?$/.test(v.trim()) && Math.abs(Number(v.trim().replace(',', '.'))) <= max)
  if (!ok(c.lat, 90)) e[`${prefix}Lat`] = 'Latitude antara -90 dan 90'
  if (!ok(c.lng, 180)) e[`${prefix}Lng`] = 'Longitude antara -180 dan 180'
  if (!e[`${prefix}Lat`] && !e[`${prefix}Lng`] && (c.lat.trim() === '') !== (c.lng.trim() === '')) {
    e[`${prefix}${c.lat.trim() === '' ? 'Lat' : 'Lng'}`] = 'Isi latitude dan longitude bersamaan'
  }
  return e
}

export const normalizeCoord = (c) => ({ lat: c.lat.trim().replace(',', '.'), lng: c.lng.trim().replace(',', '.') })

export function validateRoute(f, otherNames) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nama jalur wajib diisi'
  else if (otherNames.some((n) => n.toLowerCase() === f.name.trim().toLowerCase())) e.name = 'Nama jalur sudah dipakai di gunung ini'
  if (!f.difficulty) e.difficulty = 'Pilih tingkat kesulitan jalur'
  if (f.price.trim() && !/^\d+$/.test(f.price.trim())) e.price = 'Isi angka saja'
  if (f.bcMapsUrl.trim() && !HTTPS.test(f.bcMapsUrl.trim())) e.bcMapsUrl = 'Tautan harus diawali https://'
  if (!f.summitName.trim()) e.summitName = 'Nama puncak wajib diisi'
  coordErrors(f.bc, 'bc', e)
  coordErrors(f.summit, 'summit', e)
  return e
}

const postOut = (p) => ({
  name: p.name,
  distance: p.distance ?? null,
  duration: p.duration ?? null,
  facilities: p.facilities ?? [],
  dangerNote: p.facilities?.includes('danger') ? (p.dangerNote ?? null) : null,
  lat: p.lat ?? null,
  lng: p.lng ?? null,
})

// body PUT/POST jalur dari data jalur server (dipakai saat pos atau peta berubah); path tidak ikut kecuali diberikan
export function routeBody(r, changes = {}) {
  const bc = r.basecamp
  return {
    name: r.name,
    difficulty: r.difficulty,
    duration: r.duration ?? null,
    description: r.description ?? '',
    basecamp: bc
      ? {
          name: bc.name ?? null,
          price: bc.price ?? null,
          address: bc.address ?? null,
          mapsUrl: bc.mapsUrl ?? null,
          whatsapp: bc.whatsapp ?? null,
          phone: bc.phone ?? null,
          lat: bc.lat ?? null,
          lng: bc.lng ?? null,
        }
      : null,
    summit: { name: r.summit?.name ?? 'Puncak', lat: r.summit?.lat ?? null, lng: r.summit?.lng ?? null },
    posts: (r.posts ?? []).map(postOut),
    ...changes,
  }
}

// body dari form Jalur; pos dan peta lama dibawa dari jalur aslinya
export function routeFormBody(f, original) {
  const bc = coordOut(normalizeCoord(f.bc))
  const summit = coordOut(normalizeCoord(f.summit))
  const basecamp = {
    name: orNull(f.bcName),
    price: f.price.trim() ? Number(f.price.trim()) : null,
    address: orNull(f.bcAddress),
    mapsUrl: orNull(f.bcMapsUrl),
    whatsapp: orNull(f.bcWhatsapp),
    phone: orNull(f.bcPhone),
    ...bc,
  }
  return {
    name: f.name.trim(),
    difficulty: f.difficulty,
    duration: orNull(f.duration),
    description: f.description.trim(),
    basecamp: Object.values(basecamp).some((v) => v != null) ? basecamp : null,
    summit: { name: f.summitName.trim(), ...summit },
    posts: (original?.posts ?? []).map(postOut),
  }
}

export function toPostForm(p) {
  return {
    name: s(p?.name),
    distance: s(p?.distance),
    duration: s(p?.duration),
    ...coordIn(p),
    facilities: p?.facilities ?? [],
    dangerNote: s(p?.dangerNote),
  }
}

export function validatePost(f, otherNames) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nama pos wajib diisi'
  else if (otherNames.some((n) => n.toLowerCase() === f.name.trim().toLowerCase())) e.name = 'Nama pos sudah dipakai di jalur ini'
  coordErrors(f, '', e)
  return e
}

export function postFormOut(f) {
  return postOut({
    name: f.name.trim(),
    distance: orNull(distanceText(f.distance)),
    duration: orNull(f.duration),
    facilities: f.facilities,
    dangerNote: orNull(f.dangerNote),
    ...coordOut(normalizeCoord(f)),
  })
}

// ---- GPX: cocokkan titik bernama (waypoint) ke basecamp, pos, dan puncak berdasarkan nama ----

const norm = (t) => (t ?? '').trim().toLowerCase()

export function matchWaypoints(route, waypoints) {
  const used = new Set()
  return waypoints.map((w) => {
    const n = norm(w.name)
    let target = null
    if (n && (n === 'basecamp' || n === norm(route.basecamp?.name))) target = { type: 'basecamp' }
    else if (n && (n === 'puncak' || n === norm(route.summit?.name))) target = { type: 'summit' }
    else {
      const i = route.posts.findIndex((p) => norm(p.name) === n)
      if (i >= 0) target = { type: 'post', index: i }
    }
    // satu titik tujuan hanya diisi oleh waypoint pertama yang cocok
    const key = target && `${target.type}${target.index ?? ''}`
    if (key && used.has(key)) target = null
    if (key) used.add(key)
    return { ...w, target }
  })
}

const EMPTY_BASECAMP = { name: null, price: null, address: null, mapsUrl: null, whatsapp: null, phone: null }
const round = (v) => Math.round(v * 1e6) / 1e6

// ---- GPX: waypoint yang tidak cocok tetapi berada di garis jalur → usulan pos baru ----

// waypoint lebih jauh dari ini dari garis dianggap bukan titik di jalur (mis. warung di desa)
export const WAYPOINT_ON_TRACK_M = 300
// waypoint sedekat ini dengan ujung garis dianggap basecamp/puncak, bukan pos
const TRACK_END_M = 100

// jarak sepanjang garis dari titik pertama sampai titik terdekat dengan (lat, lng)
function along(points, cumulative, lat, lng) {
  const { index, distance } = nearestOnPath(points, lat, lng)
  return { index, alongM: cumulative[index], offM: distance }
}

function cumulativeOf(points) {
  const out = [0]
  for (let i = 1; i < points.length; i++) {
    out.push(out[i - 1] + distanceMeters(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]))
  }
  return out
}

const kmText = (m) => `${(Math.round(m / 100) / 10).toLocaleString('id-ID', { minimumFractionDigits: 1 })} km`

// Waypoint yang namanya tidak cocok tetapi tepat di awal/ujung garis dipakai untuk basecamp/puncak,
// selama basecamp/puncak itu belum punya koordinat dan belum dicocokkan waypoint lain.
export function withTrackEnds(route, matches, points) {
  if (!points?.length) return matches
  const ends = [
    { type: 'basecamp', at: points[0], free: !hasCoord(route.basecamp) },
    { type: 'summit', at: points[points.length - 1], free: !hasCoord(route.summit) },
  ]
  const out = matches.map((w) => ({ ...w }))
  for (const end of ends) {
    if (!end.free || out.some((w) => w.target?.type === end.type)) continue
    const near = out
      .map((w, i) => ({ i, d: w.target ? Infinity : distanceMeters(w.lat, w.lng, end.at[0], end.at[1]) }))
      .filter((x) => x.d <= TRACK_END_M)
      .sort((a, b) => a.d - b.d)[0]
    if (near) out[near.i].target = { type: end.type, byPosition: true }
  }
  return out
}

// Usulan pos baru dari waypoint bernama yang belum cocok dengan basecamp/pos/puncak dan letaknya di garis.
// → [{ key, name, lat, lng, index, distance: "1,5 km" }] urut dari basecamp ke puncak
export function newPostCandidates(route, matches, points) {
  if (!points?.length) return []
  const cumulative = cumulativeOf(points)
  const total = cumulative[cumulative.length - 1]
  const taken = new Set(route.posts.map((p) => norm(p.name)))
  return matches
    .map((w, key) => ({ w, key }))
    .filter(({ w }) => !w.target && norm(w.name) && !taken.has(norm(w.name)))
    .map(({ w, key }) => ({ key, name: w.name.trim().slice(0, 60), lat: w.lat, lng: w.lng, ...along(points, cumulative, w.lat, w.lng) }))
    .filter((c) => c.offM <= WAYPOINT_ON_TRACK_M && c.alongM > TRACK_END_M && total - c.alongM > TRACK_END_M)
    .filter((c, i, all) => all.findIndex((o) => norm(o.name) === norm(c.name)) === i)
    .sort((a, b) => a.alongM - b.alongM)
    .map(({ key, name, lat, lng, index, alongM }) => ({ key, name, lat, lng, index, distance: kmText(alongM) }))
}

// isi koordinat jalur dari waypoint yang cocok, lalu sisipkan pos baru sesuai urutannya di garis
// → { body, filled, added }
export function applyWaypoints(route, matches, { newPosts = [], points = null } = {}) {
  const body = routeBody(route)
  const cumulative = points?.length ? cumulativeOf(points) : null
  let filled = 0
  for (const w of matches) {
    if (!w.target) continue
    const c = { lat: round(w.lat), lng: round(w.lng) }
    filled += 1
    if (w.target.type === 'basecamp') body.basecamp = { ...(body.basecamp ?? EMPTY_BASECAMP), ...c }
    else if (w.target.type === 'summit') body.summit = { ...body.summit, ...c }
    else {
      const post = body.posts[w.target.index]
      // jarak yang sudah diisi Admin tidak ditimpa; yang kosong dihitung dari garis
      const distance = post.distance ?? (cumulative ? kmText(along(points, cumulative, w.lat, w.lng).alongM) : null)
      body.posts[w.target.index] = { ...post, ...c, distance }
    }
  }

  const room = Math.max(0, MAX_POSTS - body.posts.length)
  const adding = newPosts.slice(0, room)
  if (adding.length && points?.length) {
    // pos lama tanpa koordinat tetap di belakang pos lama sebelumnya (urutannya tidak diketahui)
    let last = -1
    const existing = body.posts.map((p) => {
      if (hasCoord(p)) last = nearestOnPath(points, p.lat, p.lng).index
      return { post: p, index: last }
    })
    const fresh = adding.map((c) => ({
      post: postOut({ name: c.name, distance: c.distance, lat: round(c.lat), lng: round(c.lng) }),
      index: c.index,
      isNew: true,
    }))
    // urut stabil berdasarkan posisi di garis; seri: pos lama lebih dulu
    body.posts = [...existing, ...fresh]
      .map((x, order) => ({ ...x, order }))
      .sort((a, b) => a.index - b.index || (a.isNew ? 1 : 0) - (b.isNew ? 1 : 0) || a.order - b.order)
      .map((x) => x.post)
  }
  return { body, filled, added: adding.length, skipped: newPosts.length - adding.length }
}

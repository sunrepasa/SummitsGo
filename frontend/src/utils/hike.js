import { distanceMeters, nearestOnPath, FAR_AWAY_METERS, OFF_ROUTE_METERS } from './geo'

// Sesi pendakian yang sedang berjalan di halaman peta. Disimpan di perangkat (localStorage), bukan di server:
// halaman bisa tertutup, HP bisa mati layar, dan sinyal hampir selalu hilang di jalur. Saat halaman peta dibuka
// lagi, timer dan jejak dilanjutkan dari data ini. Hanya satu pendakian aktif dalam satu waktu.

const KEY = 'sg:hike'

// pendaki dianggap sudah di puncak / kembali di basecamp bila sedekat ini dengan titiknya
export const ARRIVE_METERS = 80
// titik jejak baru hanya dicatat bila bergeser sejauh ini dan akurasinya cukup baik
const TRACK_STEP_METERS = 15
const TRACK_MAX_ACCURACY = 60
const TRACK_MAX_POINTS = 3000

// kecepatan rata-rata pendaki bila jejak belum cukup untuk menghitungnya (km/jam, sudah termasuk istirahat pendek)
const DEFAULT_SPEED_KMH = 1.8

// Dibaca lewat useSyncExternalStore: localStorage adalah sumber datanya, komponen berlangganan perubahan.
// Salinan terakhir disimpan di memori, jadi tetap berjalan walau localStorage penuh atau diblokir.
const listeners = new Set()
let cache = { loaded: false, value: null }

export function readHike() {
  if (!cache.loaded) {
    let value
    try {
      const raw = JSON.parse(localStorage.getItem(KEY))
      value = raw && typeof raw.startedAt === 'number' ? raw : null
    } catch {
      value = null
    }
    cache = { loaded: true, value }
  }
  return cache.value
}

export function writeHike(hike) {
  cache = { loaded: true, value: hike }
  try {
    if (hike) localStorage.setItem(KEY, JSON.stringify(hike))
    else localStorage.removeItem(KEY)
  } catch {
    // penyimpanan penuh atau diblokir: sesi tetap berjalan selama halaman terbuka
  }
  listeners.forEach((fn) => fn())
}

export function subscribeHike(fn) {
  listeners.add(fn)
  // tab lain mengubah sesi (jarang, tapi supaya tidak saling menimpa)
  const onStorage = (e) => {
    if (e.key !== KEY) return
    cache = { loaded: false, value: null }
    fn()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

export function newHike(routeMap, { mapId, turnaroundAt }) {
  return {
    mapId,
    mountainId: routeMap.mountain.id,
    mountainName: routeMap.mountain.name,
    route: routeMap.route,
    startedAt: Date.now(),
    turnaroundAt: turnaroundAt ?? null,
    summitAt: null,
    track: [],
    walked: 0,
    // draf logbook dikirim saat sampai puncak: null | { status: 'pending' | 'draft' | 'confirmed', id }
    draft: null,
  }
}

// tambah titik jejak; mengembalikan hike yang sama bila tidak ada perubahan
export function addTrackPoint(hike, position) {
  if (!position || (position.accuracy ?? 0) > TRACK_MAX_ACCURACY) return hike
  const last = hike.track[hike.track.length - 1]
  const step = last ? distanceMeters(last[0], last[1], position.lat, position.lng) : 0
  if (last && step < TRACK_STEP_METERS) return hike
  const point = [Math.round(position.lat * 1e6) / 1e6, Math.round(position.lng * 1e6) / 1e6]
  const track = [...hike.track, point]
  return {
    ...hike,
    track: track.length > TRACK_MAX_POINTS ? track.filter((_, i) => i % 2 === 0) : track,
    walked: hike.walked + step,
  }
}

// jarak sepanjang jalur dari titik pertama sampai setiap titik (meter)
export function cumulativeDistances(path) {
  const out = [0]
  for (let i = 1; i < path.length; i++) {
    out.push(out[i - 1] + distanceMeters(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]))
  }
  return out
}

// Posisi pendaki terhadap jalur. Saat naik, tujuan berikutnya adalah pos di atas posisi; setelah puncak
// (descending), tujuannya pos di bawah sampai basecamp. Jarak dihitung sepanjang garis jalur, bukan garis lurus.
export function navigate(routeMap, cumulative, position, { descending = false } = {}) {
  const { index, distance: offRoute } = nearestOnPath(routeMap.path, position.lat, position.lng)
  const here = cumulative[index]
  const total = cumulative[cumulative.length - 1]
  const points = routeMap.checkpoints
  const next = descending
    ? [...points].reverse().find((c) => c.pathIndex < index) ?? null
    : points.find((c) => c.pathIndex > index) ?? null
  // jalur boleh punya garis tanpa koordinat basecamp/puncak (checkpoints kosong): pakai ujung-ujung garisnya
  const [startLat, startLng] = routeMap.path[0]
  const [endLat, endLng] = routeMap.path[routeMap.path.length - 1]
  const summit = points.find((c) => c.type === 'summit') ?? { lat: endLat, lng: endLng }
  const basecamp = points.find((c) => c.type === 'basecamp') ?? { lat: startLat, lng: startLng }
  return {
    index,
    offRoute,
    isFar: offRoute > FAR_AWAY_METERS,
    isOffRoute: offRoute > OFF_ROUTE_METERS,
    next,
    nextAlong: next ? Math.abs(cumulative[next.pathIndex] - here) : null,
    // sisa jarak ke tujuan akhir: puncak saat naik, basecamp saat turun
    remaining: descending ? here : total - here,
    progress: total ? here / total : 0,
    atSummit: distanceMeters(position.lat, position.lng, summit.lat, summit.lng) <= ARRIVE_METERS,
    atBasecamp: distanceMeters(position.lat, position.lng, basecamp.lat, basecamp.lng) <= ARRIVE_METERS * 2,
  }
}

// perkiraan waktu tempuh (ms) dari kecepatan rata-rata pendakian ini; jejak pendek memakai kecepatan bawaan
export function estimateMs(meters, hike, now) {
  if (meters == null) return null
  const elapsedH = hike ? (now - hike.startedAt) / 3600000 : 0
  let kmh = DEFAULT_SPEED_KMH
  if (hike && hike.walked > 500 && elapsedH > 0.25) kmh = Math.min(4, Math.max(0.8, hike.walked / 1000 / elapsedH))
  return (meters / 1000 / kmh) * 3600000
}

export function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

export function formatEta(ms) {
  if (ms == null) return ''
  const minutes = Math.max(1, Math.round(ms / 60000 / 5) * 5)
  if (minutes < 60) return `±${minutes} mnt`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `±${h} j ${m} mnt` : `±${h} jam`
}

export const timeOf = (ms) =>
  new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.')

// "HH:MM" pada hari yang sama dengan from → timestamp; bila jamnya sudah lewat dianggap besok
export function timeToday(text, from = Date.now()) {
  const [h, m] = String(text).split(':').map(Number)
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null
  const d = new Date(from)
  d.setHours(h, m, 0, 0)
  if (d.getTime() < from) d.setDate(d.getDate() + 1)
  return d.getTime()
}

export function sosMessage(routeMap, position) {
  const lat = position.lat.toFixed(5)
  const lng = position.lng.toFixed(5)
  const accuracy = position.accuracy ? ` (akurasi ±${Math.round(position.accuracy)} m)` : ''
  return (
    `DARURAT. Saya di ${routeMap.mountain.name} jalur ${routeMap.route}. ` +
    `Lokasi ${lat}, ${lng}${accuracy} pukul ${timeOf(position.timestamp)}. ` +
    `https://maps.google.com/?q=${lat},${lng}`
  )
}

// draf yang belum terkirim saat pendakian diselesaikan (tidak ada sinyal); dikirim saat online
const QUEUE_KEY = 'sg:hikeDrafts'

export function readDraftQueue() {
  try {
    const list = JSON.parse(localStorage.getItem(QUEUE_KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function writeDraftQueue(list) {
  try {
    if (list.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(list))
    else localStorage.removeItem(QUEUE_KEY)
  } catch {
    // diabaikan: paling buruk draf tidak terkirim dan bisa ditambah manual
  }
}

// arah dari titik a ke b dalam derajat dari utara (0 = utara, 90 = timur)
export function bearingDeg([lat1, lng1], [lat2, lng2]) {
  const toRad = (d) => (d * Math.PI) / 180
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2))
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

// Arah jalan menurut garis jalur: dari titik terdekat ke titik ±60 m di depan (naik) atau di belakang (turun).
// Lebih stabil daripada arah GPS yang meloncat-loncat saat berjalan pelan.
const LOOK_AHEAD_METERS = 60
export function routeHeading(routeMap, cumulative, index, descending = false) {
  const path = routeMap.path
  const step = descending ? -1 : 1
  let j = index
  while (j + step >= 0 && j + step < path.length && Math.abs(cumulative[j] - cumulative[index]) < LOOK_AHEAD_METERS) j += step
  if (j === index) return null
  return bearingDeg(path[index], path[j])
}

// sudut baru dibuat bersambung dengan sudut sebelumnya (350° → 10° menjadi 370°), supaya
// transisi CSS memutar lewat jalan terpendek, bukan hampir satu putaran penuh
export function continuousAngle(previous, next) {
  if (previous == null || next == null) return next
  const delta = ((((next - previous) % 360) + 540) % 360) - 180
  return previous + delta
}

import { XMLParser } from 'fast-xml-parser'
import { AppError } from './AppError.js'
import { distanceMeters } from './geo.js'

// Pembaca berkas GPX untuk pratinjau jalur (POST /admin/routes/gpx-preview). Tidak menyimpan apa pun:
// Admin memilih satu jejak di layar, lalu garisnya dikirim lewat PUT /routes/:routeId sebagai path.

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  // elemen yang bisa muncul sekali atau berkali-kali selalu dibaca sebagai array
  isArray: (name) => ['trk', 'trkseg', 'trkpt', 'rte', 'rtept', 'wpt'].includes(name),
  // GPX tidak memakai entitas DOCTYPE; dimatikan supaya berkas berbahaya tidak bisa memperbesar dirinya
  processEntities: false,
})

const badGpx = () =>
  new AppError('Berkas tidak bisa dibaca. Pastikan formatnya .gpx dan berisi jejak jalur (track), bukan hanya titik pos.', 'VALIDATION_ERROR', 400)

// titik dengan lat/lon yang sah saja; empat angka desimal cukup untuk jalur pendakian (sekitar 11 m)
function toPoint(raw) {
  const lat = Number(raw?.lat)
  const lng = Number(raw?.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return [Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6]
}

const textOf = (value) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')

function summarize(name, points) {
  let meters = 0
  for (let i = 1; i < points.length; i++) {
    meters += distanceMeters(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1])
  }
  return {
    name,
    pointCount: points.length,
    distanceKm: Math.round(meters / 100) / 10,
    // jarak rata-rata antar titik; mockup memperingatkan bila lebih dari 50 m (posisi pengguna bisa meleset)
    avgSpacingM: points.length > 1 ? Math.round(meters / (points.length - 1)) : 0,
    points,
  }
}

export function parseGpx(buffer) {
  let doc
  try {
    doc = parser.parse(buffer.toString('utf8'), true)
  } catch {
    throw badGpx()
  }
  const gpx = doc?.gpx
  if (!gpx) throw badGpx()

  const tracks = []
  ;(gpx.trk ?? []).forEach((trk, i) => {
    // segmen dalam satu jejak digabung menjadi satu garis
    const points = (trk.trkseg ?? []).flatMap((seg) => (seg.trkpt ?? []).map(toPoint)).filter(Boolean)
    if (points.length >= 2) tracks.push(summarize(textOf(trk.name) || `Jejak ${i + 1}`, points))
  })
  // sebagian aplikasi menyimpan jalur sebagai route (rte), bukan track
  ;(gpx.rte ?? []).forEach((rte, i) => {
    const points = (rte.rtept ?? []).map(toPoint).filter(Boolean)
    if (points.length >= 2) tracks.push(summarize(textOf(rte.name) || `Rute ${i + 1}`, points))
  })
  if (!tracks.length) throw badGpx()

  const waypoints = (gpx.wpt ?? [])
    .map((w) => {
      const point = toPoint(w)
      return point ? { name: textOf(w.name) || null, lat: point[0], lng: point[1] } : null
    })
    .filter(Boolean)

  return { tracks, waypoints }
}

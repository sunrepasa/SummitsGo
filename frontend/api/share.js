// Pratinjau tautan khusus (WhatsApp, Telegram, X, dll.). Bot pratinjau tidak menjalankan JavaScript, jadi
// untuk /e/:slug, /u/:username, /mountain/:id, dan /join/:code halaman index.html dikirim dari sini dengan
// meta Open Graph yang sudah diisi data asli. Pengunjung biasa tetap mendapat aplikasi yang sama.
// Data diambil dari endpoint publik, jadi entri/profil privat tidak pernah bocor ke pratinjau.

const SITE = 'https://summitsgo.vercel.app'
const API = (process.env.VITE_API_URL || 'https://summitsgo-api.vercel.app/api/v1').replace(/\/$/, '')
const DEFAULT_IMAGE = `${SITE}/og-image.jpg`
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

const esc = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

function day(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

function dateRange(start, end) {
  if (!end || end === start) return day(start)
  const [y1, m1] = start.split('-').map(Number)
  const [y2, m2, d2] = end.split('-').map(Number)
  if (y1 === y2 && m1 === m2) return `${Number(start.slice(8))}–${d2} ${MONTHS[m2 - 1]} ${y2}`
  return `${day(start)} – ${day(end)}`
}

const mdpl = (m) => (m ? `${Number(m).toLocaleString('id-ID')} mdpl` : '')
const join = (...parts) => parts.filter(Boolean).join(' · ')

async function getJson(path) {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(4000) })
  if (!res.ok) return null
  return res.json()
}

// Setiap jenis tautan menghasilkan { title, description, image, url }; null = pakai meta bawaan
const BUILDERS = {
  async entry(slug) {
    const e = await getJson(`/public/entries/${encodeURIComponent(slug)}`)
    if (!e) return null
    const m = e.mountain ?? {}
    const crew = (e.crew?.length ?? 0) + (e.hiddenCrewCount ?? 0)
    return {
      title: `${m.name} via ${e.route} · Logbook ${e.owner?.name ?? ''}`.trim(),
      description: join(
        dateRange(e.startDate, e.endDate),
        mdpl(m.elevation),
        crew > 1 ? `${crew} pendaki` : '',
        e.verified ? 'Pendakian terverifikasi' : '',
        e.likes ? `${e.likes} suka` : '',
      ),
      image: e.photos?.[0]?.url || m.cover || DEFAULT_IMAGE,
      type: 'article',
    }
  },

  async user(username) {
    const data = await getJson(`/public/users/${encodeURIComponent(username)}`)
    if (!data) return null
    const u = data.user
    const entries = data.entries ?? []
    const peaks = new Set(entries.map((e) => e.mountain?.id)).size
    const highest = Math.max(0, ...entries.map((e) => e.mountain?.elevation ?? 0))
    const stats = join(
      `${entries.length} pendakian`,
      peaks ? `${peaks} gunung` : '',
      highest ? `tertinggi ${mdpl(highest)}` : '',
    )
    return {
      title: `${u.name} (@${u.username})${u.isPro ? ' · Pro' : ''} · SummitsGo`,
      description: u.bio ? `${clip(u.bio, 120)} — ${stats}` : `Logbook pendakian ${u.name}: ${stats}.`,
      image: entries.find((e) => e.photos?.length)?.photos[0].url || DEFAULT_IMAGE,
      type: 'profile',
    }
  },

  async mountain(id) {
    const m = await getJson(`/mountains/${encodeURIComponent(id)}`)
    if (!m) return null
    const status = { open: 'Jalur buka', quota_full: 'Kuota penuh', closed: 'Jalur tutup' }[m.status]
    return {
      title: `${m.name} (${mdpl(m.elevation)}) · SummitsGo`,
      description: join(
        [m.location, m.province].filter(Boolean).join(', '),
        status,
        m.reviewCount ? `★ ${m.rating} dari ${m.reviewCount} ulasan` : '',
        'Info jalur, basecamp, dan cuaca BMKG',
      ),
      image: m.cover || DEFAULT_IMAGE,
    }
  },

  async invite(code) {
    const inv = await getJson(`/invites/${encodeURIComponent(code)}`)
    if (!inv) return null
    const m = inv.mountain ?? {}
    return {
      title: `${inv.invitedBy} mengajakmu mendaki ${m.name ?? 'gunung'}`,
      description: join(
        inv.route ? `Jalur ${inv.route}` : '',
        inv.plannedDate ? day(inv.plannedDate) : 'Tanggal belum ditentukan',
        `${inv.members?.length ?? 1} anggota`,
        'Gabung ke checklist kelompok di SummitsGo',
      ),
      image: m.cover || DEFAULT_IMAGE,
    }
  },
}

function metaBlock({ title, description, image, url, type = 'website' }) {
  const t = esc(title)
  const d = esc(description)
  const i = esc(image)
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="SummitsGo" />`,
    `<meta property="og:locale" content="id_ID" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:image" content="${i}" />`,
    `<meta property="og:image:alt" content="${t}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${i}" />`,
  ].join('\n    ')
}

// index.html hasil build diambil dari situs ini sendiri (file statis, tidak lewat fungsi ini lagi)
let shellCache = null
async function shell(origin) {
  if (shellCache) return shellCache
  const res = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(4000) })
  if (!res.ok) throw new Error(`index.html ${res.status}`)
  shellCache = await res.text()
  return shellCache
}

export default async function handler(req, res) {
  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`
  const { type, key } = req.query
  const path = { entry: '/e/', user: '/u/', mountain: '/mountain/', invite: '/join/' }[type]

  let html
  try {
    html = await shell(origin)
  } catch (err) {
    console.error('[share] gagal mengambil index.html:', err.message)
    res.statusCode = 302
    res.setHeader('Location', '/')
    return res.end()
  }

  let meta = null
  if (path && key) {
    try {
      meta = await BUILDERS[type](String(key))
    } catch (err) {
      console.error('[share] gagal mengambil data:', err.message)
    }
  }

  if (meta) {
    const block = metaBlock({ ...meta, url: `${SITE}${path}${encodeURIComponent(String(key))}` })
    html = html.replace(/<!-- meta:start -->[\s\S]*?<!-- meta:end -->/, block)
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // bot pratinjau disajikan dari cache CDN; data terbaru menyusul paling lambat 10 menit
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400')
  res.end(html)
}

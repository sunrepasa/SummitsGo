// Prakiraan cuaca BMKG (API publik, tanpa key): https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=<kode desa>
// Isi: 3 hari ke depan, per 3 jam, untuk satu desa/kelurahan (kode wilayah Kemendagri, mis. 52.03.10.2001).
// Batas BMKG 60 permintaan/menit per IP, jadi hasilnya disimpan di memori 1 jam (BMKG memperbarui
// analisisnya 2x sehari). Saat BMKG tidak bisa dihubungi, data terakhir tetap dipakai (maks. 12 jam).
// Wajib mencantumkan BMKG sebagai sumber data di tampilan.

const API = 'https://api.bmkg.go.id/publik/prakiraan-cuaca'
const FRESH_MS = 60 * 60 * 1000
const STALE_MS = 12 * 60 * 60 * 1000
export const ADM4_PATTERN = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/

// kode cuaca BMKG → ikon SummitsGo. Urutan SEVERITY dipakai untuk ringkasan harian: yang terburuk
// ditampilkan, karena bagi pendaki hujan atau petir di jam mana pun lebih penting daripada cerah.
const ICON_BY_CODE = {
  0: 'sun', 1: 'partly', 2: 'partly', 3: 'cloud', 4: 'cloud',
  5: 'fog', 10: 'fog', 45: 'fog',
  60: 'rain', 61: 'rain', 80: 'rain', 63: 'heavy-rain',
  95: 'storm', 97: 'storm',
}
const SEVERITY = ['sun', 'partly', 'cloud', 'fog', 'rain', 'heavy-rain', 'storm']
const iconOf = (code) => ICON_BY_CODE[code] ?? 'cloud'

// pemanggil HTTP dipisah supaya tes bisa menggantinya (tes tidak pernah memanggil BMKG sungguhan)
export const bmkgClient = {
  async fetchForecast(adm4) {
    const response = await fetch(`${API}?adm4=${encodeURIComponent(adm4)}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'SummitsGo/1.0' },
      signal: AbortSignal.timeout(10000),
    })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`BMKG ${response.status}`)
    return response.json()
  },
}

const cache = new Map() // adm4 → { at, value }
export const clearWeatherCache = () => cache.clear()

// "2026-12-09 10:00:00" (waktu setempat dari BMKG) → { date: '2026-12-09', time: '10:00', hour: 10 }
const splitLocal = (local) => {
  const [date, clock = '00:00'] = String(local).split(' ')
  return { date, time: clock.slice(0, 5), hour: Number(clock.slice(0, 2)) }
}

const round1 = (n) => Math.round(n * 10) / 10

export function normalizeForecast(raw) {
  const block = raw?.data?.[0]
  if (!block) return null
  const loc = block.lokasi ?? raw.lokasi ?? {}
  const slots = (block.cuaca ?? []).flat().filter((s) => s && s.local_datetime)

  const byDay = new Map()
  for (const s of slots) {
    const { date, time, hour } = splitLocal(s.local_datetime)
    if (!byDay.has(date)) byDay.set(date, [])
    byDay.get(date).push({
      time,
      night: hour < 6 || hour >= 18,
      temp: s.t ?? null,
      icon: iconOf(s.weather),
      desc: s.weather_desc ?? null,
      humidity: s.hu ?? null,
      windKmh: s.ws ?? null,
      windFrom: s.wd ?? null,
      rainMm: s.tp ?? null,
      cloudPct: s.tcc ?? null,
    })
  }

  const days = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, hours]) => {
      const temps = hours.map((h) => h.temp).filter((t) => t != null)
      const worst = hours.reduce((w, h) => (SEVERITY.indexOf(h.icon) > SEVERITY.indexOf(w.icon) ? h : w), hours[0])
      return {
        date,
        min: temps.length ? Math.min(...temps) : null,
        max: temps.length ? Math.max(...temps) : null,
        icon: worst.icon,
        desc: worst.desc,
        rainMm: round1(hours.reduce((sum, h) => sum + (h.rainMm ?? 0), 0)),
        hours,
      }
    })

  // peringatan untuk pendaki: hujan lebat atau hujan petir di jam mana pun
  const alerts = days.flatMap((d) =>
    d.hours.filter((h) => h.icon === 'storm' || h.icon === 'heavy-rain').map((h) => ({ date: d.date, time: h.time, icon: h.icon, desc: h.desc })),
  )

  const analysis = slots[0]?.analysis_date
  return {
    location: {
      adm4: loc.adm4 ?? null,
      desa: loc.desa ?? null,
      kecamatan: loc.kecamatan ?? null,
      kotkab: loc.kotkab ?? null,
      provinsi: loc.provinsi ?? null,
    },
    // analysis_date BMKG dalam UTC tanpa zona
    updatedAt: analysis ? new Date(`${analysis}Z`).toISOString() : null,
    days,
    alerts,
  }
}

// Prakiraan ter-normalisasi; null bila kode tidak dikenal BMKG. Galat jaringan dilempar bila tidak ada cadangan.
export async function getForecast(adm4) {
  const hit = cache.get(adm4)
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.value
  try {
    const value = normalizeForecast(await bmkgClient.fetchForecast(adm4))
    cache.set(adm4, { at: Date.now(), value })
    return value
  } catch (err) {
    if (hit && Date.now() - hit.at < STALE_MS) return hit.value
    throw err
  }
}

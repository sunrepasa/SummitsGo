import { AppError } from '../utils/AppError.js'
import { getForecast } from '../utils/bmkg.js'
import { listRegions } from '../utils/regions.js'

const unavailable = (what) => new AppError(`${what} sedang tidak bisa diambil. Coba lagi sebentar lagi.`, 'WEATHER_UNAVAILABLE', 502)

// GET /admin/regions?parent= — pemilih lokasi cuaca: provinsi → kab/kota → kecamatan → desa
export async function getRegions(req, res) {
  try {
    res.json(await listRegions(req.valid.query.parent))
  } catch {
    throw unavailable('Daftar wilayah')
  }
}

// GET /admin/weather/preview?adm4= — memastikan kode desa dikenal BMKG sebelum disimpan ke gunung
export async function previewWeather(req, res) {
  let forecast
  try {
    forecast = await getForecast(req.valid.query.adm4)
  } catch {
    throw unavailable('Prakiraan cuaca BMKG')
  }
  if (!forecast) throw new AppError('BMKG belum punya prakiraan untuk desa ini. Pilih desa lain di dekat basecamp.', 'NOT_FOUND', 404)
  res.json({ available: true, source: 'BMKG', place: null, ...forecast })
}

import request from 'supertest'
import app from '../src/app.js'
import Mountain from '../src/models/Mountain.js'
import { bmkgClient, clearWeatherCache } from '../src/utils/bmkg.js'
import { clearRegionCache, regionClient } from '../src/utils/regions.js'
import { createAdmin, createMountain, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Cuaca BMKG dan pemilih wilayah. BMKG dan wilayah.id diganti tiruan: tes tidak memanggil layanan luar.
const api = '/api/v1'
const ADM4 = '52.03.10.2001'
const original = { bmkg: { ...bmkgClient }, region: { ...regionClient } }
let bmkgCalls

// bentuk respons BMKG yang sebenarnya (dipangkas): data[0].lokasi + cuaca[hari][slot 3 jam]
const slot = (local, weather, t, extra = {}) => ({
  local_datetime: local,
  analysis_date: '2026-12-09T00:00:00',
  t,
  weather,
  weather_desc: { 1: 'Cerah Berawan', 3: 'Berawan', 61: 'Hujan Sedang', 95: 'Hujan Petir' }[weather],
  hu: 80,
  ws: 6.5,
  wd: 'NE',
  tp: weather >= 60 ? 2.4 : 0,
  tcc: 70,
  ...extra,
})
const bmkgSample = {
  lokasi: { adm4: ADM4 },
  data: [
    {
      lokasi: { adm4: ADM4, desa: 'Sembalun Lawang', kecamatan: 'Sembalun', kotkab: 'Lombok Timur', provinsi: 'Nusa Tenggara Barat' },
      cuaca: [
        [slot('2026-12-09 13:00:00', 1, 22), slot('2026-12-09 16:00:00', 61, 19), slot('2026-12-09 19:00:00', 3, 16)],
        [slot('2026-12-10 07:00:00', 1, 15), slot('2026-12-10 13:00:00', 95, 21)],
      ],
    },
  ],
}

beforeEach(() => {
  clearWeatherCache()
  clearRegionCache()
  bmkgCalls = []
  bmkgClient.fetchForecast = async (adm4) => {
    bmkgCalls.push(adm4)
    return adm4 === ADM4 ? bmkgSample : null
  }
  regionClient.fetchList = async (path) =>
    path === 'provinces' ? [{ code: '52', name: 'Nusa Tenggara Barat' }] : path === 'villages/52.03.10' ? [{ code: ADM4, name: 'Sembalun Lawang' }] : []
})
afterAll(() => {
  Object.assign(bmkgClient, original.bmkg)
  Object.assign(regionClient, original.region)
})

const as = (who) => ({ Authorization: `Bearer ${who.token}` })

describe('GET /mountains/:id/weather', () => {
  test('belum diatur Admin → available false, tanpa memanggil BMKG', async () => {
    await createMountain()
    const res = await request(app).get(`${api}/mountains/batur/weather`)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ available: false, source: 'BMKG', place: null, days: [], alerts: [] })
    expect(bmkgCalls).toHaveLength(0)
  })

  test('prakiraan BMKG diringkas per hari (suhu min/maks, kondisi terburuk, hujan) + peringatan petir', async () => {
    await createMountain({ weather: { adm4: ADM4, place: 'Desa Sembalun Lawang (basecamp Sembalun)' } })
    const res = await request(app).get(`${api}/mountains/batur/weather`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      available: true,
      source: 'BMKG',
      place: 'Desa Sembalun Lawang (basecamp Sembalun)',
      location: { adm4: ADM4, desa: 'Sembalun Lawang', kecamatan: 'Sembalun' },
      updatedAt: '2026-12-09T00:00:00.000Z',
    })
    const [today, tomorrow] = res.body.days
    expect(today).toMatchObject({ date: '2026-12-09', min: 16, max: 22, icon: 'rain', desc: 'Hujan Sedang', rainMm: 2.4 })
    expect(today.hours[2]).toMatchObject({ time: '19:00', night: true, temp: 16, icon: 'cloud', humidity: 80, windKmh: 6.5, windFrom: 'NE' })
    expect(tomorrow).toMatchObject({ date: '2026-12-10', icon: 'storm' })
    expect(res.body.alerts).toEqual([{ date: '2026-12-10', time: '13:00', icon: 'storm', desc: 'Hujan Petir' }])
  })

  test('disimpan sementara: permintaan berikutnya tidak memanggil BMKG lagi', async () => {
    await createMountain({ weather: { adm4: ADM4, place: null } })
    await request(app).get(`${api}/mountains/batur/weather`)
    await request(app).get(`${api}/mountains/batur/weather`)
    expect(bmkgCalls).toEqual([ADM4])
  })

  test('BMKG tidak bisa dihubungi dan belum ada data tersimpan → 502 WEATHER_UNAVAILABLE', async () => {
    await createMountain({ weather: { adm4: ADM4, place: null } })
    bmkgClient.fetchForecast = async () => {
      throw new Error('BMKG 503')
    }
    const res = await request(app).get(`${api}/mountains/batur/weather`)
    expect([res.status, res.body.code]).toEqual([502, 'WEATHER_UNAVAILABLE'])
  })
})

describe('Admin: lokasi cuaca', () => {
  test('wilayah bertingkat dan pratinjau hanya untuk Admin; kode yang tidak dikenal BMKG → 404', async () => {
    const admin = await createAdmin()
    const sayz = await createUser()

    expect((await request(app).get(`${api}/admin/regions`).set(as(sayz))).status).toBe(403)
    const provinces = await request(app).get(`${api}/admin/regions`).set(as(admin))
    expect(provinces.body).toEqual([{ code: '52', name: 'Nusa Tenggara Barat' }])
    const villages = await request(app).get(`${api}/admin/regions?parent=52.03.10`).set(as(admin))
    expect(villages.body).toEqual([{ code: ADM4, name: 'Sembalun Lawang' }])
    expect((await request(app).get(`${api}/admin/regions?parent=52.03.10.2001`).set(as(admin))).status).toBe(400)

    const preview = await request(app).get(`${api}/admin/weather/preview?adm4=${ADM4}`).set(as(admin))
    expect(preview.status).toBe(200)
    expect(preview.body.location.desa).toBe('Sembalun Lawang')
    const unknown = await request(app).get(`${api}/admin/weather/preview?adm4=11.11.11.1111`).set(as(admin))
    expect(unknown.status).toBe(404)
    expect((await request(app).get(`${api}/admin/weather/preview?adm4=abc`).set(as(admin))).status).toBe(400)
  })

  test('lokasi cuaca disimpan lewat edit gunung; kosong = dilepas', async () => {
    const admin = await createAdmin()
    const body = { name: 'Gunung Rinjani', location: 'Lombok Timur', province: 'Nusa Tenggara Barat', elevation: 3726, difficulty: 'hard' }
    const created = await request(app)
      .post(`${api}/mountains`)
      .set(as(admin))
      .send({ ...body, weather: { adm4: ADM4, place: 'Desa Sembalun Lawang' } })
    expect(created.status).toBe(201)
    expect(created.body.weather).toEqual({ adm4: ADM4, place: 'Desa Sembalun Lawang' })
    expect(created.body.missing.general).not.toContain('weather')

    const bad = await request(app).put(`${api}/mountains/rinjani`).set(as(admin)).send({ ...body, weather: { adm4: '5203' } })
    expect(bad.status).toBe(400)

    const cleared = await request(app).put(`${api}/mountains/rinjani`).set(as(admin)).send({ ...body, weather: null })
    expect(cleared.body.weather).toBeNull()
    expect((await Mountain.findOne({ slug: 'rinjani' }).lean()).weather).toBeNull()
  })
})

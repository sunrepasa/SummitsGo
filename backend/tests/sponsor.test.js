import request from 'supertest'
import app from '../src/app.js'
import Promotion from '../src/models/Promotion.js'
import { toDateOnly } from '../src/utils/date.js'
import { createAdmin } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Fase 9d: klik slide sponsor dan tautan afiliasi (FR-017).

const api = '/api/v1'
const day = (offset) => toDateOnly(new Date(Date.now() + offset * 24 * 60 * 60 * 1000))
const make = (overrides = {}) =>
  Promotion.create({
    mode: 'text',
    type: 'sponsor',
    title: 'Diskon tenda',
    cta: 'Lihat',
    bg: 0,
    to: 'https://example.com/promo',
    external: true,
    published: true,
    ...overrides,
  })
const click = (id) => request(app).post(`${api}/promotions/${id}/click`)

describe('POST /promotions/:id/click', () => {
  test('tanpa login: 204 dan clicks bertambah; klik bersamaan tidak hilang', async () => {
    const slide = await make()
    const res = await click(slide._id)
    expect(res.status).toBe(204)
    expect(res.text).toBe('')
    await Promise.all(Array.from({ length: 5 }, () => click(slide._id)))
    expect((await Promotion.findById(slide._id).lean()).clicks).toBe(6)
  })

  test('slide draf, terjadwal, berakhir, tidak ada, atau id salah: 404 dan tidak dihitung', async () => {
    const draft = await make({ published: false })
    const scheduled = await make({ startAt: day(3) })
    const ended = await make({ endAt: day(-2) })
    for (const id of [draft._id, scheduled._id, ended._id, '665f1c2a9b1e8a0012345678', 'abc']) {
      const res = await click(id)
      expect(res.status).toBe(404)
      expect(res.body.code).toBe('NOT_FOUND')
    }
    expect(await Promotion.countDocuments({ clicks: { $gt: 0 } })).toBe(0)
  })

  test('Admin melihat clicks per slide; beranda publik tidak memuat clicks', async () => {
    const admin = await createAdmin()
    const slide = await make()
    await click(slide._id)
    await click(slide._id)
    // slide lama tanpa field clicks dibaca 0
    await Promotion.collection.insertOne({ mode: 'text', type: 'info', title: 'Lama', to: '/search', published: false, order: 9 })

    const res = await request(app).get(`${api}/admin/promotions`).set({ Authorization: `Bearer ${admin.token}` })
    const byTitle = Object.fromEntries(res.body.items.map((p) => [p.title, p.clicks]))
    expect(byTitle).toEqual({ 'Diskon tenda': 2, Lama: 0 })

    const pub = await request(app).get(`${api}/promotions`)
    expect(pub.body[0]).not.toHaveProperty('clicks')
  })

  test('mengubah slide tidak mengosongkan clicks', async () => {
    const admin = await createAdmin()
    const slide = await make()
    await click(slide._id)
    const res = await request(app)
      .put(`${api}/admin/promotions/${slide._id}`)
      .set({ Authorization: `Bearer ${admin.token}` })
      .send({ mode: 'text', type: 'sponsor', title: 'Diskon tenda 50%', cta: 'Lihat', bg: 0, to: 'https://example.com/promo' })
    expect(res.status).toBe(200)
    expect(res.body.clicks).toBe(1)
  })
})

describe('GET /affiliate-links', () => {
  test('tanpa login: daftar tautan mitra yang ditandai contoh', async () => {
    const res = await request(app).get(`${api}/affiliate-links`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ isExample: true, label: 'Tautan mitra' })
    expect(res.body.items.map((i) => i.key)).toEqual(['jacket', 'water', 'battery'])
    for (const item of res.body.items) {
      expect(item).toEqual({ key: expect.any(String), name: expect.any(String), store: expect.any(String), url: expect.stringMatching(/^https:\/\/example\.com\//) })
    }
  })
})

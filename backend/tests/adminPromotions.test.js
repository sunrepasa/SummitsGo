import fs from 'node:fs'
import path from 'node:path'
import request from 'supertest'
import app from '../src/app.js'
import { env } from '../src/config/env.js'
import Promotion from '../src/models/Promotion.js'
import { toDateOnly } from '../src/utils/date.js'
import { FAKE_IMAGE, PNG_1PX, createAdmin, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H6. Promosi Beranda

const api = '/api/v1'
const base = `${api}/admin/promotions`
const textSlide = { mode: 'text', eyebrow: 'Kabar terbaru', title: 'Jalur Batur dibuka', cta: 'Lihat', bg: 1, to: '/mountain/batur' }
const day = (offset) => toDateOnly(new Date(Date.now() + offset * 24 * 60 * 60 * 1000))
const fileExists = (url) => fs.existsSync(path.join(env.uploadDir, path.basename(url)))

async function setup() {
  const admin = await createAdmin()
  const sayz = await createUser()
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { admin, sayz, as }
}

const make = (overrides = {}, i = 0) =>
  Promotion.create({ mode: 'text', title: `Slide ${i}`, cta: 'Lihat', bg: 0, to: '/search', published: true, order: i, ...overrides })

// kirim slide sebagai multipart (field teks + gambar)
function multipart(req, fields, files = {}) {
  for (const [key, value] of Object.entries(fields)) req.field(key, String(value))
  for (const [key, buffer] of Object.entries(files)) req.attach(key, buffer, `${key}.png`)
  return req
}

describe('POST /admin/promotions', () => {
  test('mode text (JSON): 201, draf, ditaruh paling akhir', async () => {
    const { admin, as } = await setup()
    await make({}, 0)
    const res = await request(app).post(base).set(as(admin)).send(textSlide)
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      mode: 'text',
      type: 'info',
      title: 'Jalur Batur dibuka',
      bg: 1,
      focus: 'center',
      image: null,
      external: false,
      published: false,
      status: 'draft',
      order: 1,
    })
  })

  test('mode image (multipart): gambar desktop dan mobile tersimpan', async () => {
    const { admin, as } = await setup()
    const req = request(app).post(base).set(as(admin))
    const res = await multipart(req, { mode: 'image', alt: 'Promo musim kemarau', to: '/search', published: 'true' }, { imageDesktop: PNG_1PX, imageMobile: PNG_1PX })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ mode: 'image', title: null, bg: null, alt: 'Promo musim kemarau', published: true, status: 'live' })
    expect(res.body.imageDesktop).toMatch(/\/uploads\/.+\.png$/)
    expect(fileExists(res.body.imageMobile)).toBe(true)
  })

  test('mode image tanpa gambar mobile 400; gambar palsu 400 dan tidak ada berkas tertinggal', async () => {
    const { admin, as } = await setup()
    const noMobile = await multipart(request(app).post(base).set(as(admin)), { mode: 'image', alt: 'Promo', to: '/search' }, { imageDesktop: PNG_1PX })
    expect(noMobile.status).toBe(400)
    expect(noMobile.body.message).toContain('gambar mobile')

    const before = fs.existsSync(env.uploadDir) ? fs.readdirSync(env.uploadDir).length : 0
    const fake = await multipart(request(app).post(base).set(as(admin)), { mode: 'image', alt: 'Promo', to: '/search' }, { imageDesktop: PNG_1PX, imageMobile: FAKE_IMAGE })
    expect(fake.status).toBe(400)
    expect(fs.readdirSync(env.uploadDir).length).toBe(before)
    expect(await Promotion.countDocuments()).toBe(0)
  })

  test.each([
    ['sponsor tanpa https', { ...textSlide, type: 'sponsor', to: 'http://toko.com' }, 'Tautan slide sponsor harus diawali https://'],
    ['bukan sponsor pakai URL luar', { ...textSlide, to: 'https://toko.com' }, 'Tautan harus rute di dalam aplikasi, misalnya /search'],
    ['mode text tanpa judul', { ...textSlide, title: '' }, 'Judul slide wajib diisi'],
    ['mode text tanpa warna', { ...textSlide, bg: undefined }, 'Pilih warna latar (0-4)'],
    ['warna di luar 0-4', { ...textSlide, bg: 5 }, 'Warna latar hanya 0-4'],
    ['judul > 70', { ...textSlide, title: 'x'.repeat(71) }, 'Judul maksimal 70 karakter'],
    ['mode image tanpa alt', { mode: 'image', to: '/search' }, 'Teks alternatif gambar wajib diisi'],
    ['tanggal selesai sebelum mulai', { ...textSlide, startAt: '2026-12-20', endAt: '2026-12-10' }, 'Tanggal selesai tidak boleh sebelum tanggal mulai'],
  ])('%s → 400', async (_label, body, message) => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send(body)
    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR', message })
  })

  test('sponsor dengan https: external true', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send({ ...textSlide, type: 'sponsor', to: 'https://toko-outdoor.com/promo' })
    expect(res.status).toBe(201)
    expect(res.body.external).toBe(true)
  })

  test('slide ke-6 yang ditayangkan 409 PROMOTION_SLOTS_FULL; slide berakhir tidak memakai slot', async () => {
    const { admin, as } = await setup()
    for (let i = 0; i < 4; i++) await make({}, i)
    await make({ startAt: new Date(`${day(10)}T00:00:00Z`) }, 4) // terjadwal tetap memakai slot
    await make({ endAt: new Date(`${day(-3)}T00:00:00Z`) }, 5) // sudah berakhir
    const res = await request(app).post(base).set(as(admin)).send({ ...textSlide, published: true })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe('PROMOTION_SLOTS_FULL')
    const draft = await request(app).post(base).set(as(admin)).send(textSlide)
    expect(draft.status).toBe(201)
  })

  test('pengguna biasa 403', async () => {
    const { sayz, as } = await setup()
    expect((await request(app).post(base).set(as(sayz)).send(textSlide)).status).toBe(403)
  })
})

describe('GET /admin/promotions dan GET /promotions', () => {
  test('admin melihat semua slide dengan status; publik hanya yang tayang hari ini', async () => {
    const { admin, as } = await setup()
    await make({ title: 'Tayang' }, 2)
    await make({ title: 'Terjadwal', startAt: new Date(`${day(5)}T00:00:00Z`) }, 1)
    await make({ title: 'Berakhir', endAt: new Date(`${day(-1)}T00:00:00Z`) }, 3)
    await make({ title: 'Draf', published: false }, 4)
    await make({ title: 'Tayang Pertama', endAt: new Date(`${day(0)}T00:00:00Z`) }, 0)

    const adminRes = await request(app).get(base).set(as(admin))
    expect(adminRes.status).toBe(200)
    expect(adminRes.body.total).toBe(5)
    expect(adminRes.body.counts).toEqual({ live: 2, scheduled: 1, ended: 1, draft: 1 })
    expect(adminRes.body.items.map((s) => s.status)).toEqual(['live', 'scheduled', 'live', 'ended', 'draft'])

    const pub = await request(app).get(`${api}/promotions`)
    expect(pub.status).toBe(200)
    expect(pub.body.map((s) => s.title)).toEqual(['Tayang Pertama', 'Tayang'])
    expect(Object.keys(pub.body[0]).sort()).toEqual(
      ['alt', 'bg', 'cta', 'external', 'eyebrow', 'focus', 'id', 'image', 'imageDesktop', 'imageMobile', 'mode', 'title', 'to', 'type'].sort(),
    )
  })
})

describe('PUT /admin/promotions/:id', () => {
  test('ganti gambar latar menghapus berkas lama; removeImage menghapus gambar', async () => {
    const { admin, as } = await setup()
    const created = await multipart(request(app).post(base).set(as(admin)), textSlide, { image: PNG_1PX })
    const oldImage = created.body.image
    expect(fileExists(oldImage)).toBe(true)

    const replaced = await multipart(request(app).put(`${base}/${created.body.id}`).set(as(admin)), { ...textSlide, title: 'Judul baru' }, { image: PNG_1PX })
    expect(replaced.status).toBe(200)
    expect(replaced.body.title).toBe('Judul baru')
    expect(replaced.body.image).not.toBe(oldImage)
    expect(fileExists(oldImage)).toBe(false)

    const kept = await request(app).put(`${base}/${created.body.id}`).set(as(admin)).send(textSlide)
    expect(kept.body.image).toBe(replaced.body.image)

    const removed = await request(app).put(`${base}/${created.body.id}`).set(as(admin)).send({ ...textSlide, removeImage: true })
    expect(removed.body.image).toBeNull()
    expect(fileExists(replaced.body.image)).toBe(false)
  })

  test('ganti mode text → image wajib unggah dua gambar', async () => {
    const { admin, as } = await setup()
    const slide = await make({}, 0)
    const res = await request(app).put(`${base}/${slide._id}`).set(as(admin)).send({ mode: 'image', alt: 'Promo', to: '/search' })
    expect(res.status).toBe(400)
    expect(res.body.message).toContain('gambar desktop')
  })

  test('menayangkan lewat PUT saat slot penuh 409; id tidak ada 404', async () => {
    const { admin, as } = await setup()
    for (let i = 0; i < 5; i++) await make({}, i)
    const draft = await make({ published: false }, 5)
    const res = await request(app).put(`${base}/${draft._id}`).set(as(admin)).send({ ...textSlide, published: true })
    expect(res.status).toBe(409)
    expect((await request(app).put(`${base}/6500a1b2c3d4e5f678904501`).set(as(admin)).send(textSlide)).status).toBe(404)
  })
})

describe('PATCH /admin/promotions/:id/publish', () => {
  test('tayangkan dan jadikan draf; slot penuh 409; slide yang sudah tayang boleh disimpan ulang', async () => {
    const { admin, as } = await setup()
    const slides = []
    for (let i = 0; i < 5; i++) slides.push(await make({}, i))
    const draft = await make({ published: false }, 5)
    const full = await request(app).patch(`${base}/${draft._id}/publish`).set(as(admin)).send({ published: true })
    expect(full.status).toBe(409)
    expect(full.body.code).toBe('PROMOTION_SLOTS_FULL')

    expect((await request(app).patch(`${base}/${slides[0]._id}/publish`).set(as(admin)).send({ published: true })).status).toBe(200)
    const off = await request(app).patch(`${base}/${slides[0]._id}/publish`).set(as(admin)).send({ published: false })
    expect(off.body).toMatchObject({ published: false, status: 'draft' })
    const on = await request(app).patch(`${base}/${draft._id}/publish`).set(as(admin)).send({ published: true })
    expect(on.body.status).toBe('live')
  })

  test('published bukan boolean 400, id rusak 404', async () => {
    const { admin, as } = await setup()
    const slide = await make({}, 0)
    expect((await request(app).patch(`${base}/${slide._id}/publish`).set(as(admin)).send({ published: 'ya' })).status).toBe(400)
    expect((await request(app).patch(`${base}/bukan-id/publish`).set(as(admin)).send({ published: true })).status).toBe(404)
  })
})

describe('PUT /admin/promotions/order', () => {
  test('simpan urutan baru', async () => {
    const { admin, as } = await setup()
    const [a, b, c] = [await make({ title: 'A' }, 0), await make({ title: 'B' }, 1), await make({ title: 'C' }, 2)]
    const res = await request(app).put(`${base}/order`).set(as(admin)).send({ ids: [c, a, b].map((s) => String(s._id)) })
    expect(res.status).toBe(200)
    expect(res.body.items.map((s) => s.title)).toEqual(['C', 'A', 'B'])
    expect(res.body.items.map((s) => s.order)).toEqual([0, 1, 2])
  })

  test('id kurang, dobel, atau asing → 400', async () => {
    const { admin, as } = await setup()
    const [a, b] = [await make({}, 0), await make({}, 1)]
    for (const ids of [[a._id], [a._id, a._id], [a._id, '6500a1b2c3d4e5f678904501'], [a._id, b._id, '6500a1b2c3d4e5f678904501']]) {
      const res = await request(app).put(`${base}/order`).set(as(admin)).send({ ids: ids.map(String) })
      expect(res.status).toBe(400)
    }
  })
})

describe('DELETE /admin/promotions/:id', () => {
  test('hapus slide beserta gambarnya, lalu 404', async () => {
    const { admin, as } = await setup()
    const created = await multipart(request(app).post(base).set(as(admin)), { mode: 'image', alt: 'Promo', to: '/search' }, { imageDesktop: PNG_1PX, imageMobile: PNG_1PX })
    const res = await request(app).delete(`${base}/${created.body.id}`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.message).toBe('Slide dihapus')
    expect(fileExists(created.body.imageDesktop)).toBe(false)
    expect(fileExists(created.body.imageMobile)).toBe(false)
    expect((await request(app).delete(`${base}/${created.body.id}`).set(as(admin))).status).toBe(404)
  })
})

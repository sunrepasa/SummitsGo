import request from 'supertest'
import app from '../src/app.js'
import Checklist from '../src/models/Checklist.js'
import Logbook from '../src/models/Logbook.js'
import Promotion from '../src/models/Promotion.js'
import Review from '../src/models/Review.js'
import User from '../src/models/User.js'
import { toDateOnly } from '../src/utils/date.js'
import { createAdmin, createChecklist, createLogbook, createMountain, createRoute, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H8. Dashboard dan Laporan

const api = '/api/v1'
const DAY = 24 * 60 * 60 * 1000
const ago = (days) => new Date(Date.now() - days * DAY)
const planDay = (offset) => new Date(`${toDateOnly(new Date(Date.now() + offset * DAY))}T00:00:00.000Z`)
// createdAt dijaga Mongoose (immutable), jadi diubah langsung lewat driver
const backdate = (model, id, date) => model.collection.updateOne({ _id: id }, { $set: { createdAt: date } })
const review = (user, mountain, overrides = {}) =>
  Review.create({ user_id: user._id, mountain_id: mountain._id, route: 'Pura Jati', rating: 4, text: 'Jalurnya jelas dan pemandangannya bagus.', ...overrides })

async function setup() {
  const batur = await createMountain({ rating: 4.5, reviewCount: 2 })
  await createRoute(batur)
  const abang = await createMountain({ slug: 'abang', name: 'Gunung Abang', province: 'Bali', status: 'closed' })
  await createMountain({ slug: 'arsip', name: 'Gunung Arsip', archivedAt: new Date() })
  const admin = await createAdmin()
  const sayz = await createUser()
  const rani = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' })
  const old = await createUser({ name: 'Lama', username: 'lama', email: 'lama@email.com' })
  await backdate(User, old.user._id, ago(10)) // periode sebelumnya (7 hari)
  await User.updateOne({ _id: sayz.user._id }, { $set: { savedMountains: [batur._id, abang._id] } })
  await User.updateOne({ _id: rani.user._id }, {
    $set: { savedMountains: [batur._id], warnings: [{ reason: 'spam', note: '', at: new Date() }, { reason: 'spam', note: '', at: new Date() }] },
  })

  const l1 = await createLogbook(sayz.user, batur, { verified: true })
  await createLogbook(sayz.user, batur, { isDraft: true }) // draf tidak dihitung
  const l3 = await createLogbook(rani.user, abang, { startDate: '2026-08-01' })
  await backdate(Logbook, l3._id, ago(40))

  await createChecklist(batur, sayz.user, { plannedDate: planDay(2), members: [rani.user] })
  await createChecklist(abang, rani.user, { plannedDate: planDay(10) }) // di luar 7 hari
  await review(sayz.user, batur, { status: 'pending' })
  await review(rani.user, batur, { status: 'approved' })

  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, abang, admin, sayz, rani, l1, as }
}

describe('GET /admin/stats', () => {
  test('perlu tindakan, ringkasan dengan pembanding, status gunung, rencana 7 hari, grafik', async () => {
    const { admin, as } = await setup()
    const res = await request(app).get(`${api}/admin/stats`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.days).toBe(7)
    expect(res.body.to).toBe(toDateOnly(new Date()))

    expect(res.body.todo).toEqual({
      pendingReviews: 1,
      flaggedEntries: 0,
      flaggedProfiles: 0,
      incompleteMountains: 2, // Batur dan Abang belum lengkap; gunung arsip tidak dihitung
      warnedUsers: 1,
      promotionsEmpty: true,
    })

    expect(res.body.summary).toEqual({
      users: { current: 2, previous: 1, change: 1 },
      logbooks: { current: 1, previous: 0, change: 1 },
      checklists: { current: 2, previous: 0, change: 2 },
      reviews: { current: 2, previous: 0, change: 2 },
      revenue: { current: 0, previous: 0, change: 0 },
      proUsers: { active: 0 },
    })

    expect(res.body.mountains.map((m) => m.id)).toEqual(['abang', 'batur'])
    expect(res.body.mountains[1]).toEqual({ id: 'batur', name: 'Gunung Batur', status: 'open', plans: { checklists: 1, hikers: 2 } })
    expect(res.body.mountains[0].plans).toEqual({ checklists: 0, hikers: 0 })

    expect(res.body.plans.total).toEqual({ checklists: 1, hikers: 2 })
    expect(res.body.plans.byDay).toHaveLength(7)
    expect(res.body.plans.byDay[2]).toMatchObject({ date: toDateOnly(new Date(Date.now() + 2 * DAY)), checklists: 1, hikers: 2 })

    expect(res.body.chart).toHaveLength(7)
    const today = res.body.chart[6]
    expect(today).toEqual({ date: res.body.to, users: 2, logbooks: 1, checklists: 2, reviews: 2 })
  })

  test('days=30 memasukkan data lebih lama; promosi tayang membuat promotionsEmpty false', async () => {
    const { admin, as } = await setup()
    await Promotion.create({ mode: 'text', title: 'Halo', cta: 'Lihat', bg: 0, to: '/search', published: true })
    const res = await request(app).get(`${api}/admin/stats?days=30`).set(as(admin))
    expect(res.body.days).toBe(30)
    expect(res.body.chart).toHaveLength(30)
    expect(res.body.summary.users).toEqual({ current: 3, previous: 0, change: 3 })
    expect(res.body.summary.logbooks).toEqual({ current: 1, previous: 1, change: 0 })
    expect(res.body.todo.promotionsEmpty).toBe(false)
  })

  test('days selain 7/30/90 → 400; pengguna biasa 403', async () => {
    const { admin, sayz, as } = await setup()
    const bad = await request(app).get(`${api}/admin/stats?days=14`).set(as(admin))
    expect(bad.status).toBe(400)
    expect(bad.body.message).toBe('Periode hanya boleh 7, 30, atau 90 hari')
    expect((await request(app).get(`${api}/admin/stats`).set(as(sayz))).status).toBe(403)
  })
})

describe('GET /admin/reports/mountains', () => {
  test('JSON per gunung (tanpa gunung arsip), default 30 hari', async () => {
    const { admin, as } = await setup()
    const res = await request(app).get(`${api}/admin/reports/mountains`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.days).toBe(30)
    expect(res.body.items.map((r) => r.id)).toEqual(['abang', 'batur'])
    expect(res.body.items[1]).toEqual({
      id: 'batur',
      name: 'Gunung Batur',
      province: 'Bali',
      status: 'open',
      logbooks: 1,
      verifiedLogbooks: 1,
      checklists: 1,
      newReviews: 1,
      rating: 4.5,
      reviewCount: 2,
      saves: 2,
    })
    expect(res.body.items[0]).toMatchObject({ id: 'abang', logbooks: 0, checklists: 1, saves: 1 })

    const ninety = await request(app).get(`${api}/admin/reports/mountains?days=90`).set(as(admin))
    expect(ninety.body.items[0].logbooks).toBe(1)
  })

  test('CSV: pemisah titik koma, desimal koma, BOM, nama berkas', async () => {
    const { admin, as } = await setup()
    await Checklist.deleteMany({})
    const res = await request(app).get(`${api}/admin/reports/mountains?format=csv&days=7`).set(as(admin)).buffer(true).parse((r, cb) => {
      let data = ''
      r.setEncoding('utf8')
      r.on('data', (chunk) => (data += chunk))
      r.on('end', () => cb(null, data))
    })
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('text/csv')
    expect(res.headers['content-disposition']).toBe(`attachment; filename="laporan-gunung-7hari-${toDateOnly(new Date())}.csv"`)
    const lines = res.body.replace(/^﻿/, '').trim().split('\r\n')
    expect(res.body.startsWith('﻿')).toBe(true)
    expect(lines[0]).toBe('Gunung;Provinsi;Status;Logbook;Logbook Terverifikasi;Checklist Dibuat;Ulasan Baru;Rating;Jumlah Ulasan;Disimpan')
    expect(lines[1]).toBe('Gunung Abang;Bali;Jalur Tutup;0;0;0;0;0,0;0;1')
    expect(lines[2]).toBe('Gunung Batur;Bali;Jalur Buka;1;1;0;1;4,5;2;2')
  })

  test('format salah → 400', async () => {
    const { admin, as } = await setup()
    const res = await request(app).get(`${api}/admin/reports/mountains?format=pdf`).set(as(admin))
    expect(res.status).toBe(400)
    expect(res.body.message).toBe('Format hanya boleh json atau csv')
  })
})

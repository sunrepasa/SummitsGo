import request from 'supertest'
import app from '../src/app.js'
import Notification from '../src/models/Notification.js'
import Payment from '../src/models/Payment.js'
import User from '../src/models/User.js'
import { midtrans } from '../src/utils/midtrans.js'
import { createAdmin, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Fase 9c: H9 Pembayaran (Admin) dan tambahan dashboard.

const api = '/api/v1'
const DAY = 24 * 60 * 60 * 1000
const as = (who) => ({ Authorization: `Bearer ${who.token}` })

let seq = 0
const payment = (user, overrides = {}) =>
  Payment.create({
    user_id: user.user._id,
    plan: 'pro_30',
    amount: 19000,
    source: 'gateway',
    orderId: `SG-TES-${++seq}`,
    status: 'paid',
    paidAt: new Date(),
    ...overrides,
  })

async function setup() {
  const admin = await createAdmin()
  const sayz = await createUser()
  const budi = await createUser({ name: 'Budi Santoso', username: 'budi', email: 'budi@email.com' })
  return { admin, sayz, budi }
}

const setPro = (who, body, by) => request(app).post(`${api}/admin/users/${who.user._id}/pro`).set(as(by)).send(body)

describe('GET /admin/payments', () => {
  test('daftar terbaru di atas, lengkap dengan pengguna; pendapatan hanya gateway lunas di periode', async () => {
    const { admin, sayz, budi } = await setup()
    await payment(sayz, { amount: 19000 })
    await payment(budi, { plan: 'pro_365', amount: 149000 })
    await payment(sayz, { status: 'pending', paidAt: null })
    await payment(sayz, { source: 'admin', amount: 0, reason: 'hadiah lomba' })
    // lunas 40 hari lalu: di luar periode 30 hari, tidak muncul dan tidak dihitung
    await payment(budi, { paidAt: new Date(Date.now() - 40 * DAY), createdAt: new Date(Date.now() - 40 * DAY) })

    const res = await request(app).get(`${api}/admin/payments`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(4)
    expect(res.body.items).toHaveLength(4)
    expect(res.body.items[0]).toMatchObject({ source: 'admin', reason: 'hadiah lomba', user: { username: 'sayz', name: 'Sayz' } })
    expect(res.body.items[3]).toMatchObject({ plan: 'pro_30', label: 'Pro 30 hari', amount: 19000, status: 'paid' })
    expect(res.body.revenue).toMatchObject({ days: 30, amount: 168000, count: 2 })
  })

  test('filter status, kata kunci (nama, email, orderId), dan halaman', async () => {
    const { admin, sayz, budi } = await setup()
    await payment(sayz)
    await payment(budi, { orderId: 'SG-CARI-AKU' })
    await payment(budi, { status: 'expired', paidAt: null })

    const get = (query) => request(app).get(`${api}/admin/payments?${query}`).set(as(admin))
    expect((await get('status=expired')).body.total).toBe(1)
    expect((await get('q=budi')).body.total).toBe(2)
    expect((await get('q=sayz@email')).body.total).toBe(1)
    expect((await get('q=cari-aku')).body.items[0].orderId).toBe('SG-CARI-AKU')
    const paged = await get('limit=2&page=2')
    expect(paged.body).toMatchObject({ total: 3 })
    expect(paged.body.items).toHaveLength(1)
    // filter tidak mengubah total pendapatan periode
    expect((await get('status=expired')).body.revenue.amount).toBe(38000)
  })

  test('query salah 400; tanpa token 401; pengguna biasa 403', async () => {
    const { admin, sayz } = await setup()
    expect((await request(app).get(`${api}/admin/payments?status=lunas`).set(as(admin))).status).toBe(400)
    expect((await request(app).get(`${api}/admin/payments?days=14`).set(as(admin))).status).toBe(400)
    expect((await request(app).get(`${api}/admin/payments`)).status).toBe(401)
    expect((await request(app).get(`${api}/admin/payments`).set(as(sayz))).status).toBe(403)
  })
})

describe('POST /admin/users/:id/pro', () => {
  test('beri Pro: 201, tercatat source admin amount 0, pengguna diberi tahu', async () => {
    const { admin, sayz } = await setup()
    const res = await setPro(sayz, { plan: 'pro_30', reason: 'Pemenang lomba foto' }, admin)
    expect(res.status).toBe(201)
    expect(res.body.isPro).toBe(true)
    expect(new Date(res.body.proUntil).getTime() - Date.now()).toBeGreaterThan(29 * DAY)
    expect(res.body.payment).toMatchObject({ plan: 'pro_30', amount: 0, source: 'admin', status: 'paid' })

    const saved = await Payment.findOne({ user_id: sayz.user._id }).lean()
    expect(saved.reason).toBe('Pemenang lomba foto')
    expect(saved.orderId).toMatch(/^ADM-/)
    expect(await Notification.countDocuments({ user_id: sayz.user._id, type: 'pro_activated' })).toBe(1)

    // detail pengguna di Admin ikut menampilkan status Pro
    const detail = await request(app).get(`${api}/admin/users/${sayz.user._id}`).set(as(admin))
    expect(detail.body).toMatchObject({ isPro: true, proUntil: res.body.proUntil })
  })

  test('beri Pro saat masih Pro menambah dari proUntil', async () => {
    const { admin, sayz } = await setup()
    const until = new Date(Date.now() + 10 * DAY)
    await User.updateOne({ _id: sayz.user._id }, { proUntil: until })
    const res = await setPro(sayz, { plan: 'pro_30', reason: 'Kompensasi gangguan' }, admin)
    expect(new Date(res.body.proUntil).getTime()).toBe(until.getTime() + 30 * DAY)
  })

  test('cabut Pro: 200, proUntil kosong, tercatat revoked dengan sisa masa yang dibatalkan', async () => {
    const { admin, sayz } = await setup()
    const until = new Date(Date.now() + 10 * DAY)
    await User.updateOne({ _id: sayz.user._id }, { proUntil: until })
    const res = await setPro(sayz, { revoke: true, reason: 'Refund disetujui' }, admin)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ isPro: false, proUntil: null })
    expect(res.body.payment).toMatchObject({ plan: null, amount: 0, source: 'admin', status: 'revoked', periodEnd: until.toISOString() })
    expect((await User.findById(sayz.user._id).lean()).proUntil).toBeNull()

    // dicabut lagi saat sudah tidak Pro: 409, tidak ada catatan baru
    const again = await setPro(sayz, { revoke: true, reason: 'Refund disetujui' }, admin)
    expect(again.status).toBe(409)
    expect(again.body.code).toBe('NOT_PRO')
    expect(await Payment.countDocuments({ status: 'revoked' })).toBe(1)
  })

  test('tanpa reason, tanpa plan/revoke, atau keduanya: 400', async () => {
    const { admin, sayz } = await setup()
    for (const body of [{ plan: 'pro_30' }, { revoke: true, reason: '  ' }, { reason: 'x' }, { plan: 'pro_30', revoke: true, reason: 'x' }, { plan: 'pro_7', reason: 'x' }]) {
      const res = await setPro(sayz, body, admin)
      expect(res.status).toBe(400)
      expect(res.body.code).toBe('VALIDATION_ERROR')
    }
    expect(await Payment.countDocuments()).toBe(0)
  })

  test('pengguna tidak ada atau akun Admin: 404; tanpa token 401; pengguna biasa 403', async () => {
    const { admin, sayz } = await setup()
    expect((await request(app).post(`${api}/admin/users/abc/pro`).set(as(admin)).send({ plan: 'pro_30', reason: 'x' })).status).toBe(404)
    expect((await setPro(admin, { plan: 'pro_30', reason: 'x' }, admin)).status).toBe(404)
    expect((await request(app).post(`${api}/admin/users/${sayz.user._id}/pro`).send({ plan: 'pro_30', reason: 'x' })).status).toBe(401)
    expect((await setPro(sayz, { plan: 'pro_30', reason: 'x' }, sayz)).status).toBe(403)
  })
})

describe('GET /admin/stats (tambahan Fase 9)', () => {
  test('ringkasan berisi pendapatan periode dan jumlah pengguna Pro aktif', async () => {
    const { admin, sayz, budi } = await setup()
    await payment(sayz, { amount: 19000 })
    await payment(budi, { amount: 149000, paidAt: new Date(Date.now() - 10 * DAY) }) // periode sebelumnya
    await payment(budi, { source: 'admin', amount: 0 })
    await User.updateOne({ _id: sayz.user._id }, { proUntil: new Date(Date.now() + DAY) })
    await User.updateOne({ _id: budi.user._id }, { proUntil: new Date(Date.now() - DAY) })

    const res = await request(app).get(`${api}/admin/stats`).set(as(admin))
    expect(res.body.summary.revenue).toEqual({ current: 19000, previous: 149000, change: -130000 })
    expect(res.body.summary.proUsers).toEqual({ active: 1 })
  })
})

describe('POST /admin/payments/:id/sync', () => {
  const originalGetStatus = midtrans.getStatus
  afterEach(() => {
    midtrans.getStatus = originalGetStatus
  })
  const sync = (p, by) => request(app).post(`${api}/admin/payments/${p._id}/sync`).set(as(by))

  test('pending yang ternyata lunas di Midtrans → paid, Pro aktif, changed true', async () => {
    const { admin, sayz } = await setup()
    const p = await payment(sayz, { status: 'pending', paidAt: null })
    midtrans.getStatus = async () => ({ transaction_status: 'settlement', fraud_status: 'accept', gross_amount: '19000.00' })
    const res = await sync(p, admin)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'paid', previousStatus: 'pending', changed: true, user: { username: 'sayz' }, checkedAt: expect.any(String) })
    expect((await User.findById(sayz.user._id).lean()).proUntil.getTime()).toBeGreaterThan(Date.now() + 29.9 * DAY)
    expect(await Notification.countDocuments({ type: 'pro_activated' })).toBe(1)
  })

  test('masih pending di Midtrans → tidak berubah; Midtrans gagal dihubungi → 502', async () => {
    const { admin, sayz } = await setup()
    const p = await payment(sayz, { status: 'pending', paidAt: null })
    midtrans.getStatus = async () => ({ transaction_status: 'pending', gross_amount: '19000.00' })
    expect((await sync(p, admin)).body).toMatchObject({ status: 'pending', changed: false })
    midtrans.getStatus = async () => {
      throw new Error('jaringan putus')
    }
    const failed = await sync(p, admin)
    expect(failed.status).toBe(502)
    expect(failed.body.code).toBe('PAYMENT_FAILED')
  })

  test('pembayaran yang tidak pending dikembalikan apa adanya tanpa menanyakan Midtrans; id asal 404; bukan admin 403', async () => {
    const { admin, sayz } = await setup()
    const p = await payment(sayz)
    midtrans.getStatus = async () => {
      throw new Error('tidak boleh dipanggil')
    }
    expect((await sync(p, admin)).body).toMatchObject({ status: 'paid', changed: false })
    expect((await request(app).post(`${api}/admin/payments/asal/sync`).set(as(admin))).status).toBe(404)
    expect((await sync(p, sayz)).status).toBe(403)
  })
})

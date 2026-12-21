import request from 'supertest'
import app from '../src/app.js'
import { env } from '../src/config/env.js'
import Notification from '../src/models/Notification.js'
import Payment from '../src/models/Payment.js'
import User from '../src/models/User.js'
import { midtrans, signatureOf } from '../src/utils/midtrans.js'
import { createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Fase 9b: checkout Midtrans, webhook, riwayat pembayaran, pengingat Pro.
// Midtrans diganti tiruan: tes tidak pernah memanggil layanan luar.

const api = '/api/v1'
const DAY = 24 * 60 * 60 * 1000
const SERVER_KEY = 'SB-Mid-server-TIRUAN-UNTUK-TES'
const original = { ...midtrans }
let snapCalls
let chargeCalls
let cancelCalls
// status yang "dilaporkan" Midtrans tiruan per orderId; tidak ada = Midtrans belum mengenal order itu
let gatewayStatus

beforeEach(() => {
  env.midtrans.serverKey = SERVER_KEY
  snapCalls = []
  chargeCalls = []
  cancelCalls = []
  gatewayStatus = {}
  midtrans.createTransaction = async (input) => {
    snapCalls.push(input)
    return { token: 'tok-tiruan', redirectUrl: `https://app.sandbox.midtrans.com/snap/v4/redirection/${input.orderId}` }
  }
  midtrans.charge = async (input) => {
    chargeCalls.push(input)
    const instructions =
      input.method === 'qris'
        ? { type: 'qris', qrString: '00020101021226', qrUrl: 'https://api.sandbox.midtrans.com/v2/qris/x/qr-code' }
        : { type: 'va', bank: 'bca', vaNumber: '12345678901' }
    return { instructions, expiresAt: new Date(Date.now() + 30 * 60 * 1000) }
  }
  midtrans.getStatus = async (orderId) => gatewayStatus[orderId] ?? null
  midtrans.cancel = async (orderId) => {
    cancelCalls.push(orderId)
  }
})
afterAll(() => {
  Object.assign(midtrans, original)
  env.midtrans.serverKey = ''
})

const as = (who) => ({ Authorization: `Bearer ${who.token}` })

// notifikasi seperti yang dikirim Midtrans, lengkap dengan signature yang benar
function notification(payment, overrides = {}) {
  const body = {
    order_id: payment.orderId,
    status_code: '200',
    gross_amount: `${payment.amount}.00`,
    transaction_status: 'settlement',
    fraud_status: 'accept',
    ...overrides,
  }
  return { ...body, signature_key: overrides.signature_key ?? signatureOf(body, SERVER_KEY) }
}
const settled = (payment) => ({ transaction_status: 'settlement', fraud_status: 'accept', gross_amount: `${payment.amount}.00` })
const sendWebhook = (body) => request(app).post(`${api}/billing/webhook`).send(body)

async function checkout(who, body = { plan: 'pro_30' }) {
  const res = await request(app).post(`${api}/billing/checkout`).set(as(who)).send(body)
  return { res, payment: res.body.paymentId ? await Payment.findById(res.body.paymentId).lean() : null }
}

describe('POST /billing/checkout', () => {
  test('201 { paymentId, orderId, redirectUrl }; amount selalu dari server walau klien mengirim nilai lain', async () => {
    const sayz = await createUser()
    const { res, payment } = await checkout(sayz, { plan: 'pro_365', amount: 1 })
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ paymentId: expect.any(String), orderId: expect.stringMatching(/^SG-/), redirectUrl: expect.stringContaining('midtrans.com') })
    expect(payment.redirectUrl).toBe(res.body.redirectUrl)
    expect(payment).toMatchObject({ plan: 'pro_365', amount: 149000, source: 'gateway', status: 'pending' })
    expect(snapCalls[0]).toMatchObject({ orderId: res.body.orderId, amount: 149000, customer: { name: 'Sayz', email: 'sayz@email.com' } })
  })

  test('plan tidak dikenal 400; tanpa token 401', async () => {
    const sayz = await createUser()
    const bad = await request(app).post(`${api}/billing/checkout`).set(as(sayz)).send({ plan: 'pro_7' })
    expect(bad.status).toBe(400)
    expect(bad.body.message).toBe('Paket hanya boleh pro_30 atau pro_365')
    expect((await request(app).post(`${api}/billing/checkout`).send({ plan: 'pro_30' })).status).toBe(401)
  })

  test('Midtrans gagal → 502 PAYMENT_FAILED dan pembayaran ditandai failed', async () => {
    const sayz = await createUser()
    midtrans.createTransaction = async () => {
      throw new Error('jaringan putus')
    }
    const { res } = await checkout(sayz)
    expect(res.status).toBe(502)
    expect(res.body.code).toBe('PAYMENT_FAILED')
    expect((await Payment.findOne().lean()).status).toBe('failed')
  })
})

describe('POST /billing/webhook', () => {
  test('settlement: lunas, Pro 30 hari, notifikasi pro_activated; webhook yang sama dua kali tidak memperpanjang lagi', async () => {
    const sayz = await createUser()
    const { payment } = await checkout(sayz)
    const first = await sendWebhook(notification(payment))
    expect(first.status).toBe(200)

    const paid = await Payment.findById(payment._id).lean()
    expect(paid.status).toBe('paid')
    const user = await User.findById(sayz.user._id).lean()
    expect(user.proUntil.getTime()).toBeGreaterThan(Date.now() + 29.9 * DAY)
    expect(paid.periodEnd.getTime()).toBe(user.proUntil.getTime())

    await sendWebhook(notification(payment))
    expect((await User.findById(sayz.user._id).lean()).proUntil.getTime()).toBe(user.proUntil.getTime())
    expect(await Notification.countDocuments({ type: 'pro_activated' })).toBe(1)
    const [n] = await Notification.find({ type: 'pro_activated' }).lean()
    expect(n).toMatchObject({ to: '/settings/plan', text: expect.stringContaining('Pro aktif sampai') })
  })

  test('membeli saat Pro masih aktif menambah masa dari proUntil, bukan dari hari ini', async () => {
    const sayz = await createUser()
    const until = new Date(Date.now() + 10 * DAY)
    await User.updateOne({ _id: sayz.user._id }, { $set: { proUntil: until } })
    const { payment } = await checkout(sayz)
    await sendWebhook(notification(payment))
    const user = await User.findById(sayz.user._id).lean()
    expect(user.proUntil.getTime()).toBe(until.getTime() + 30 * DAY)
  })

  test('signature salah 400 INVALID_SIGNATURE tanpa mengubah data', async () => {
    const sayz = await createUser()
    const { payment } = await checkout(sayz)
    const res = await sendWebhook(notification(payment, { signature_key: 'palsu' }))
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('INVALID_SIGNATURE')
    expect((await Payment.findById(payment._id).lean()).status).toBe('pending')
    expect((await User.findById(sayz.user._id).lean()).proUntil).toBeNull()
  })

  test('jumlah tidak cocok 400; order tidak dikenal 200 diabaikan', async () => {
    const sayz = await createUser()
    const { payment } = await checkout(sayz)
    const wrong = await sendWebhook(notification(payment, { gross_amount: '1000.00' }))
    expect(wrong.status).toBe(400)
    const unknown = await sendWebhook(notification({ orderId: 'SG-TIDAK-ADA', amount: 19000 }))
    expect(unknown.status).toBe(200)
    expect((await User.findById(sayz.user._id).lean()).proUntil).toBeNull()
  })

  test.each([
    ['expire', 'expired'],
    ['cancel', 'failed'],
    ['pending', 'pending'],
  ])('%s → %s; pembayaran yang sudah lunas tidak diturunkan', async (transaction_status, expected) => {
    const sayz = await createUser()
    const { payment } = await checkout(sayz)
    await sendWebhook(notification(payment, { transaction_status, status_code: '201' }))
    expect((await Payment.findById(payment._id).lean()).status).toBe(expected)

    await sendWebhook(notification(payment))
    await sendWebhook(notification(payment, { transaction_status: 'expire', status_code: '407' }))
    expect((await Payment.findById(payment._id).lean()).status).toBe('paid')
  })
})

describe('GET /billing/payments', () => {
  test('hanya milik sendiri, terbaru di atas', async () => {
    const sayz = await createUser()
    const rani = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' })
    const { payment } = await checkout(sayz, { plan: 'pro_30' })
    await sendWebhook(notification(payment))
    await checkout(sayz, { plan: 'pro_365' })
    await checkout(rani)

    const res = await request(app).get(`${api}/billing/payments`).set(as(sayz))
    expect(res.status).toBe(200)
    expect(res.body.map((p) => [p.plan, p.status])).toEqual([
      ['pro_365', 'pending'],
      ['pro_30', 'paid'],
    ])
    expect(res.body[1]).toMatchObject({ label: 'Pro 30 hari', amount: 19000, source: 'gateway', paidAt: expect.any(String), periodEnd: expect.any(String) })
  })
})

describe('Pengingat pro_expiring', () => {
  test('dibuat sekali saat Pro tinggal 3 hari, lewat GET /notifications', async () => {
    const sayz = await createUser()
    await User.updateOne({ _id: sayz.user._id }, { $set: { proUntil: new Date(Date.now() + 2.5 * DAY) } })
    await request(app).get(`${api}/notifications`).set(as(sayz))
    await request(app).get(`${api}/notifications/unread-count`).set(as(sayz))
    const reminders = await Notification.find({ type: 'pro_expiring' }).lean()
    expect(reminders).toHaveLength(1)
    expect(reminders[0].text).toContain('Pro kamu berakhir 3 hari lagi')
  })

  test('belum dibuat bila Pro masih lebih dari 3 hari atau sudah berakhir', async () => {
    const sayz = await createUser()
    await User.updateOne({ _id: sayz.user._id }, { $set: { proUntil: new Date(Date.now() + 10 * DAY) } })
    await request(app).get(`${api}/notifications`).set(as(sayz))
    await User.updateOne({ _id: sayz.user._id }, { $set: { proUntil: new Date(Date.now() - DAY) } })
    await request(app).get(`${api}/notifications`).set(as(sayz))
    expect(await Notification.countDocuments({ type: 'pro_expiring' })).toBe(0)
  })
})

describe('Halaman bayar SummitsGo (Core API)', () => {
  test('checkout dengan method: tagihan QRIS dibuat, instruksi dan batas waktu disimpan', async () => {
    const sayz = await createUser()
    const { res, payment } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      redirectUrl: null,
      payment: { id: res.body.paymentId, method: 'qris', status: 'pending', amount: 19000, expiresAt: expect.any(String), instructions: { type: 'qris', qrString: expect.any(String) } },
    })
    expect(snapCalls).toHaveLength(0)
    expect(chargeCalls[0]).toMatchObject({ method: 'qris', amount: 19000, orderId: payment.orderId })
    expect(payment).toMatchObject({ method: 'qris', instructions: { type: 'qris' } })
  })

  test('detail pembayaran memberi tahu mode sandbox supaya halaman bayar menampilkan petunjuk simulator', async () => {
    const sayz = await createUser()
    const { res } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    const url = `${api}/billing/payments/${res.body.paymentId}`
    expect(res.body.payment.sandbox).toBe(true)
    expect((await request(app).get(url).set(as(sayz))).body.sandbox).toBe(true)

    env.midtrans.isProduction = true
    try {
      expect((await request(app).get(url).set(as(sayz))).body.sandbox).toBe(false)
    } finally {
      env.midtrans.isProduction = false
    }
  })

  test('Core API ditolak akun Midtrans (403) → cadangan halaman Snap dengan kanal yang sama', async () => {
    const sayz = await createUser()
    midtrans.charge = async () => {
      throw Object.assign(new Error('Midtrans 403: Access denied'), { status: 403 })
    }
    const { res, payment } = await checkout(sayz, { plan: 'pro_30', method: 'bri_va' })
    expect(res.status).toBe(201)
    expect(res.body.redirectUrl).toMatch(/snap/)
    expect(res.body.payment).toBeUndefined()
    expect(snapCalls[0]).toMatchObject({ enabledPayments: ['bri_va'], expiryMinutes: 1440, finishPath: `/pay/${res.body.paymentId}` })
    expect(payment).toMatchObject({ method: 'bri_va', status: 'pending', redirectUrl: res.body.redirectUrl })

    const detail = await request(app).get(`${api}/billing/payments/${res.body.paymentId}`).set(as(sayz))
    expect(detail.body.instructions).toEqual({ type: 'snap', redirectUrl: res.body.redirectUrl })
  })

  test('Core API gagal karena alasan lain → tetap 502, tidak dialihkan ke Snap', async () => {
    const sayz = await createUser()
    midtrans.charge = async () => {
      throw Object.assign(new Error('Midtrans 500: error'), { status: 500 })
    }
    const { res } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    expect([res.status, res.body.code]).toEqual([502, 'PAYMENT_FAILED'])
    expect(snapCalls).toHaveLength(0)
    expect((await Payment.findOne({ user_id: sayz.user._id }).lean()).status).toBe('failed')
  })

  test('method tidak dikenal 400', async () => {
    const sayz = await createUser()
    const { res } = await checkout(sayz, { plan: 'pro_30', method: 'ovo' })
    expect(res.status).toBe(400)
    expect(res.body.message).toBe('Metode bayar tidak dikenal')
  })

  test('GET /billing/payments/:id: bisa dibuka ulang; lunas di Midtrans → paid dan Pro aktif walau webhook tidak sampai', async () => {
    const sayz = await createUser()
    const { res: created, payment } = await checkout(sayz, { plan: 'pro_30', method: 'bca_va' })
    const url = `${api}/billing/payments/${created.body.paymentId}`

    const first = await request(app).get(url).set(as(sayz))
    expect(first.status).toBe(200)
    expect(first.body).toMatchObject({ status: 'pending', instructions: { type: 'va', vaNumber: '12345678901' } })

    gatewayStatus[payment.orderId] = settled(payment)
    // pengecekan berulang dalam 8 detik tidak menanyakan Midtrans lagi
    expect((await request(app).get(url).set(as(sayz))).body.status).toBe('pending')
    await Payment.updateOne({ _id: payment._id }, { $set: { checkedAt: new Date(Date.now() - 60000) } })
    const paid = await request(app).get(url).set(as(sayz))
    expect(paid.body).toMatchObject({ status: 'paid', instructions: null, periodEnd: expect.any(String) })
    expect((await User.findById(sayz.user._id).lean()).proUntil.getTime()).toBeGreaterThan(Date.now() + 29.9 * DAY)
  })

  test('Snap: tautan bisa dibuka ulang; order yang tak pernah dibayar lewat 24 jam → expired', async () => {
    const sayz = await createUser()
    const { res: created, payment } = await checkout(sayz)
    const url = `${api}/billing/payments/${created.body.paymentId}`
    expect((await request(app).get(url).set(as(sayz))).body.instructions).toEqual({ type: 'snap', redirectUrl: created.body.redirectUrl })

    await Payment.collection.updateOne({ _id: payment._id }, { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000), checkedAt: null } })
    expect((await request(app).get(url).set(as(sayz))).body).toMatchObject({ status: 'expired', instructions: null })
  })

  test('pembayaran orang lain atau id asal 404', async () => {
    const sayz = await createUser()
    const rani = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' })
    const { res } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    expect((await request(app).get(`${api}/billing/payments/${res.body.paymentId}`).set(as(rani))).status).toBe(404)
    expect((await request(app).get(`${api}/billing/payments/asal`).set(as(sayz))).status).toBe(404)
  })

  test('cancel: tagihan dibatalkan di Midtrans dan ditandai failed; kedua kali 409', async () => {
    const sayz = await createUser()
    const { res: created, payment } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    const url = `${api}/billing/payments/${created.body.paymentId}/cancel`
    const res = await request(app).post(url).set(as(sayz))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'failed', reason: 'Dibatalkan pengguna', instructions: null })
    expect(cancelCalls).toEqual([payment.orderId])
    expect((await request(app).post(url).set(as(sayz))).body.code).toBe('NOT_PENDING')
  })

  test('cancel ditolak Midtrans karena ternyata sudah lunas → paid, 409 NOT_PENDING', async () => {
    const sayz = await createUser()
    const { res: created, payment } = await checkout(sayz, { plan: 'pro_30', method: 'qris' })
    gatewayStatus[payment.orderId] = settled(payment)
    midtrans.cancel = async () => {
      throw new Error('Midtrans 412')
    }
    const res = await request(app).post(`${api}/billing/payments/${created.body.paymentId}/cancel`).set(as(sayz))
    expect(res.status).toBe(409)
    expect((await Payment.findById(payment._id).lean()).status).toBe('paid')
  })
})

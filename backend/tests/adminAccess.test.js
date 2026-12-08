import request from 'supertest'
import app from '../src/app.js'
import Notification from '../src/models/Notification.js'
import User from '../src/models/User.js'
import { detectFlags } from '../src/utils/moderation.js'
import { notify } from '../src/utils/notify.js'
import { createAdmin, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Fondasi Fase 8: perlindungan /admin/* dan akun nonaktif

describe('hak akses /admin/*', () => {
  test('tanpa token → 401, pengguna biasa → 403, admin → 200', async () => {
    const sayz = await createUser()
    const admin = await createAdmin()

    const guest = await request(app).get('/api/v1/admin/reviews')
    expect([guest.status, guest.body.code]).toEqual([401, 'UNAUTHORIZED'])

    const user = await request(app).get('/api/v1/admin/reviews').set('Authorization', `Bearer ${sayz.token}`)
    expect([user.status, user.body.code]).toEqual([403, 'FORBIDDEN'])

    const ok = await request(app).get('/api/v1/admin/reviews').set('Authorization', `Bearer ${admin.token}`)
    expect(ok.status).toBe(200)
    expect(ok.body).toEqual({ items: [], total: 0 })
  })

  test('role dibaca dari database: admin yang diturunkan langsung kehilangan akses', async () => {
    const admin = await createAdmin()
    await User.updateOne({ _id: admin.user._id }, { $set: { role: 'user' } })
    const res = await request(app).get('/api/v1/admin/reviews').set('Authorization', `Bearer ${admin.token}`)
    expect(res.status).toBe(403)
  })
})

describe('akun nonaktif', () => {
  const disabled = { reason: 'Spam berulang', note: 'Promosi di 5 ulasan', at: new Date(), hideReviews: false }

  test('login dengan sandi benar → 403 ACCOUNT_DISABLED beserta alasan', async () => {
    const sayz = await createUser()
    await User.updateOne({ _id: sayz.user._id }, { $set: { disabled } })

    const res = await request(app).post('/api/v1/auth/login').send({ identifier: 'sayz', password: 'rahasia123' })
    expect(res.status).toBe(403)
    expect(res.body).toEqual({
      message: 'Akun ini dinonaktifkan oleh Admin SummitsGo',
      code: 'ACCOUNT_DISABLED',
      reason: 'Spam berulang',
      note: 'Promosi di 5 ulasan',
    })
  })

  test('sandi salah tetap 401 INVALID_CREDENTIALS (status akun tidak dibocorkan)', async () => {
    const sayz = await createUser()
    await User.updateOne({ _id: sayz.user._id }, { $set: { disabled } })
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: 'sayz', password: 'salah12345' })
    expect([res.status, res.body.code]).toEqual([401, 'INVALID_CREDENTIALS'])
  })

  test('token lama ikut ditolak 403 ACCOUNT_DISABLED', async () => {
    const sayz = await createUser()
    await User.updateOne({ _id: sayz.user._id }, { $set: { disabled } })
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${sayz.token}`)
    expect([res.status, res.body.code, res.body.reason]).toEqual([403, 'ACCOUNT_DISABLED', 'Spam berulang'])
  })

  test('akun nonaktif tidak dikirimi notifikasi', async () => {
    const sayz = await createUser()
    const rani = await createUser({ username: 'rani.n', email: 'rani@email.com' })
    await User.updateOne({ _id: sayz.user._id }, { $set: { disabled } })

    await notify(sayz.user._id, 'announcement', 'Halo', '/')
    await notify(rani.user._id, 'announcement', 'Halo', '/')
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(0)
    expect(await Notification.countDocuments({ user_id: rani.user._id })).toBe(1)
  })
})

describe('penanda "Perlu dicek"', () => {
  test.each([
    ['Jalurnya bagus, sunrise cantik sekali', []],
    ['Hubungi 0812-3456-7890 untuk guide', ['phone', 'promo']],
    ['Info lengkap di www.tokoku.com', ['link']],
    ['Cek tokoku.co.id ya', ['link']],
    ['Open trip murah tiap minggu', ['promo']],
  ])('%s → %j', (text, flags) => {
    expect(detectFlags(text)).toEqual(flags)
  })
})

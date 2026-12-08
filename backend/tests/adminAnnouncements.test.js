import request from 'supertest'
import app from '../src/app.js'
import Announcement from '../src/models/Announcement.js'
import Notification from '../src/models/Notification.js'
import User from '../src/models/User.js'
import { toDateOnly } from '../src/utils/date.js'
import { createAdmin, createChecklist, createMountain, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H7. Pengumuman

const api = '/api/v1'
const base = `${api}/admin/announcements`
const day = (offset) => new Date(`${toDateOnly(new Date(Date.now() + offset * 24 * 60 * 60 * 1000))}T00:00:00.000Z`)

async function setup() {
  const batur = await createMountain()
  const abang = await createMountain({ slug: 'abang', name: 'Gunung Abang' })
  const admin = await createAdmin()
  const sayz = await createUser() // menyimpan Batur
  const rani = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' }) // checklist Batur bulan depan
  const dimas = await createUser({ name: 'Dimas', username: 'dimas', email: 'dimas@email.com' }) // checklist Batur yang sudah lewat
  const nonaktif = await createUser({ name: 'Budi', username: 'budi', email: 'budi@email.com' })
  await User.updateOne({ _id: sayz.user._id }, { $set: { savedMountains: [batur._id] } })
  await User.updateOne({ _id: nonaktif.user._id }, { $set: { savedMountains: [batur._id], disabled: { reason: 'spam', note: null, at: new Date(), hideReviews: false } } })
  await createChecklist(batur, rani.user, { plannedDate: day(30) })
  await createChecklist(batur, dimas.user, { plannedDate: day(-5) })
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, abang, admin, sayz, rani, dimas, nonaktif, as }
}

const notificationsOf = (user) => Notification.find({ user_id: user._id, type: 'announcement' }).lean()

describe('GET /admin/announcements/recipients-count', () => {
  test('all = semua pengguna aktif (tanpa Admin dan akun nonaktif); mountain = penyimpan + rencana belum lewat', async () => {
    const { admin, as } = await setup()
    const all = await request(app).get(`${base}/recipients-count?target=all`).set(as(admin))
    expect(all.status).toBe(200)
    expect(all.body).toEqual({ count: 3 })
    const batur = await request(app).get(`${base}/recipients-count?target=mountain&mountainId=Batur`).set(as(admin))
    expect(batur.body).toEqual({ count: 2 })
    const abang = await request(app).get(`${base}/recipients-count?target=mountain&mountainId=abang`).set(as(admin))
    expect(abang.body).toEqual({ count: 0 })
  })

  test('target mountain tanpa gunung 400, gunung tidak ada 404, target salah 400', async () => {
    const { admin, as } = await setup()
    const noMountain = await request(app).get(`${base}/recipients-count?target=mountain`).set(as(admin))
    expect(noMountain.status).toBe(400)
    expect(noMountain.body.message).toBe('Pilih gunung untuk target pengumuman')
    expect((await request(app).get(`${base}/recipients-count?target=mountain&mountainId=rinjani`).set(as(admin))).status).toBe(404)
    expect((await request(app).get(`${base}/recipients-count?target=semua`).set(as(admin))).status).toBe(400)
  })
})

describe('POST /admin/announcements', () => {
  test('target all: notifikasi ke semua pengguna aktif, bukan Admin dan akun nonaktif', async () => {
    const { admin, sayz, rani, dimas, nonaktif, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send({ message: 'Aplikasi diperbarui. Cek fitur baru!', to: '/search', target: 'all' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ message: 'Aplikasi diperbarui. Cek fitur baru!', to: '/search', target: 'all', mountain: null, total: 3, read: 0, status: 'sent', withdrawnAt: null })

    for (const user of [sayz, rani, dimas]) {
      const [n] = await notificationsOf(user.user)
      expect(n).toMatchObject({ text: 'Aplikasi diperbarui. Cek fitur baru!', to: '/search', read: false })
      expect(String(n.announcement_id)).toBe(res.body.id)
    }
    expect(await notificationsOf(nonaktif.user)).toHaveLength(0)
    expect(await notificationsOf(admin.user)).toHaveLength(0)

    const bell = await request(app).get(`${api}/notifications`).set(as(sayz))
    expect(JSON.stringify(bell.body)).toContain('Aplikasi diperbarui')
  })

  test('target mountain: hanya penyimpan dan anggota checklist yang rencananya belum lewat; tanpa tautan ke /notifications', async () => {
    const { admin, sayz, rani, dimas, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send({ message: 'Jalur Batur ditutup sementara karena cuaca.', target: 'mountain', mountainId: 'batur' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ to: null, target: 'mountain', mountain: { id: 'batur', name: 'Gunung Batur' }, total: 2 })
    expect(await notificationsOf(sayz.user)).toHaveLength(1)
    expect((await notificationsOf(rani.user))[0].to).toBe('/notifications')
    expect(await notificationsOf(dimas.user)).toHaveLength(0)
  })

  test.each([
    ['pesan kosong', { message: ' ', target: 'all' }, 'Isi pengumuman wajib diisi'],
    ['pesan > 200', { message: 'x'.repeat(201), target: 'all' }, 'Isi pengumuman maksimal 200 karakter'],
    ['tautan luar', { message: 'Halo', to: 'https://contoh.com', target: 'all' }, 'Tautan harus rute di dalam aplikasi, misalnya /search'],
    ['target mountain tanpa gunung', { message: 'Halo', target: 'mountain' }, 'Pilih gunung untuk target pengumuman'],
    ['gunung tanpa penerima', { message: 'Halo', target: 'mountain', mountainId: 'abang' }, 'Belum ada penerima untuk target ini'],
  ])('%s → 400', async (_label, body, message) => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send(body)
    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR', message })
    expect(await Announcement.countDocuments()).toBe(0)
  })

  test('gunung tidak ada 404; pengguna biasa 403', async () => {
    const { admin, sayz, as } = await setup()
    expect((await request(app).post(base).set(as(admin)).send({ message: 'Halo', target: 'mountain', mountainId: 'rinjani' })).status).toBe(404)
    expect((await request(app).post(base).set(as(sayz)).send({ message: 'Halo', target: 'all' })).status).toBe(403)
  })
})

describe('GET /admin/announcements dan /:id', () => {
  test('riwayat terbaru di atas dengan jumlah dibaca; detail; paginasi', async () => {
    const { admin, sayz, rani, as } = await setup()
    const first = await request(app).post(base).set(as(admin)).send({ message: 'Pertama', target: 'all' })
    const second = await request(app).post(base).set(as(admin)).send({ message: 'Kedua', target: 'mountain', mountainId: 'batur' })
    await Notification.updateMany({ announcement_id: first.body.id, user_id: { $in: [sayz.user._id, rani.user._id] } }, { $set: { read: true } })

    const list = await request(app).get(base).set(as(admin))
    expect(list.status).toBe(200)
    expect(list.body.total).toBe(2)
    expect(list.body.items.map((a) => a.message)).toEqual(['Kedua', 'Pertama'])
    expect(list.body.items[1]).toMatchObject({ total: 3, read: 2 })

    const page2 = await request(app).get(`${base}?page=2&limit=1`).set(as(admin))
    expect(page2.body.items.map((a) => a.id)).toEqual([first.body.id])

    const detail = await request(app).get(`${base}/${second.body.id}`).set(as(admin))
    expect(detail.body).toMatchObject({ message: 'Kedua', mountain: { id: 'batur' }, total: 2, read: 0 })
    expect((await request(app).get(`${base}/bukan-id`).set(as(admin))).status).toBe(404)
  })
})

describe('POST /admin/announcements/:id/withdraw', () => {
  test('hapus notifikasinya dari semua penerima; tarik lagi 409 ALREADY_WITHDRAWN', async () => {
    const { admin, sayz, as } = await setup()
    const sent = await request(app).post(base).set(as(admin)).send({ message: 'Salah kirim', target: 'all' })
    await Notification.create({ user_id: sayz.user._id, type: 'badge_earned', text: 'Lencana', to: '/profile' })

    const res = await request(app).post(`${base}/${sent.body.id}/withdraw`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'withdrawn', read: null, total: 3, removed: 3 })
    expect(res.body.withdrawnAt).not.toBeNull()
    expect(await Notification.countDocuments({ type: 'announcement' })).toBe(0)
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(1)

    const again = await request(app).post(`${base}/${sent.body.id}/withdraw`).set(as(admin))
    expect(again.status).toBe(409)
    expect(again.body.code).toBe('ALREADY_WITHDRAWN')
    expect((await request(app).post(`${base}/6500a1b2c3d4e5f678904501/withdraw`).set(as(admin))).status).toBe(404)
  })
})

import request from 'supertest'
import app from '../src/app.js'
import Mountain from '../src/models/Mountain.js'
import Notification from '../src/models/Notification.js'
import Review from '../src/models/Review.js'
import User from '../src/models/User.js'
import { recalcMountainRating } from '../src/utils/mountainRating.js'
import { createAdmin, createChecklist, createLogbook, createMountain, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H3. Kelola User

const api = '/api/v1'
const day = 24 * 60 * 60 * 1000

async function setup() {
  const batur = await createMountain()
  const sayz = await createUser({ createdAt: new Date(Date.now() - 10 * day) })
  const rani = await createUser({ name: 'Rani Novita', username: 'rani.n', email: 'rani@email.com', createdAt: new Date(Date.now() - 5 * day) })
  const budi = await createUser({ name: 'Budi Santoso', username: 'budi_hiking', email: 'budi@email.com', createdAt: new Date(Date.now() - 20 * day) })
  const admin = await createAdmin()
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, sayz, rani, budi, admin, as }
}

const review = (mountain, who, extra = {}) =>
  Review.create({ mountain_id: mountain._id, user_id: who.user._id, rating: 4, text: 'Jalurnya jelas, berangkat jam 3 pagi', ...extra })

const warningBody = { reason: 'spam', note: 'Ulasan berisi nomor WA untuk jualan open trip.' }

describe('GET /admin/users', () => {
  test('daftar tanpa akun admin, terbaru bergabung di atas, beserta angka aktivitas', async () => {
    const { batur, sayz, admin, as } = await setup()
    await createLogbook(sayz.user, batur)
    await createLogbook(sayz.user, batur, { isDraft: true }) // draf tidak dihitung
    await review(batur, sayz, { status: 'approved' })
    await review(batur, sayz)

    const res = await request(app).get(`${api}/admin/users`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(3)
    expect(res.body.items.map((u) => u.username)).toEqual(['rani.n', 'sayz', 'budi_hiking'])
    expect(res.body.items[1]).toMatchObject({
      id: String(sayz.user._id),
      name: 'Sayz',
      email: 'sayz@email.com',
      status: 'active',
      warningCount: 0,
      logbookCount: 1,
      reviewCount: 2,
      pendingReviewCount: 1,
    })
    expect(typeof res.body.items[1].createdAt).toBe('string')
  })

  test('filter warned dan disabled, sort warnings dan name, q, dan paginasi', async () => {
    const { rani, budi, admin, as } = await setup()
    await User.updateOne({ _id: budi.user._id }, { $set: { warnings: [warningBody, warningBody] } })
    await User.updateOne({ _id: rani.user._id }, { $set: { warnings: [warningBody], disabled: { reason: 'spam' } } })
    const get = (query) => request(app).get(`${api}/admin/users?${query}`).set(as(admin))

    expect((await get('filter=warned')).body.items.map((u) => u.username)).toEqual(['rani.n', 'budi_hiking'])
    const disabled = await get('filter=disabled')
    expect(disabled.body.items.map((u) => [u.username, u.status])).toEqual([['rani.n', 'disabled']])
    expect((await get('filter=active')).body.total).toBe(2)
    expect((await get('sort=warnings')).body.items.map((u) => u.warningCount)).toEqual([2, 1, 0])
    expect((await get('sort=name')).body.items.map((u) => u.name)).toEqual(['Budi Santoso', 'Rani Novita', 'Sayz'])
    expect((await get('q=budi@')).body.items.map((u) => u.username)).toEqual(['budi_hiking'])

    const page2 = await get('sort=name&page=2&limit=2')
    expect(page2.body).toMatchObject({ total: 3, items: [{ username: 'sayz' }] })
  })

  test('akun lama tanpa field warnings dan disabled (dibuat sebelum Fase 8) tetap terbaca', async () => {
    const { sayz, admin, as } = await setup()
    await User.collection.updateOne({ _id: sayz.user._id }, { $unset: { warnings: '', disabled: '' } })

    for (const sort of ['new', 'warnings', 'name']) {
      const res = await request(app).get(`${api}/admin/users?sort=${sort}`).set(as(admin))
      expect(res.status).toBe(200)
      expect(res.body.items.find((u) => u.username === 'sayz')).toMatchObject({ warningCount: 0, status: 'active' })
    }
    const detail = await request(app).get(`${api}/admin/users/${sayz.user._id}`).set(as(admin))
    expect(detail.body).toMatchObject({ warnings: [], disabled: null })
  })

  test('query salah 400, pengguna biasa 403, tanpa token 401', async () => {
    const { sayz, admin, as } = await setup()
    const bad = await request(app).get(`${api}/admin/users?filter=semua`).set(as(admin))
    expect(bad.status).toBe(400)
    expect(bad.body.code).toBe('VALIDATION_ERROR')
    expect((await request(app).get(`${api}/admin/users`).set(as(sayz))).status).toBe(403)
    expect((await request(app).get(`${api}/admin/users`)).status).toBe(401)
  })
})

describe('GET /admin/users/:id', () => {
  test('detail: statistik, maksimal 3 ulasan terbaru, dan riwayat peringatan', async () => {
    const { batur, sayz, rani, admin, as } = await setup()
    await createLogbook(sayz.user, batur, { verified: true, isPublic: true, slug: 'sayz-batur' })
    await createLogbook(sayz.user, batur)
    await createChecklist(batur, rani.user, { members: [sayz.user] })
    const abang = await createMountain({ slug: 'abang', name: 'Gunung Abang' })
    const agung = await createMountain({ slug: 'agung', name: 'Gunung Agung' })
    const catur = await createMountain({ slug: 'catur', name: 'Gunung Catur' })
    await review(batur, sayz, { status: 'approved', createdAt: new Date(Date.now() - 4 * day) })
    await review(abang, sayz, { status: 'rejected', rejectReason: 'spam', createdAt: new Date(Date.now() - 3 * day) })
    await review(agung, sayz, { createdAt: new Date(Date.now() - 2 * day) })
    await review(catur, sayz, { status: 'approved', createdAt: new Date(Date.now() - day) })
    await User.updateOne({ _id: sayz.user._id }, { $set: { warnings: [{ reason: 'offensive', note: 'Kata kasar', createdAt: new Date() }] } })

    const res = await request(app).get(`${api}/admin/users/${sayz.user._id}`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      username: 'sayz',
      status: 'active',
      disabled: null,
      isProfilePublic: true,
      stats: {
        logbooks: { total: 2, verified: 1, manual: 1 },
        reviews: { total: 4, approved: 2, rejected: 1, pending: 1 },
        checklists: 1,
        publicEntries: 1,
      },
      warnings: [{ reason: 'offensive', note: 'Kata kasar' }],
    })
    expect(res.body.recentReviews.map((r) => [r.mountain.id, r.status])).toEqual([
      ['catur', 'approved'],
      ['agung', 'pending'],
      ['abang', 'rejected'],
    ])
  })

  test('akun admin, id salah, dan id tidak ada dibalas 404', async () => {
    const { admin, as } = await setup()
    for (const id of [admin.user._id, 'abc', '000000000000000000000000']) {
      const res = await request(app).get(`${api}/admin/users/${id}`).set(as(admin))
      expect(res.status).toBe(404)
      expect(res.body.message).toBe('Pengguna tidak ditemukan')
    }
  })
})

describe('POST /admin/users/:id/warnings', () => {
  test('201, tersimpan, dan pengguna mendapat notifikasi bernomor', async () => {
    const { sayz, admin, as } = await setup()
    const first = await request(app).post(`${api}/admin/users/${sayz.user._id}/warnings`).set(as(admin)).send(warningBody)
    expect(first.status).toBe(201)
    expect(first.body.warnings).toHaveLength(1)

    await request(app).post(`${api}/admin/users/${sayz.user._id}/warnings`).set(as(admin)).send({ reason: 'offensive' })
    const notes = await Notification.find({ user_id: sayz.user._id, type: 'account_warning' }).sort({ createdAt: 1 }).lean()
    expect(notes.map((n) => n.text)).toEqual([
      'Peringatan ke-1: Spam/promosi. Ulasan berisi nomor WA untuk jualan open trip. Pelanggaran berulang dapat membuat akunmu dinonaktifkan.',
      'Peringatan ke-2: Bahasa tidak pantas. Pelanggaran berulang dapat membuat akunmu dinonaktifkan.',
    ])
    // tidak ada nonaktif otomatis berapa pun jumlah peringatannya
    expect((await User.findById(sayz.user._id)).disabled).toBeNull()
  })

  test('alasan wajib, "Lainnya" wajib catatan, alasan asing ditolak', async () => {
    const { sayz, admin, as } = await setup()
    const post = (body) => request(app).post(`${api}/admin/users/${sayz.user._id}/warnings`).set(as(admin)).send(body)
    expect((await post({})).body.message).toBe('Pilih alasan')
    expect((await post({ reason: 'other' })).body.message).toBe('Tulis catatan untuk alasan "Lainnya"')
    expect((await post({ reason: 'jelek' })).status).toBe(400)
    expect((await post({ ...warningBody, hideReviews: true })).status).toBe(400)
  })
})

describe('nonaktifkan dan aktifkan kembali', () => {
  async function disabledSetup({ hideReviews }) {
    const ctx = await setup()
    const { batur, sayz, rani, admin, as } = ctx
    await createLogbook(sayz.user, batur, { isPublic: true, slug: 'sayz-batur' })
    await review(batur, sayz, { status: 'approved', rating: 5 })
    await review(batur, rani, { status: 'approved', rating: 3 })
    await recalcMountainRating(batur._id)

    const res = await request(app)
      .post(`${api}/admin/users/${sayz.user._id}/disable`)
      .set(as(admin))
      .send({ reason: 'spam', note: 'Promosi berulang setelah tiga peringatan.', hideReviews })
    return { ...ctx, res }
  }

  test('nonaktif: login dan token lama 403 beserta alasan, profil dan entri publik 404', async () => {
    const { sayz, res } = await disabledSetup({ hideReviews: false })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'disabled', disabled: { reason: 'spam', hideReviews: false } })

    const login = await request(app).post(`${api}/auth/login`).send({ identifier: 'sayz', password: 'rahasia123' })
    expect(login.status).toBe(403)
    expect(login.body).toMatchObject({ code: 'ACCOUNT_DISABLED', reason: 'spam', note: 'Promosi berulang setelah tiga peringatan.' })
    expect((await request(app).get(`${api}/notifications`).set('Authorization', `Bearer ${sayz.token}`)).status).toBe(403)

    expect((await request(app).get(`${api}/public/users/sayz`)).status).toBe(404)
    expect((await request(app).get(`${api}/public/entries/sayz-batur`)).status).toBe(404)
  })

  test('tanpa hideReviews ulasan tetap tampil; dengan hideReviews hilang dan rating dihitung ulang', async () => {
    const shown = await disabledSetup({ hideReviews: false })
    const before = await request(app).get(`${api}/mountains/batur/reviews`)
    expect(before.body).toHaveLength(2)
    await clearDb()

    const { batur, res } = await disabledSetup({ hideReviews: true })
    expect(res.status).toBe(200)
    const after = await request(app).get(`${api}/mountains/batur/reviews`)
    expect(after.body.map((r) => r.author)).toEqual(['Rani Novita'])
    expect(await Mountain.findById(batur._id).lean()).toMatchObject({ rating: 3, reviewCount: 1 })
    expect(shown.res.status).toBe(200)
  })

  test('nonaktif dua kali 409, tidak muncul di cari pengguna, dan tidak menerima notifikasi', async () => {
    const { sayz, rani, admin, as } = await disabledSetup({ hideReviews: false })
    const again = await request(app).post(`${api}/admin/users/${sayz.user._id}/disable`).set(as(admin)).send({ reason: 'spam' })
    expect(again.status).toBe(409)
    expect(again.body.code).toBe('ALREADY_DISABLED')

    const search = await request(app).get(`${api}/users/search?q=say`).set(as(rani))
    expect(search.body).toEqual([])

    // peringatan tetap tercatat sebagai riwayat, tetapi notifikasinya tidak dikirim
    const warn = await request(app).post(`${api}/admin/users/${sayz.user._id}/warnings`).set(as(admin)).send(warningBody)
    expect(warn.status).toBe(201)
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(0)
  })

  test('aktifkan kembali: semuanya pulih, peringatan tetap ada, dan ada notifikasi account_restored', async () => {
    const { batur, sayz, admin, as } = await disabledSetup({ hideReviews: true })
    await User.updateOne({ _id: sayz.user._id }, { $push: { warnings: warningBody } })

    const res = await request(app).post(`${api}/admin/users/${sayz.user._id}/enable`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'active', disabled: null, warnings: [{ reason: 'spam' }] })

    expect((await request(app).post(`${api}/auth/login`).send({ identifier: 'sayz', password: 'rahasia123' })).status).toBe(200)
    expect((await request(app).get(`${api}/public/users/sayz`)).status).toBe(200)
    expect((await request(app).get(`${api}/public/entries/sayz-batur`)).status).toBe(200)
    expect(await request(app).get(`${api}/mountains/batur/reviews`).then((r) => r.body.length)).toBe(2)
    expect(await Mountain.findById(batur._id).lean()).toMatchObject({ rating: 4, reviewCount: 2 })

    const note = await Notification.findOne({ user_id: sayz.user._id, type: 'account_restored' }).lean()
    expect(note.text).toBe('Akunmu aktif kembali. Kamu bisa memakai SummitsGo seperti biasa.')
  })

  test('aktifkan akun yang aktif 409, nonaktifkan tanpa alasan 400, akun admin 404', async () => {
    const { sayz, admin, as } = await setup()
    const enable = await request(app).post(`${api}/admin/users/${sayz.user._id}/enable`).set(as(admin))
    expect(enable.status).toBe(409)
    expect(enable.body.code).toBe('NOT_DISABLED')

    const noReason = await request(app).post(`${api}/admin/users/${sayz.user._id}/disable`).set(as(admin)).send({ hideReviews: true })
    expect(noReason.status).toBe(400)

    const self = await request(app).post(`${api}/admin/users/${admin.user._id}/disable`).set(as(admin)).send({ reason: 'spam' })
    expect(self.status).toBe(404)
  })
})

describe('DELETE /admin/users/:id/warnings?at= (tarik peringatan keliru)', () => {
  test('peringatan yang dipilih hilang dari riwayat, yang lain tetap, pengguna diberi tahu', async () => {
    const { budi, admin, as } = await setup()
    await request(app).post(`${api}/admin/users/${budi.user._id}/warnings`).set(as(admin)).send(warningBody)
    const second = await request(app)
      .post(`${api}/admin/users/${budi.user._id}/warnings`)
      .set(as(admin))
      .send({ reason: 'other', note: 'Salah orang' })
    expect(second.body.warnings).toHaveLength(2)
    const at = second.body.warnings[1].createdAt

    const res = await request(app).delete(`${api}/admin/users/${budi.user._id}/warnings`).query({ at }).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.warnings).toHaveLength(1)
    expect(res.body.warnings[0].reason).toBe('spam')

    const note = await Notification.findOne({ user_id: budi.user._id, type: 'account_warning_revoked' }).lean()
    expect(note.text).toContain('menarik peringatan')

    // ditarik dua kali → 404, tidak ada yang ikut terhapus
    const again = await request(app).delete(`${api}/admin/users/${budi.user._id}/warnings`).query({ at }).set(as(admin))
    expect(again.status).toBe(404)
    expect(again.body.code).toBe('WARNING_NOT_FOUND')
    expect((await User.findById(budi.user._id).lean()).warnings).toHaveLength(1)
  })

  test('waktu tidak valid → 400; bukan Admin → 403', async () => {
    const { budi, sayz, admin, as } = await setup()
    const bad = await request(app).delete(`${api}/admin/users/${budi.user._id}/warnings`).query({ at: 'kemarin' }).set(as(admin))
    expect(bad.status).toBe(400)
    const user = await request(app)
      .delete(`${api}/admin/users/${budi.user._id}/warnings`)
      .query({ at: new Date().toISOString() })
      .set(as(sayz))
    expect(user.status).toBe(403)
  })
})

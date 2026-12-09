import request from 'supertest'
import app from '../src/app.js'
import Mountain from '../src/models/Mountain.js'
import Notification from '../src/models/Notification.js'
import Review from '../src/models/Review.js'
import { createAdmin, createMountain, createRoute, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H2. Moderasi Review

const text = 'Jalurnya jelas, berangkat jam 3 pagi'

async function setup() {
  const batur = await createMountain()
  await createRoute(batur)
  const abang = await createMountain({ slug: 'abang', name: 'Gunung Abang', elevation: 2152 })
  const sayz = await createUser()
  const rani = await createUser({ name: 'Rani Novita', username: 'rani.n', email: 'rani@email.com' })
  const admin = await createAdmin()
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, abang, sayz, rani, admin, as }
}

const review = (mountain, who, extra = {}) =>
  Review.create({ mountain_id: mountain._id, user_id: who.user._id, rating: 4, text, ...extra })

describe('GET /admin/reviews', () => {
  test('antrean pending: tertua di atas, bentuk lengkap dengan penulis dan flags', async () => {
    const { batur, abang, sayz, rani, admin, as } = await setup()
    await review(batur, sayz, { createdAt: new Date('2026-11-02T03:00:00Z') })
    await review(abang, rani, { createdAt: new Date('2026-11-01T03:00:00Z'), text: 'Sewa porter hubungi 081234567890' })
    await review(abang, sayz, { status: 'approved', moderatedAt: new Date() })

    const res = await request(app).get('/api/v1/admin/reviews').set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(2)
    expect(res.body.items.map((r) => r.author.username)).toEqual(['rani.n', 'sayz'])
    expect(res.body.items[0]).toMatchObject({
      mountain: { id: 'abang', name: 'Gunung Abang' },
      author: { name: 'Rani Novita', username: 'rani.n' },
      status: 'pending',
      rejectReason: null,
      moderatedAt: null,
      flags: ['phone', 'promo'],
    })
    expect(res.body.items[1].flags).toEqual([])
  })

  test('riwayat decided: hanya 30 hari terakhir secara bawaan, keputusan terbaru di atas', async () => {
    const { batur, abang, sayz, rani, admin, as } = await setup()
    const day = 24 * 60 * 60 * 1000
    await review(batur, sayz, { status: 'approved', moderatedAt: new Date(Date.now() - 2 * day) })
    await review(abang, rani, { status: 'rejected', rejectReason: 'spam', moderatedAt: new Date(Date.now() - day) })
    await review(abang, sayz, { status: 'approved', moderatedAt: new Date(Date.now() - 40 * day) })

    const res = await request(app).get('/api/v1/admin/reviews?status=decided').set(as(admin))
    expect(res.body.total).toBe(2)
    expect(res.body.items.map((r) => r.status)).toEqual(['rejected', 'approved'])

    const longer = await request(app).get('/api/v1/admin/reviews?status=decided&days=60').set(as(admin))
    expect(longer.body.total).toBe(3)

    const rejected = await request(app).get('/api/v1/admin/reviews?status=decided&decision=rejected').set(as(admin))
    expect(rejected.body.items.map((r) => r.author.username)).toEqual(['rani.n'])

    const bad = await request(app).get('/api/v1/admin/reviews?status=decided&decision=pending').set(as(admin))
    expect(bad.status).toBe(400)
  })

  test('filter q (isi atau penulis), mountainId, dan paginasi', async () => {
    const { batur, abang, sayz, rani, admin, as } = await setup()
    await review(batur, sayz)
    await review(abang, rani, { text: 'Kabut tebal di puncak tapi indah' })
    await review(abang, sayz, { text: 'Pemandangan di puncak bagus sekali' })

    const byText = await request(app).get('/api/v1/admin/reviews?q=kabut').set(as(admin))
    expect(byText.body.items.map((r) => r.author.username)).toEqual(['rani.n'])

    const byAuthor = await request(app).get('/api/v1/admin/reviews?q=Rani').set(as(admin))
    expect(byAuthor.body.total).toBe(1)

    const byMountain = await request(app).get('/api/v1/admin/reviews?mountainId=abang').set(as(admin))
    expect(byMountain.body.total).toBe(2)

    const page2 = await request(app).get('/api/v1/admin/reviews?limit=2&page=2').set(as(admin))
    expect([page2.body.total, page2.body.items.length]).toEqual([3, 1])

    const unknown = await request(app).get('/api/v1/admin/reviews?mountainId=rinjani').set(as(admin))
    expect(unknown.body).toEqual({ items: [], total: 0 })
  })

  test('query salah → 400', async () => {
    const { admin, as } = await setup()
    const res = await request(app).get('/api/v1/admin/reviews?status=semua').set(as(admin))
    expect([res.status, res.body.code]).toEqual([400, 'VALIDATION_ERROR'])
  })
})

describe('PATCH /admin/reviews/:id', () => {
  const url = (id) => `/api/v1/admin/reviews/${id}`

  test('setujui → tampil publik, rating gunung dihitung ulang, notifikasi review_approved', async () => {
    const { batur, sayz, admin, as } = await setup()
    const r = await review(batur, sayz, { rating: 5 })

    const res = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'approved' })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'approved', rejectReason: null })
    expect(res.body.moderatedAt).not.toBeNull()

    const list = await request(app).get('/api/v1/mountains/batur/reviews')
    expect(list.body).toHaveLength(1)
    expect(await Mountain.findById(batur._id).lean()).toMatchObject({ rating: 5, reviewCount: 1 })

    const notes = await Notification.find({ user_id: sayz.user._id }).lean()
    expect(notes.map((n) => [n.type, n.to])).toEqual([['review_approved', '/mountain/batur']])
  })

  test('tolak tanpa alasan → 400; "Lainnya" tanpa catatan → 400', async () => {
    const { batur, sayz, admin, as } = await setup()
    const r = await review(batur, sayz)

    const noReason = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'rejected' })
    expect([noReason.status, noReason.body.message]).toEqual([400, 'Pilih alasan penolakan'])

    const otherNoNote = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'rejected', reason: 'other' })
    expect([otherNoNote.status, otherNoNote.body.message]).toEqual([400, 'Tulis catatan untuk alasan "Lainnya"'])

    const reasonOnApprove = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'approved', reason: 'spam' })
    expect(reasonOnApprove.status).toBe(400)
  })

  test('tolak dengan alasan → notifikasi review_rejected berisi alasan', async () => {
    const { batur, sayz, admin, as } = await setup()
    const r = await review(batur, sayz)

    const res = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'rejected', reason: 'other', note: 'Bukan tentang gunung ini' })
    expect(res.body).toMatchObject({ status: 'rejected', rejectReason: 'other', rejectNote: 'Bukan tentang gunung ini' })

    const [note] = await Notification.find({ user_id: sayz.user._id }).lean()
    expect(note.type).toBe('review_rejected')
    expect(note.text).toBe('Ulasanmu untuk Gunung Batur tidak ditayangkan. Alasan: Lainnya (Bukan tentang gunung ini).')
  })

  test('urungkan persetujuan → kembali pending, hilang dari publik, rating kembali 0, tanpa notifikasi baru', async () => {
    const { batur, sayz, admin, as } = await setup()
    const r = await review(batur, sayz)
    await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'approved' })

    const undo = await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'pending' })
    expect(undo.body).toMatchObject({ status: 'pending', moderatedAt: null })
    expect((await request(app).get('/api/v1/mountains/batur/reviews')).body).toHaveLength(0)
    expect(await Mountain.findById(batur._id).lean()).toMatchObject({ rating: 0, reviewCount: 0 })
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(1)
  })

  test('keputusan yang sama dikirim dua kali tidak membuat notifikasi ganda', async () => {
    const { batur, sayz, admin, as } = await setup()
    const r = await review(batur, sayz)
    await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'approved' })
    await request(app).patch(url(r._id)).set(as(admin)).send({ status: 'approved' })
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(1)
  })

  test('ubah keputusan "ditolak" saat penulis sudah menulis ulasan baru → 409 ALREADY_REVIEWED', async () => {
    const { batur, sayz, admin, as } = await setup()
    const old = await review(batur, sayz, { status: 'rejected', rejectReason: 'spam', moderatedAt: new Date() })
    await review(batur, sayz) // ulasan baru, pending

    const res = await request(app).patch(url(old._id)).set(as(admin)).send({ status: 'approved' })
    expect([res.status, res.body.code]).toEqual([409, 'ALREADY_REVIEWED'])
  })

  test('ulasan tidak ada atau id rusak → 404', async () => {
    const { admin, as } = await setup()
    const missing = await request(app).patch(url('64b000000000000000000000')).set(as(admin)).send({ status: 'approved' })
    const broken = await request(app).patch(url('abc')).set(as(admin)).send({ status: 'approved' })
    expect([missing.status, broken.status]).toEqual([404, 404])
  })

  test('pengguna biasa tidak bisa memoderasi → 403', async () => {
    const { batur, sayz, as } = await setup()
    const r = await review(batur, sayz)
    const res = await request(app).patch(url(r._id)).set(as(sayz)).send({ status: 'approved' })
    expect(res.status).toBe(403)
  })
})

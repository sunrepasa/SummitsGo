import request from 'supertest'
import app from '../src/app.js'
import Logbook from '../src/models/Logbook.js'
import Notification from '../src/models/Notification.js'
import User from '../src/models/User.js'
import { createAdmin, createLogbook, createMountain, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H4. Entri dan Profil Publik

const api = '/api/v1'
const hideBody = { reason: 'spam', note: 'Catatan berisi nomor WA untuk jualan open trip.' }

async function setup() {
  const batur = await createMountain()
  const abang = await createMountain({ slug: 'abang', name: 'Gunung Abang' })
  const sayz = await createUser()
  const rani = await createUser({ name: 'Rani Novita', username: 'rani.n', email: 'rani@email.com', bio: 'Jasa porter, DM untuk harga promo' })
  const admin = await createAdmin()
  const clean = await createLogbook(sayz.user, batur, { isPublic: true, slug: 'batur-pura-jati-aaa111', note: 'Sunrise cerah.' })
  const promo = await createLogbook(rani.user, abang, {
    startDate: '2026-11-20',
    route: 'Suter',
    isPublic: true,
    slug: 'abang-suter-bbb222',
    note: 'Open trip tiap minggu, hubungi 0812-3456-7890',
  })
  await createLogbook(sayz.user, abang, { startDate: '2026-10-01', route: 'Suter' }) // privat: bukan urusan Admin
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, abang, sayz, rani, admin, clean, promo, as }
}

describe('GET /admin/public/entries', () => {
  test('hanya entri publik, terbaru di atas, dengan pemilik, state, dan flags', async () => {
    const { admin, as } = await setup()
    const res = await request(app).get(`${api}/admin/public/entries`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(2)
    expect(res.body.items[0]).toMatchObject({
      slug: 'abang-suter-bbb222',
      mountain: { id: 'abang', name: 'Gunung Abang' },
      route: 'Suter',
      startDate: '2026-11-20',
      owner: { username: 'rani.n', status: 'active', warningCount: 0 },
      state: 'shown',
      flags: ['phone', 'promo'],
      hiddenByAdmin: null,
      photoCount: 0,
      cover: null,
    })
    expect(res.body.items[1]).toMatchObject({ slug: 'batur-pura-jati-aaa111', flags: [] })
  })

  test('filter flag dan hidden, q, paginasi, dan query salah', async () => {
    const { sayz, admin, clean, as } = await setup()
    const get = (query) => request(app).get(`${api}/admin/public/entries?${query}`).set(as(admin))
    expect((await get('filter=flag')).body.items.map((e) => e.slug)).toEqual(['abang-suter-bbb222'])
    expect((await get('filter=hidden')).body.total).toBe(0)

    await Logbook.updateOne({ _id: clean._id }, { $set: { hiddenByAdmin: { reason: 'other', note: 'x' } } })
    expect((await get('filter=hidden')).body.items).toMatchObject([{ slug: 'batur-pura-jati-aaa111', state: 'hidden' }])

    // profil pemilik disembunyikan / akun nonaktif juga dihitung "tidak tampil"
    await Logbook.updateOne({ _id: clean._id }, { $set: { hiddenByAdmin: null } })
    await User.updateOne({ _id: sayz.user._id }, { $set: { profileHiddenByAdmin: { reason: 'spam' } } })
    expect((await get('filter=hidden')).body.items[0].state).toBe('profile_hidden')
    await User.updateOne({ _id: sayz.user._id }, { $set: { disabled: { reason: 'spam' } } })
    expect((await get('filter=hidden')).body.items[0].state).toBe('account_disabled')

    expect((await get('q=gunung batur')).body.items.map((e) => e.slug)).toEqual(['batur-pura-jati-aaa111'])
    expect((await get('q=rani')).body.items.map((e) => e.slug)).toEqual(['abang-suter-bbb222'])
    expect((await get('q=open trip')).body.total).toBe(1)
    expect((await get('limit=1&page=2')).body).toMatchObject({ total: 2, items: [{ slug: 'batur-pura-jati-aaa111' }] })
    expect((await get('filter=semua')).status).toBe(400)
  })
})

describe('sembunyikan dan tampilkan entri', () => {
  test('hide: 404 di /public/entries/:slug, hilang dari profil publik, pemilik diberi tahu, dan tidak bisa mempublikkan ulang', async () => {
    const { sayz, admin, clean, as } = await setup()
    const res = await request(app).post(`${api}/admin/public/entries/${clean._id}/hide`).set(as(admin)).send(hideBody)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ state: 'hidden', hiddenByAdmin: { reason: 'spam' }, moderationLog: [{ action: 'hide', reason: 'spam' }] })

    expect((await request(app).get(`${api}/public/entries/batur-pura-jati-aaa111`)).status).toBe(404)
    expect((await request(app).put(`${api}/public/entries/batur-pura-jati-aaa111/like`).set(as(sayz))).status).toBe(404)
    expect((await request(app).get(`${api}/public/users/sayz`)).body.entries).toEqual([])

    const note = await Notification.findOne({ user_id: sayz.user._id, type: 'entry_hidden' }).lean()
    expect(note).toMatchObject({
      text: 'Entri logbook-mu di Gunung Batur (Pura Jati) disembunyikan dari publik karena spam/promosi. Catatan berisi nomor WA untuk jualan open trip. Kamu masih bisa melihat dan mengeditnya.',
      to: `/logbook/${clean._id}`,
    })

    // pemilik boleh memprivatkan, tetapi tidak boleh mempublikkan lagi
    const visibility = (isPublic) => request(app).patch(`${api}/logbooks/${clean._id}/visibility`).set(as(sayz)).send({ isPublic })
    const republish = await visibility(true)
    expect(republish.status).toBe(403)
    expect(republish.body).toMatchObject({ code: 'ENTRY_HIDDEN_BY_ADMIN', reason: 'spam' })
    expect((await visibility(false)).status).toBe(200)
  })

  test('hide dua kali tidak mengubah apa pun; show memulihkan dan mencatat riwayat tanpa notifikasi', async () => {
    const { sayz, admin, clean, as } = await setup()
    const hide = () => request(app).post(`${api}/admin/public/entries/${clean._id}/hide`).set(as(admin)).send(hideBody)
    await hide()
    expect((await hide()).body.moderationLog).toHaveLength(1)
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(1)

    const show = await request(app).post(`${api}/admin/public/entries/${clean._id}/show`).set(as(admin))
    expect(show.status).toBe(200)
    expect(show.body).toMatchObject({ state: 'shown', hiddenByAdmin: null })
    expect(show.body.moderationLog.map((l) => l.action)).toEqual(['hide', 'show'])
    expect((await request(app).get(`${api}/public/entries/batur-pura-jati-aaa111`)).status).toBe(200)
    expect(await Notification.countDocuments({ user_id: sayz.user._id })).toBe(1)
  })

  test('detail entri, validasi alasan, dan 404 untuk entri privat atau id salah', async () => {
    const { sayz, admin, clean, as } = await setup()
    await Logbook.updateOne({ _id: clean._id }, { $set: { crew: [sayz.user._id] } })
    const detail = await request(app).get(`${api}/admin/public/entries/${clean._id}`).set(as(admin))
    expect(detail.body).toMatchObject({ isPublic: true, photos: [], crew: [{ username: 'sayz' }], moderationLog: [] })

    const post = (body) => request(app).post(`${api}/admin/public/entries/${clean._id}/hide`).set(as(admin)).send(body)
    expect((await post({})).body.message).toBe('Pilih alasan')
    expect((await post({ reason: 'other' })).body.message).toBe('Tulis catatan untuk alasan "Lainnya"')

    const privat = await Logbook.findOne({ isPublic: false }).lean()
    for (const id of [privat._id, 'abc']) {
      expect((await request(app).get(`${api}/admin/public/entries/${id}`).set(as(admin))).status).toBe(404)
    }
  })
})

describe('profil publik', () => {
  test('daftar profil publik dengan flags; profil privat tidak ikut', async () => {
    const { admin, as } = await setup()
    await createUser({ name: 'Budi', username: 'budi', email: 'budi@email.com', isProfilePublic: false })
    await User.updateOne({ username: 'sayz' }, { $set: { 'socials.website': 'https://sayz.dev' } })

    const res = await request(app).get(`${api}/admin/public/profiles`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.items.map((p) => p.username).sort()).toEqual(['rani.n', 'sayz'])
    const byName = Object.fromEntries(res.body.items.map((p) => [p.username, p]))
    expect(byName['rani.n']).toMatchObject({ publicEntryCount: 1, state: 'shown', flags: ['promo'] })
    expect(byName.sayz.flags).toEqual(['link'])

    const flagged = await request(app).get(`${api}/admin/public/profiles?filter=flag&q=porter`).set(as(admin))
    expect(flagged.body.items.map((p) => p.username)).toEqual(['rani.n'])
  })

  test('hide profil: halaman profil dan semua entrinya 404, akun tetap bisa login, show memulihkan', async () => {
    const { sayz, admin, as } = await setup()
    const hide = await request(app).post(`${api}/admin/public/profiles/${sayz.user._id}/hide`).set(as(admin)).send({ reason: 'inappropriate', note: '' })
    expect(hide.status).toBe(200)
    expect(hide.body).toMatchObject({ state: 'hidden', entries: [{ slug: 'batur-pura-jati-aaa111', state: 'profile_hidden' }] })

    expect((await request(app).get(`${api}/public/users/sayz`)).status).toBe(404)
    expect((await request(app).get(`${api}/public/entries/batur-pura-jati-aaa111`)).status).toBe(404)
    expect((await request(app).post(`${api}/auth/login`).send({ identifier: 'sayz', password: 'rahasia123' })).status).toBe(200)

    const note = await Notification.findOne({ user_id: sayz.user._id, type: 'profile_hidden' }).lean()
    expect(note.text).toBe(
      'Profil publikmu disembunyikan karena konten tidak pantas. Profil dan entri publikmu tidak terlihat pengunjung, tapi akunmu tetap aktif.',
    )

    const show = await request(app).post(`${api}/admin/public/profiles/${sayz.user._id}/show`).set(as(admin))
    expect(show.body.moderationLog.map((l) => l.action)).toEqual(['hide', 'show'])
    expect((await request(app).get(`${api}/public/users/sayz`)).status).toBe(200)
    expect((await request(app).get(`${api}/public/entries/batur-pura-jati-aaa111`)).status).toBe(200)
  })

  test('profil privat, akun admin, dan id salah dibalas 404; pengguna biasa 403', async () => {
    const { sayz, admin, as } = await setup()
    await User.updateOne({ _id: sayz.user._id }, { $set: { isProfilePublic: false } })
    for (const id of [sayz.user._id, admin.user._id, 'abc']) {
      const res = await request(app).get(`${api}/admin/public/profiles/${id}`).set(as(admin))
      expect(res.status).toBe(404)
      expect(res.body.message).toBe('Profil publik tidak ditemukan')
    }
    expect((await request(app).get(`${api}/admin/public/profiles`).set(as(sayz))).status).toBe(403)
  })
})

import request from 'supertest'
import app from '../src/app.js'
import { ORPHAN_COVER_AGE_MS, sweepUnusedCovers } from '../src/controllers/adminMountain.controller.js'
import Checklist from '../src/models/Checklist.js'
import Logbook from '../src/models/Logbook.js'
import Mountain from '../src/models/Mountain.js'
import Notification from '../src/models/Notification.js'
import Review from '../src/models/Review.js'
import Route from '../src/models/Route.js'
import User from '../src/models/User.js'
import { FAKE_IMAGE, PNG_1PX, createAdmin, createChecklist, createLogbook, createMountain, createRoute, createUser } from './helpers/factory.js'
import { photoCount, photoExists } from './helpers/photos.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H1. Gunung dan Jalur

const api = '/api/v1'
const day = 24 * 60 * 60 * 1000
const dateOnly = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString().slice(0, 10)

async function setup() {
  const batur = await createMountain()
  await createRoute(batur)
  const sayz = await createUser()
  const admin = await createAdmin()
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, sayz, admin, as }
}

const rinjani = {
  name: 'Gunung Rinjani',
  location: 'Lombok Timur',
  province: 'Nusa Tenggara Barat',
  elevation: 3726,
  difficulty: 'hard',
  description: 'Gunung api dengan danau Segara Anak.',
  volcano: { level: 2, verifiedAt: '5 Okt 2026, 08.00', source: { label: 'magma.esdm.go.id', url: 'https://magma.esdm.go.id' } },
  hikingInfo: { rules: 'Wajib membawa turun sampah', officialLink: { label: 'Situs resmi', url: 'https://contoh-resmi.id' } },
  emergency: [{ type: 'sar', name: 'Pos SAR Mataram', phone: '115' }],
}

const routeBody = {
  name: 'Sembalun',
  difficulty: 'medium',
  duration: '8-10 jam naik',
  basecamp: { name: 'Basecamp Sembalun', price: 150000, whatsapp: '628123456780', lat: -8.368, lng: 116.52 },
  summit: { name: 'Puncak Rinjani', lat: -8.4113, lng: 116.4573 },
  posts: [
    { name: 'Pos 1', distance: '2,5 km', duration: '1 jam', lat: -8.38, lng: 116.509 },
    { name: 'Pos 2', distance: '4 km', duration: '2 jam', facilities: ['water', 'danger'], dangerNote: 'rawan longsor' },
  ],
  path: [
    [-8.368, 116.52],
    [-8.38, 116.509],
    [-8.4113, 116.4573],
  ],
}

describe('akses', () => {
  test('tulis gunung/jalur: tanpa token 401, pengguna biasa 403', async () => {
    const { sayz, as } = await setup()
    expect((await request(app).post(`${api}/mountains`).send(rinjani)).status).toBe(401)
    expect((await request(app).post(`${api}/mountains`).set(as(sayz)).send(rinjani)).status).toBe(403)
    expect((await request(app).delete(`${api}/mountains/batur`).set(as(sayz))).status).toBe(403)
    expect((await request(app).put(`${api}/routes/000000000000000000000000`).set(as(sayz)).send(routeBody)).status).toBe(403)
    expect((await request(app).get(`${api}/admin/mountains`).set(as(sayz))).status).toBe(403)
  })
})

describe('POST dan PUT /mountains', () => {
  test('tambah: slug dari nama, label gunung api dari level, tampil di halaman publik', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(`${api}/mountains`).set(as(admin)).send(rinjani)
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      id: 'rinjani',
      status: 'open',
      volcano: { level: 2, label: 'Waspada' },
      emergency: [{ type: 'sar', name: 'Pos SAR Mataram', phone: '115' }],
      routes: [],
      usage: { logbooks: 0, checklists: 0, reviews: 0 },
      archivedAt: null,
    })
    expect(res.body.missing.general).toEqual(['cover', 'registration', 'weather', 'routes'])

    const pub = await request(app).get(`${api}/mountains/rinjani`)
    expect(pub.status).toBe(200)
    expect(pub.body.emergency).toEqual([{ type: 'sar', title: 'SAR setempat', name: 'Pos SAR Mataram', phone: '115' }])
  })

  test('nama yang sama 409, isian wajib 400, tautan tanpa https 400', async () => {
    const { admin, as } = await setup()
    const post = (body) => request(app).post(`${api}/mountains`).set(as(admin)).send(body)
    const dup = await post({ ...rinjani, name: 'Batur' })
    expect(dup.status).toBe(409)
    expect(dup.body.code).toBe('MOUNTAIN_NAME_TAKEN')

    const { location, ...noLocation } = rinjani
    expect((await post(noLocation)).body.message).toBe('Lokasi/kabupaten wajib diisi')
    const http = await post({ ...rinjani, cover: 'http://contoh.com/a.jpg' })
    expect(http.body.message).toBe('Foto sampul harus diunggah atau berupa tautan gambar yang diawali https://')
    expect((await post({ ...rinjani, managed_by: 'x' })).status).toBe(400)
  })

  test('ubah: slug tetap walau nama diganti; perubahan status memberi tahu pengguna terkait', async () => {
    const { batur, sayz, admin, as } = await setup()
    const rani = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' })
    const budi = await createUser({ name: 'Budi', username: 'budi', email: 'budi@email.com' })
    await User.updateOne({ _id: sayz.user._id }, { $push: { savedMountains: batur._id } })
    await createChecklist(batur, rani.user, { plannedDate: new Date(`${dateOnly(5)}T00:00:00Z`) })
    await createChecklist(batur, budi.user, { plannedDate: new Date(`${dateOnly(-5)}T00:00:00Z`) }) // sudah lewat

    const res = await request(app)
      .put(`${api}/mountains/batur`)
      .set(as(admin))
      .send({ ...rinjani, name: 'Gunung Batur Kintamani', status: 'closed', volcano: null })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ id: 'batur', name: 'Gunung Batur Kintamani', status: 'closed', volcano: null })

    const notes = await Notification.find({ type: 'mountain_status' }).lean()
    expect(notes.map((n) => String(n.user_id)).sort()).toEqual([String(sayz.user._id), String(rani.user._id)].sort())
    expect(notes[0]).toMatchObject({ text: 'Status Gunung Batur Kintamani sekarang Jalur Tutup.', to: '/mountain/batur' })
  })
})

describe('PATCH /mountains/:id/status', () => {
  test('status berubah: notifikasi sekali; status sama: tanpa notifikasi; status salah 400', async () => {
    const { batur, sayz, admin, as } = await setup()
    await User.updateOne({ _id: sayz.user._id }, { $push: { savedMountains: batur._id } })
    const patch = (status) => request(app).patch(`${api}/mountains/batur/status`).set(as(admin)).send({ status })

    expect((await patch('quota_full')).body.status).toBe('quota_full')
    await patch('quota_full')
    const notes = await Notification.find({ user_id: sayz.user._id }).lean()
    expect(notes.map((n) => n.text)).toEqual(['Status Gunung Batur sekarang Kuota Penuh.'])
    expect((await patch('libur')).status).toBe(400)
    expect((await request(app).patch(`${api}/mountains/tidakada/status`).set(as(admin)).send({ status: 'open' })).status).toBe(404)
  })
})

describe('arsip, pulihkan, hapus permanen', () => {
  test('arsip: hilang dari semua endpoint publik, tetap ada di /admin/mountains?archived=true', async () => {
    const { batur, sayz, admin, as } = await setup()
    await createMountain({ slug: 'agung', name: 'Gunung Agung', province: 'Bali' })
    await User.updateOne({ _id: sayz.user._id }, { $push: { savedMountains: batur._id } })

    const archived = await request(app).post(`${api}/mountains/batur/archive`).set(as(admin))
    expect(archived.status).toBe(200)
    expect(typeof archived.body.archivedAt).toBe('string')

    expect((await request(app).get(`${api}/mountains`)).body.map((m) => m.id)).toEqual(['agung'])
    expect((await request(app).get(`${api}/mountains/recommended`)).body.map((m) => m.id)).toEqual(['agung'])
    expect((await request(app).get(`${api}/mountains/batur`)).status).toBe(404)
    expect((await request(app).get(`${api}/mountains/batur/reviews`)).status).toBe(404)
    const review = { rating: 5, text: 'Jalurnya jelas dan bersih' }
    expect((await request(app).post(`${api}/mountains/batur/reviews`).set(as(sayz)).send(review)).status).toBe(404)
    // batal simpan tetap boleh
    expect((await request(app).delete(`${api}/users/me/saved-mountains/batur`).set(as(sayz))).body).toEqual({ saved: false })

    const adminList = await request(app).get(`${api}/admin/mountains?archived=true`).set(as(admin))
    expect(adminList.body.items.map((m) => m.id)).toEqual(['batur'])
    expect((await request(app).get(`${api}/admin/mountains`).set(as(admin))).body.items.map((m) => m.id)).toEqual(['agung'])

    const restored = await request(app).post(`${api}/mountains/batur/restore`).set(as(admin))
    expect(restored.body.archivedAt).toBeNull()
    expect((await request(app).get(`${api}/mountains/batur`)).status).toBe(200)
  })

  test('hapus permanen: 409 MOUNTAIN_IN_USE bila dipakai; bila belum, gunung dan jalurnya hilang', async () => {
    const { batur, sayz, admin, as } = await setup()
    await createLogbook(sayz.user, batur)
    await Review.create({ mountain_id: batur._id, user_id: sayz.user._id, rating: 4, text: 'Jalurnya jelas sekali' })
    const used = await request(app).delete(`${api}/mountains/batur`).set(as(admin))
    expect(used.status).toBe(409)
    expect(used.body).toMatchObject({ code: 'MOUNTAIN_IN_USE', usage: { logbooks: 1, checklists: 0, reviews: 1 } })

    const agung = await createMountain({ slug: 'agung', name: 'Gunung Agung' })
    await createRoute(agung, { name: 'Besakih' })
    await User.updateOne({ _id: sayz.user._id }, { $push: { savedMountains: agung._id } })
    const ok = await request(app).delete(`${api}/mountains/agung`).set(as(admin))
    expect(ok.status).toBe(200)
    expect(await Mountain.exists({ slug: 'agung' })).toBeNull()
    expect(await Route.countDocuments({ mountain_id: agung._id })).toBe(0)
    expect((await User.findById(sayz.user._id).lean()).savedMountains).toEqual([])
  })
})

describe('jalur', () => {
  test('tambah jalur: koordinat jadi checkpoint peta publik; daftar Admin memuat id, pos, dan kelengkapan', async () => {
    const { admin, as } = await setup()
    await request(app).post(`${api}/mountains`).set(as(admin)).send(rinjani)
    const res = await request(app).post(`${api}/mountains/rinjani/routes`).set(as(admin)).send(routeBody)
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      name: 'Sembalun',
      basecamp: { name: 'Basecamp Sembalun', price: 150000, lat: -8.368, lng: 116.52 },
      summit: { name: 'Puncak Rinjani', lat: -8.4113 },
      posts: [
        { name: 'Pos 1', lat: -8.38, lng: 116.509, facilities: [] },
        { name: 'Pos 2', lat: null, lng: null, facilities: ['water', 'danger'], dangerNote: 'rawan longsor' },
      ],
      mapAvailable: true,
      pathPointCount: 3,
    })

    const map = await request(app).get(`${api}/public/mountains/rinjani/routes/Sembalun/map`)
    expect(map.status).toBe(200)
    expect(map.body.checkpoints.map((c) => [c.type, c.name])).toEqual([
      ['basecamp', 'Basecamp Sembalun'],
      ['post', 'Pos 1'],
      ['summit', 'Puncak Rinjani'],
    ])
    // kontak basecamp ikut dikirim untuk tombol darurat di peta
    expect(map.body.contact).toEqual({ name: 'Basecamp Sembalun', phone: null, whatsapp: '628123456780' })

    const list = await request(app).get(`${api}/admin/mountains?q=rinjani`).set(as(admin))
    expect(list.body.items[0].routes[0].id).toBe(res.body.id)
    // jalur Sembalun lengkap, jadi tidak muncul di daftar yang belum diisi
    expect(list.body.items[0].missing.routes).toEqual([])
    const baturList = await request(app).get(`${api}/admin/mountains?q=batur`).set(as(admin))
    expect(baturList.body.items[0].missing.routes).toEqual([
      { routeId: expect.any(String), name: 'Pura Jati', items: ['basecamp', 'price', 'basecampContact', 'posts', 'map'] },
    ])
  })

  test('validasi jalur: nama ganda, pos ganda, koordinat tidak berpasangan, gunung tidak ada', async () => {
    const { admin, as } = await setup()
    const post = (body, slug = 'batur') => request(app).post(`${api}/mountains/${slug}/routes`).set(as(admin)).send(body)
    expect((await post({ ...routeBody, name: 'Pura Jati' })).body.message).toBe('Nama jalur sudah dipakai di gunung ini')
    expect((await post({ ...routeBody, posts: [{ name: 'Pos 1' }, { name: 'pos 1' }] })).body.message).toBe('Nama pos dalam satu jalur tidak boleh sama')
    expect((await post({ ...routeBody, summit: { name: 'Puncak', lat: -8.1 } })).body.message).toBe('Isi latitude dan longitude bersamaan')
    expect((await post({ ...routeBody, path: [[-8.1]] })).status).toBe(400)
    expect((await post(routeBody, 'tidakada')).status).toBe(404)
  })

  test('ubah jalur: ganti nama ikut mengganti rujukan lama; path tidak dikirim = tetap, null = hapus peta', async () => {
    const { batur, sayz, admin, as } = await setup()
    const route = await Route.findOne({ mountain_id: batur._id })
    await createLogbook(sayz.user, batur)
    await createChecklist(batur, sayz.user)
    await Review.create({ mountain_id: batur._id, user_id: sayz.user._id, rating: 4, text: 'Jalurnya jelas sekali', route: 'Pura Jati' })

    const put = (body) => request(app).put(`${api}/routes/${route._id}`).set(as(admin)).send(body)
    const renamed = await put({ ...routeBody, name: 'Pura Jati Baru' })
    expect(renamed.status).toBe(200)
    for (const model of [Logbook, Checklist, Review]) {
      expect((await model.findOne({ mountain_id: batur._id }).lean()).route).toBe('Pura Jati Baru')
    }

    const { path, ...withoutPath } = routeBody
    expect((await put({ ...withoutPath, name: 'Pura Jati Baru' })).body.pathPointCount).toBe(3)
    expect((await put({ ...withoutPath, name: 'Pura Jati Baru', path: null })).body.mapAvailable).toBe(false)

    expect((await request(app).delete(`${api}/routes/${route._id}`).set(as(admin))).status).toBe(200)
    expect((await request(app).delete(`${api}/routes/${route._id}`).set(as(admin))).status).toBe(404)
    expect((await request(app).put(`${api}/routes/abc`).set(as(admin)).send(routeBody)).status).toBe(404)
  })
})

describe('POST /admin/routes/gpx-preview', () => {
  const gpx = `<?xml version="1.0"?>
<gpx version="1.1" creator="uji">
  <wpt lat="-8.368" lon="116.52"><name>Basecamp</name></wpt>
  <wpt lat="-8.4113" lon="116.4573"><name>Puncak Rinjani</name></wpt>
  <trk><name>Jejak naik</name>
    <trkseg><trkpt lat="-8.368" lon="116.52"/><trkpt lat="-8.369" lon="116.519"/></trkseg>
    <trkseg><trkpt lat="-8.370" lon="116.518"/></trkseg>
  </trk>
  <trk><name>Satu titik</name><trkseg><trkpt lat="-8.1" lon="116.1"/></trkseg></trk>
</gpx>`

  test('membaca jejak (segmen digabung) dan waypoint tanpa menyimpan apa pun', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(`${api}/admin/routes/gpx-preview`).set(as(admin)).attach('file', Buffer.from(gpx), 'sembalun.gpx')
    expect(res.status).toBe(200)
    expect(res.body.fileName).toBe('sembalun.gpx')
    expect(res.body.tracks).toHaveLength(1)
    expect(res.body.tracks[0]).toMatchObject({ name: 'Jejak naik', pointCount: 3 })
    expect(res.body.tracks[0].points[2]).toEqual([-8.37, 116.518])
    expect(res.body.tracks[0].avgSpacingM).toBeGreaterThan(100)
    expect(res.body.waypoints).toEqual([
      { name: 'Basecamp', lat: -8.368, lng: 116.52 },
      { name: 'Puncak Rinjani', lat: -8.4113, lng: 116.4573 },
    ])
    expect(await Route.countDocuments()).toBe(1) // hanya jalur dari setup
  })

  test('tanpa berkas, bukan .gpx, berkas rusak, atau tanpa jejak dibalas 400', async () => {
    const { sayz, admin, as } = await setup()
    const send = (content, name) => request(app).post(`${api}/admin/routes/gpx-preview`).set(as(admin)).attach('file', Buffer.from(content), name)
    expect((await request(app).post(`${api}/admin/routes/gpx-preview`).set(as(admin))).body.message).toBe('Pilih berkas GPX')
    expect((await send(gpx, 'jalur.txt')).body.message).toBe('Berkas harus berformat .gpx')
    expect((await send('<gpx><trk>', 'rusak.gpx')).status).toBe(400)
    expect((await send('<gpx><wpt lat="1" lon="2"/></gpx>', 'titik.gpx')).body.message).toMatch(/^Berkas tidak bisa dibaca/)
    const wrongField = await request(app).post(`${api}/admin/routes/gpx-preview`).set(as(admin)).attach('photo', Buffer.from(gpx), 'a.gpx')
    expect(wrongField.body.message).toBe('Berkas GPX harus dikirim pada field "file"')
    expect((await request(app).post(`${api}/admin/routes/gpx-preview`).set(as(sayz)).attach('file', Buffer.from(gpx), 'a.gpx')).status).toBe(403)
  })
})

describe('POST /admin/mountains/cover (unggah foto sampul)', () => {
  test('foto tersimpan, dipakai sebagai cover, dan dihapus saat diganti', async () => {
    const { admin, as } = await setup()
    const upload = () => request(app).post(`${api}/admin/mountains/cover`).set(as(admin)).attach('photo', PNG_1PX, 'puncak.png')

    const first = await upload()
    expect(first.status).toBe(201)
    expect(first.body.url).toMatch(/^https?:\/\/.+\/api\/v1\/photos\/[0-9a-f]{24}\.png$/)

    // URL lengkap dari unggahan dikirim balik oleh form; disimpan relatif, dikirim lengkap
    const created = await request(app).post(`${api}/mountains`).set(as(admin)).send({ ...rinjani, cover: first.body.url })
    expect(created.status).toBe(201)
    expect(created.body.cover).toBe(first.body.url)
    expect((await Mountain.findOne({ slug: 'rinjani' }).lean()).cover).toMatch(/^\/api\/v1\/photos\//)
    expect((await request(app).get(`${api}/mountains/rinjani`)).body.cover).toBe(first.body.url)

    const second = await upload()
    const updated = await request(app).put(`${api}/mountains/rinjani`).set(as(admin)).send({ ...rinjani, cover: second.body.url })
    expect(updated.body.cover).toBe(second.body.url)
    expect(await photoExists(first.body.url)).toBe(false)
    expect(await photoExists(second.body.url)).toBe(true)

    // tautan dari situs lain tetap boleh; foto unggahan lama ikut dihapus
    const external = await request(app).put(`${api}/mountains/rinjani`).set(as(admin)).send({ ...rinjani, cover: 'https://contoh.id/rinjani.jpg' })
    expect(external.body.cover).toBe('https://contoh.id/rinjani.jpg')
    expect(await photoCount()).toBe(0)
  })

  test('unggahan yang tidak jadi dipakai dibersihkan; sampul yang dipakai tetap ada', async () => {
    const { admin, as } = await setup()
    const upload = () => request(app).post(`${api}/admin/mountains/cover`).set(as(admin)).attach('photo', PNG_1PX, 'puncak.png')

    const used = await upload()
    await request(app).post(`${api}/mountains`).set(as(admin)).send({ ...rinjani, cover: used.body.url })
    const abandoned = await upload() // dipilih di form, lalu diganti/dibatalkan sebelum disimpan

    // unggahan yang masih baru tidak disentuh: bisa jadi form-nya sedang diisi
    expect(await sweepUnusedCovers()).toBe(0)
    expect(await photoExists(abandoned.body.url)).toBe(true)

    expect(await sweepUnusedCovers(Date.now() + ORPHAN_COVER_AGE_MS + 1000)).toBe(1)
    expect(await photoExists(abandoned.body.url)).toBe(false)
    expect(await photoExists(used.body.url)).toBe(true)

    // lepas sampulnya supaya uji berikutnya mulai tanpa foto
    await request(app).put(`${api}/mountains/rinjani`).set(as(admin)).send({ ...rinjani, cover: null })
    expect(await photoCount()).toBe(0)
  })

  test('bukan gambar → 400; tanpa berkas → 400; bukan Admin → 403; tautan http ditolak', async () => {
    const { sayz, admin, as } = await setup()
    const send = (who, file) => {
      const req = request(app).post(`${api}/admin/mountains/cover`).set(as(who))
      return file ? req.attach('photo', file, 'x.png') : req
    }
    expect((await send(admin, FAKE_IMAGE)).status).toBe(400)
    expect((await send(admin)).status).toBe(400)
    expect((await send(sayz, PNG_1PX)).status).toBe(403)
    const http = await request(app).post(`${api}/mountains`).set(as(admin)).send({ ...rinjani, cover: 'http://contoh.id/a.jpg' })
    expect(http.status).toBe(400)
    expect(await photoCount()).toBe(0)
  })
})

import request from 'supertest'
import app from '../src/app.js'
import Checklist from '../src/models/Checklist.js'
import ChecklistTemplate from '../src/models/ChecklistTemplate.js'
import Invitation from '../src/models/Invitation.js'
import User from '../src/models/User.js'
import { toDateOnly } from '../src/utils/date.js'
import { PNG_1PX, createChecklist, createLogbook, createMountain, createRoute, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Fase 9a: paket Free/Pro dan batas paket (403 PLAN_LIMIT)

const api = '/api/v1'
const DAY = 24 * 60 * 60 * 1000
const planDay = (offset) => new Date(`${toDateOnly(new Date(Date.now() + offset * DAY))}T00:00:00.000Z`)
const makePro = (user, days = 30) => User.updateOne({ _id: user._id }, { $set: { proUntil: new Date(Date.now() + days * DAY) } })
const as = (who) => ({ Authorization: `Bearer ${who.token}` })

async function setup() {
  const batur = await createMountain()
  await createRoute(batur)
  const sayz = await createUser()
  return { batur, sayz }
}

const extraUser = (i) => createUser({ name: `Teman ${i}`, username: `teman${i}`, email: `teman${i}@email.com` })

describe('GET /billing/plans', () => {
  test('tanpa login: paket, harga dari server, batas Free/Pro', async () => {
    const res = await request(app).get(`${api}/billing/plans`)
    expect(res.status).toBe(200)
    expect(res.body.plans).toEqual([
      { id: 'pro_30', label: 'Pro 30 hari', price: 19000, days: 30 },
      { id: 'pro_365', label: 'Pro 365 hari', price: 149000, days: 365 },
    ])
    expect(res.body.limits.free).toEqual({ offlineMaps: 3, activeChecklists: 3, membersPerChecklist: 5, templates: 2, photosPerEntry: 3 })
    expect(res.body.limits.pro).toEqual({ offlineMaps: null, activeChecklists: null, membersPerChecklist: 20, templates: null, photosPerEntry: 10 })
    expect(res.body.perks.pro.proBadge).toBe(true)
  })
})

describe('GET /billing/me dan isPro di sesi', () => {
  test('Free: isPro false dan pemakaian kuota; checklist yang rencananya lewat tidak dihitung aktif', async () => {
    const { batur, sayz } = await setup()
    await createChecklist(batur, sayz.user, { plannedDate: planDay(5) })
    await createChecklist(batur, sayz.user, { plannedDate: planDay(-5) }) // sudah lewat
    const teman = await extraUser(1)
    await createChecklist(batur, teman.user, { members: [sayz.user] }) // sayz hanya anggota
    await ChecklistTemplate.create({ user_id: sayz.user._id, name: 'Punyaku', items: [] })

    const res = await request(app).get(`${api}/billing/me`).set(as(sayz))
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      isPro: false,
      proUntil: null,
      usage: { activeChecklists: { used: 1, limit: 3 }, templates: { used: 1, limit: 2 } },
    })
    expect((await request(app).get(`${api}/billing/me`)).status).toBe(401)
  })

  test('Pro: batas null; login mengirim isPro dan proUntil', async () => {
    const { sayz } = await setup()
    await makePro(sayz.user)
    const me = await request(app).get(`${api}/billing/me`).set(as(sayz))
    expect(me.body.isPro).toBe(true)
    expect(me.body.usage.activeChecklists.limit).toBeNull()

    const login = await request(app).post(`${api}/auth/login`).send({ identifier: 'sayz', password: 'rahasia123' })
    expect(login.body.user).toMatchObject({ isPro: true, proUntil: expect.any(String) })
  })

  test('Pro yang sudah lewat dianggap Free', async () => {
    const { sayz } = await setup()
    await makePro(sayz.user, -1)
    const me = await request(app).get(`${api}/billing/me`).set(as(sayz))
    expect(me.body.isPro).toBe(false)
    expect(me.body.proUntil).not.toBeNull()
  })
})

describe('Batas checklist aktif (POST /checklists)', () => {
  const create = (who) => request(app).post(`${api}/checklists`).set(as(who)).send({ mountainId: 'batur', route: 'Pura Jati' })

  test('Free: checklist aktif ke-4 ditolak 403 PLAN_LIMIT beserta limit; yang rencananya lewat tidak dihitung', async () => {
    const { batur, sayz } = await setup()
    await createChecklist(batur, sayz.user, { plannedDate: planDay(-1) })
    for (let i = 0; i < 3; i++) expect((await create(sayz)).status).toBe(201)
    const fourth = await create(sayz)
    expect(fourth.status).toBe(403)
    expect(fourth.body).toMatchObject({ code: 'PLAN_LIMIT', limit: 3 })
  })

  test('Pro lolos; setelah Pro berakhir, checklist lama tetap bisa dibuka tapi yang baru ditolak', async () => {
    const { sayz } = await setup()
    await makePro(sayz.user)
    for (let i = 0; i < 4; i++) expect((await create(sayz)).status).toBe(201)

    await makePro(sayz.user, -1)
    const [first] = await Checklist.find().lean()
    expect((await request(app).get(`${api}/checklists/${first._id}`).set(as(sayz))).status).toBe(200)
    expect((await create(sayz)).status).toBe(403)
  })
})

describe('Batas template pribadi (POST /checklists/:id/template)', () => {
  test('Free: template ke-3 ditolak; Pro lolos', async () => {
    const { batur, sayz } = await setup()
    const checklist = await createChecklist(batur, sayz.user)
    const save = (name) => request(app).post(`${api}/checklists/${checklist._id}/template`).set(as(sayz)).send({ name })
    expect((await save('Satu')).status).toBe(201)
    expect((await save('Dua')).status).toBe(201)
    const third = await save('Tiga')
    expect(third.status).toBe(403)
    expect(third.body).toMatchObject({ code: 'PLAN_LIMIT', limit: 2 })

    await makePro(sayz.user)
    expect((await save('Tiga')).status).toBe(201)
  })
})

describe('Batas foto per entri (POST /logbooks/:id/photos)', () => {
  test('Free: foto ke-4 ditolak 403 PLAN_LIMIT; Pro lolos sampai batas 10', async () => {
    const { batur, sayz } = await setup()
    const three = Array.from({ length: 3 }, (_, i) => ({ url: `https://contoh.cdn/foto-${i}.jpg` }))
    const entry = await createLogbook(sayz.user, batur, { photos: three })
    const upload = () => request(app).post(`${api}/logbooks/${entry._id}/photos`).set(as(sayz)).attach('photo', PNG_1PX, 'a.png')
    const fourth = await upload()
    expect(fourth.status).toBe(403)
    expect(fourth.body).toMatchObject({ code: 'PLAN_LIMIT', limit: 3 })

    await makePro(sayz.user)
    expect((await upload()).status).toBe(201)
  })
})

describe('Batas anggota mengikuti paket Ketua', () => {
  async function fullChecklist(batur, leader, count) {
    const members = []
    for (let i = 0; i < count; i++) members.push((await extraUser(i)).user)
    return createChecklist(batur, leader, { members })
  }

  test('Free: anggota ke-6 ditolak lewat undangan, terima undangan, dan tautan', async () => {
    const { batur, sayz } = await setup()
    const checklist = await fullChecklist(batur, sayz.user, 4) // Ketua + 4 = 5
    const late = await createUser({ name: 'Telat', username: 'telat', email: 'telat@email.com' })

    const invite = await request(app).post(`${api}/checklists/${checklist._id}/invitations`).set(as(sayz)).send({ username: 'telat' })
    expect(invite.status).toBe(403)
    expect(invite.body).toMatchObject({ code: 'PLAN_LIMIT', limit: 5 })

    const join = await request(app).post(`${api}/invites/${checklist.inviteCode}/join`).set(as(late))
    expect(join.status).toBe(403)

    const pending = await Invitation.create({ checklist_id: checklist._id, invitedUser_id: late.user._id, invitedBy: sayz.user._id })
    const accept = await request(app).post(`${api}/invitations/${pending._id}/accept`).set(as(late))
    expect(accept.status).toBe(403)
    expect((await Checklist.findById(checklist._id).lean()).members).toHaveLength(5)
  })

  test('anggota lama yang membuka tautan lagi tetap 200; Ketua Pro boleh sampai 20', async () => {
    const { batur, sayz } = await setup()
    const checklist = await fullChecklist(batur, sayz.user, 4)
    const member = await createUser({ name: 'Teman 0', username: 'teman0b', email: 'x@email.com' })
    await Checklist.updateOne({ _id: checklist._id }, { $set: { 'members.1.user_id': member.user._id } })
    expect((await request(app).post(`${api}/invites/${checklist.inviteCode}/join`).set(as(member))).status).toBe(200)

    await makePro(sayz.user)
    const late = await createUser({ name: 'Telat', username: 'telat', email: 'telat@email.com' })
    expect((await request(app).post(`${api}/invites/${checklist.inviteCode}/join`).set(as(late))).status).toBe(200)
  })
})

describe('isPro di profil publik', () => {
  test('GET /public/users/:username mengirim isPro', async () => {
    const { sayz } = await setup()
    expect((await request(app).get(`${api}/public/users/sayz`)).body.user.isPro).toBe(false)
    await makePro(sayz.user)
    expect((await request(app).get(`${api}/public/users/sayz`)).body.user.isPro).toBe(true)
  })
})

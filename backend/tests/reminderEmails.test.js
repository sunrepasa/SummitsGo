import request from 'supertest'
import app from '../src/app.js'
import { env } from '../src/config/env.js'
import Checklist from '../src/models/Checklist.js'
import User from '../src/models/User.js'
import { addDays, parseDay, toDateOnly } from '../src/utils/date.js'
import { mailer } from '../src/utils/email.js'
import { createChecklist, createMountain, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Email pengingat harian (Vercel Cron). Pengirim email diganti tiruan: tes tidak pernah mengirim email sungguhan.

const api = '/api/v1'
const SECRET = 'rahasia-cron-untuk-tes-saja-1234'
const DAY = 24 * 60 * 60 * 1000
const original = { ...mailer }
const originalEmail = { ...env.email }
let sent
let failNext

beforeEach(() => {
  env.cronSecret = SECRET
  env.email.brevoApiKey = 'xkeysib-tiruan'
  env.email.from = 'pengingat@summitsgo.test'
  sent = []
  failNext = false
  mailer.send = async (mail) => {
    if (failNext) throw new Error('layanan email sedang gangguan')
    sent.push(mail)
  }
})

afterAll(() => {
  Object.assign(mailer, original)
  Object.assign(env.email, originalEmail)
  env.cronSecret = ''
})

const runCron = (secret = SECRET) => request(app).get(`${api}/cron/reminders`).set('Authorization', `Bearer ${secret}`)
const today = () => parseDay(toDateOnly(new Date()))

async function tripInDays(days, extraMembers = []) {
  const { user: leader } = await createUser()
  const mountain = await createMountain()
  const checklist = await createChecklist(mountain, leader, { members: extraMembers, plannedDate: addDays(today(), days) })
  return { leader, checklist }
}

describe('keamanan endpoint cron', () => {
  it('menolak tanpa rahasia atau dengan rahasia salah (401)', async () => {
    await request(app).get(`${api}/cron/reminders`).expect(401)
    const res = await runCron('rahasia-yang-salah-sekali-1234567').expect(401)
    expect(res.body.code).toBe('UNAUTHORIZED')
  })

  it('menolak semua panggilan bila CRON_SECRET belum diisi', async () => {
    env.cronSecret = ''
    await request(app).get(`${api}/cron/reminders`).set('Authorization', 'Bearer ').expect(401)
  })

  it('tidak mengirim apa pun bila email belum dikonfigurasi', async () => {
    env.email.brevoApiKey = ''
    await tripInDays(1)
    const res = await runCron().expect(200)
    expect(res.body.skipped).toBe(true)
    expect(sent).toHaveLength(0)
    // penanda tidak terisi, jadi email tetap dikirim setelah dikonfigurasi
    const [checklist] = await Checklist.find().lean()
    expect(checklist.members[0].emailedAt).toBeNull()
  })
})

describe('email pengingat rencana pendakian', () => {
  it('mengirim satu email ke setiap anggota untuk pendakian besok, lalu tidak mengulang', async () => {
    const { user: rani } = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com' })
    const { checklist } = await tripInDays(1, [rani])

    const res = await runCron().expect(200)
    expect(res.body.plan).toEqual({ sent: 2, failed: 0 })
    expect(sent.map((m) => m.to).sort()).toEqual(['rani@email.com', 'sayz@email.com'])
    expect(sent[0].subject).toBe('Pendakian Gunung Batur besok, cek barang bawaanmu')
    expect(sent[0].html).toContain(`/checklist/${checklist._id}`)
    expect(sent[0].html).toContain('calendar.google.com')

    await runCron().expect(200)
    expect(sent).toHaveLength(2)
  })

  it('hanya untuk pendakian 0 sampai 3 hari lagi', async () => {
    await tripInDays(4)
    await runCron().expect(200)
    expect(sent).toHaveLength(0)

    await clearDb()
    await tripInDays(3)
    await runCron().expect(200)
    expect(sent[0].subject).toContain('3 hari lagi')
  })

  it('tidak mengirim ke pengguna yang mematikan email atau akunnya dinonaktifkan', async () => {
    const { user: rani } = await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com', emailReminders: false })
    const { user: budi } = await createUser({
      name: 'Budi',
      username: 'budi',
      email: 'budi@email.com',
      disabled: { reason: 'spam' },
    })
    await tripInDays(2, [rani, budi])
    await runCron().expect(200)
    expect(sent.map((m) => m.to)).toEqual(['sayz@email.com'])
  })

  it('nama dari pengguna tidak menjadi HTML di email', async () => {
    await User.deleteMany({})
    const { user: leader } = await createUser({ name: '<script>alert(1)</script>' })
    const mountain = await createMountain()
    await createChecklist(mountain, leader, { plannedDate: addDays(today(), 1), route: '<b>Jalur</b>' })
    await runCron().expect(200)
    expect(sent[0].html).not.toContain('<script>')
    expect(sent[0].html).toContain('&lt;script&gt;')
    expect(sent[0].html).toContain('&lt;b&gt;Jalur&lt;/b&gt;')
  })

  it('bila pengiriman gagal, dicoba lagi pada pemanggilan berikutnya', async () => {
    await tripInDays(1)
    failNext = true
    const res = await runCron().expect(200)
    expect(res.body.plan).toEqual({ sent: 0, failed: 1 })

    failNext = false
    await runCron().expect(200)
    expect(sent).toHaveLength(1)
  })
})

describe('email Pro segera berakhir', () => {
  it('dikirim sekali saat Pro tinggal 3 hari, dan berlaku lagi setelah diperpanjang', async () => {
    await createUser({ proUntil: new Date(Date.now() + 2 * DAY) })
    await createUser({ name: 'Rani', username: 'rani', email: 'rani@email.com', proUntil: new Date(Date.now() + 20 * DAY) })

    const res = await runCron().expect(200)
    expect(res.body.pro).toEqual({ sent: 1, failed: 0 })
    expect(sent[0].to).toBe('sayz@email.com')
    expect(sent[0].subject).toBe('Pro SummitsGo kamu berakhir 2 hari lagi')

    await runCron().expect(200)
    expect(sent).toHaveLength(1)

    // perpanjangan (extendPro) mengosongkan proEmailAt, jadi masa Pro berikutnya diingatkan lagi
    const { extendPro } = await import('../src/utils/plan.js')
    const sayz = await User.findOne({ username: 'sayz' })
    await extendPro(sayz._id, 30)
    expect((await User.findById(sayz._id).lean()).proEmailAt).toBeNull()
  })
})

describe('pengaturan email pengingat', () => {
  it('aktif secara bawaan dan bisa dimatikan lewat PATCH /users/me', async () => {
    const { token } = await createUser()
    const login = await request(app).post(`${api}/auth/login`).send({ identifier: 'sayz', password: 'rahasia123' }).expect(200)
    expect(login.body.user.emailReminders).toBe(true)

    const res = await request(app)
      .patch(`${api}/users/me`)
      .set('Authorization', `Bearer ${token}`)
      .send({ emailReminders: false })
      .expect(200)
    expect(res.body.emailReminders).toBe(false)

    await request(app)
      .patch(`${api}/users/me`)
      .set('Authorization', `Bearer ${token}`)
      .send({ emailReminders: 'tidak' })
      .expect(400)
  })
})

import request from 'supertest'
import app from '../src/app.js'
import Checklist from '../src/models/Checklist.js'
import ChecklistTemplate from '../src/models/ChecklistTemplate.js'
import { createAdmin, createChecklist, createMountain, createRoute, createUser } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// H5. Template Checklist bawaan

const api = '/api/v1'
const base = `${api}/admin/checklist-templates`
const body = {
  name: 'Pendakian Singkat',
  items: [
    { name: 'Air minum 2L', category: 'Logistik' },
    { name: 'Jaket', category: 'Pakaian' },
    { name: 'Senter', category: 'Logistik' },
  ],
}

async function setup() {
  const batur = await createMountain()
  await createRoute(batur)
  const sayz = await createUser()
  const admin = await createAdmin()
  const system = await ChecklistTemplate.create({ user_id: null, name: '2 Hari 1 Malam', items: [{ name: 'Tenda', category: 'Tidur' }] })
  const mine = await ChecklistTemplate.create({ user_id: sayz.user._id, name: 'Template Sayz', items: [{ name: 'Kopi', category: 'Logistik' }] })
  const as = (who) => ({ Authorization: `Bearer ${who.token}` })
  return { batur, sayz, admin, system, mine, as }
}

describe('GET /admin/checklist-templates', () => {
  test('hanya template bawaan, dengan jumlah pemakaian dan kategori', async () => {
    const { batur, sayz, admin, system, as } = await setup()
    await createChecklist(batur, sayz.user, { template_id: system._id })
    await createChecklist(batur, sayz.user, { template_id: system._id })
    await createChecklist(batur, sayz.user)
    const res = await request(app).get(base).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.total).toBe(1)
    expect(res.body.items[0]).toMatchObject({
      id: String(system._id),
      name: '2 Hari 1 Malam',
      isVisible: true,
      itemCount: 1,
      categories: ['Tidur'],
      items: [{ name: 'Tenda', category: 'Tidur' }],
      usage: 2,
    })
  })

  test('pengguna biasa 403, tanpa token 401', async () => {
    const { sayz, as } = await setup()
    expect((await request(app).get(base)).status).toBe(401)
    expect((await request(app).get(base).set(as(sayz))).status).toBe(403)
  })
})

describe('POST /admin/checklist-templates', () => {
  test('201, langsung tampil, kategori urut kemunculan', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send(body)
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ name: 'Pendakian Singkat', isVisible: true, itemCount: 3, categories: ['Logistik', 'Pakaian'], usage: 0 })
    expect(await ChecklistTemplate.countDocuments({ user_id: null })).toBe(2)
  })

  test('nama sama dengan template bawaan (beda huruf besar) 409 TEMPLATE_NAME_TAKEN', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send({ ...body, name: '2 hari 1 MALAM' })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe('TEMPLATE_NAME_TAKEN')
  })

  test('nama sama dengan template pribadi pengguna tetap boleh', async () => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send({ ...body, name: 'Template Sayz' })
    expect(res.status).toBe(201)
  })

  test.each([
    ['tanpa barang', { ...body, items: [] }, 'Template minimal berisi 1 barang'],
    ['nama kosong', { ...body, name: '  ' }, 'Nama template wajib diisi'],
    ['kategori kosong', { ...body, items: [{ name: 'Air', category: '' }] }, 'Kategori wajib diisi'],
    ['field asing', { ...body, isVisible: false }, null],
  ])('%s → 400', async (_label, payload, message) => {
    const { admin, as } = await setup()
    const res = await request(app).post(base).set(as(admin)).send(payload)
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
    if (message) expect(JSON.stringify(res.body)).toContain(message)
  })
})

describe('PUT /admin/checklist-templates/:id', () => {
  test('ganti nama dan barang; checklist lama tidak berubah', async () => {
    const { batur, sayz, admin, system, as } = await setup()
    const old = await createChecklist(batur, sayz.user, { template_id: system._id, items: [{ name: 'Tenda', category: 'Tidur', addedBy: sayz.user._id }] })
    const res = await request(app).put(`${base}/${system._id}`).set(as(admin)).send(body)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ name: 'Pendakian Singkat', itemCount: 3, usage: 1 })
    const after = await Checklist.findById(old._id).lean()
    expect(after.items.map((i) => i.name)).toEqual(['Tenda'])
  })

  test('menyimpan nama sendiri boleh; nama template bawaan lain 409', async () => {
    const { admin, system, as } = await setup()
    await ChecklistTemplate.create({ user_id: null, name: 'Pendakian Singkat', items: [{ name: 'Air', category: 'Logistik' }] })
    expect((await request(app).put(`${base}/${system._id}`).set(as(admin)).send({ ...body, name: '2 Hari 1 Malam' })).status).toBe(200)
    const taken = await request(app).put(`${base}/${system._id}`).set(as(admin)).send(body)
    expect(taken.status).toBe(409)
    expect(taken.body.code).toBe('TEMPLATE_NAME_TAKEN')
  })

  test('template pribadi, id tidak ada, atau id rusak → 404', async () => {
    const { admin, mine, as } = await setup()
    for (const id of [mine._id, '6500a1b2c3d4e5f678904501', 'bukan-id']) {
      const res = await request(app).put(`${base}/${id}`).set(as(admin)).send(body)
      expect(res.status).toBe(404)
      expect(res.body.message).toBe('Template tidak ditemukan')
    }
  })
})

describe('PATCH /admin/checklist-templates/:id/visibility', () => {
  test('sembunyikan: hilang dari GET /checklist-templates dan tidak bisa dipakai membuat checklist', async () => {
    const { sayz, admin, system, as } = await setup()
    const res = await request(app).patch(`${base}/${system._id}/visibility`).set(as(admin)).send({ isVisible: false })
    expect(res.status).toBe(200)
    expect(res.body.isVisible).toBe(false)

    const list = await request(app).get(`${api}/checklist-templates`).set(as(sayz))
    expect(list.body.system).toEqual([])
    expect(list.body.mine).toHaveLength(1)

    const create = await request(app).post(`${api}/checklists`).set(as(sayz)).send({ mountainId: 'batur', route: 'Pura Jati', templateId: String(system._id) })
    expect(create.status).toBe(404)

    await request(app).patch(`${base}/${system._id}/visibility`).set(as(admin)).send({ isVisible: true })
    expect((await request(app).get(`${api}/checklist-templates`).set(as(sayz))).body.system).toHaveLength(1)
  })

  test('isVisible bukan boolean 400, id tidak ada 404', async () => {
    const { admin, system, as } = await setup()
    expect((await request(app).patch(`${base}/${system._id}/visibility`).set(as(admin)).send({ isVisible: 'ya' })).status).toBe(400)
    expect((await request(app).patch(`${base}/6500a1b2c3d4e5f678904501/visibility`).set(as(admin)).send({ isVisible: true })).status).toBe(404)
  })
})

describe('POST /admin/checklist-templates/:id/duplicate', () => {
  test('salinan tersembunyi, nama "(salinan)", lalu "(salinan 2)"', async () => {
    const { admin, system, as } = await setup()
    const first = await request(app).post(`${base}/${system._id}/duplicate`).set(as(admin))
    expect(first.status).toBe(201)
    expect(first.body).toMatchObject({ name: '2 Hari 1 Malam (salinan)', isVisible: false, items: [{ name: 'Tenda', category: 'Tidur' }], usage: 0 })
    const second = await request(app).post(`${base}/${system._id}/duplicate`).set(as(admin))
    expect(second.body.name).toBe('2 Hari 1 Malam (salinan 2)')
  })

  test('nama panjang dipotong supaya tetap 40 karakter', async () => {
    const { admin, as } = await setup()
    const long = await ChecklistTemplate.create({ user_id: null, name: 'A'.repeat(40), items: [{ name: 'Air', category: 'Logistik' }] })
    const res = await request(app).post(`${base}/${long._id}/duplicate`).set(as(admin))
    expect(res.status).toBe(201)
    expect(res.body.name).toBe(`${'A'.repeat(30)} (salinan)`)
  })

  test('template pribadi → 404', async () => {
    const { admin, mine, as } = await setup()
    expect((await request(app).post(`${base}/${mine._id}/duplicate`).set(as(admin))).status).toBe(404)
  })
})

describe('DELETE /admin/checklist-templates/:id', () => {
  test('hapus; checklist lama tetap ada beserta barangnya', async () => {
    const { batur, sayz, admin, system, as } = await setup()
    const old = await createChecklist(batur, sayz.user, { template_id: system._id })
    const res = await request(app).delete(`${base}/${system._id}`).set(as(admin))
    expect(res.status).toBe(200)
    expect(res.body.message).toBe('Template dihapus')
    expect(await ChecklistTemplate.exists({ _id: system._id })).toBeNull()
    const after = await Checklist.findById(old._id).lean()
    expect(after.items).toHaveLength(3)
    expect((await request(app).delete(`${base}/${system._id}`).set(as(admin))).status).toBe(404)
  })
})

describe('POST /checklists menyimpan template_id', () => {
  test('dari template → template_id terisi; tanpa template → null', async () => {
    const { sayz, system, as } = await setup()
    const withT = await request(app).post(`${api}/checklists`).set(as(sayz)).send({ mountainId: 'batur', route: 'Pura Jati', templateId: String(system._id) })
    expect(withT.status).toBe(201)
    const without = await request(app).post(`${api}/checklists`).set(as(sayz)).send({ mountainId: 'batur', route: 'Pura Jati' })
    const docs = await Checklist.find().sort({ createdAt: 1 }).lean()
    expect(String(docs[0].template_id)).toBe(String(system._id))
    expect(docs[1].template_id).toBeNull()
    expect(without.status).toBe(201)
  })
})

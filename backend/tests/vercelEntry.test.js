import request from 'supertest'
import handler from '../api/index.js'
import { createMountain } from './helpers/factory.js'
import { clearDb, startDb, stopDb } from './helpers/testDb.js'

beforeAll(startDb)
afterEach(clearDb)
afterAll(stopDb)

// Pintu masuk Vercel (api/index.js) meneruskan semua rute ke aplikasi Express yang sama
describe('api/index.js (Vercel)', () => {
  test('melayani rute API dan 404 seperti server biasa', async () => {
    await createMountain()
    const res = await request(handler).get('/api/v1/mountains/batur')
    expect(res.status).toBe(200)
    expect(res.body.name).toBe('Gunung Batur')

    const missing = await request(handler).get('/api/v1/photos/000000000000000000000000.webp')
    expect(missing.status).toBe(404)
  })
})

test('GET /health melaporkan database tersambung lewat ping', async () => {
  const res = await request(handler).get('/api/v1/health')
  expect(res.body).toMatchObject({ status: 'ok', database: 'connected' })
})

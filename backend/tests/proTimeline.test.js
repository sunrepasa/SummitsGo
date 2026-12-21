import { replayProUntil, sameProUntil } from '../src/utils/proTimeline.js'

// Hitung ulang proUntil dari riwayat pembayaran (dipakai skrip clean:sandbox-payments)

const DAY = 24 * 60 * 60 * 1000
const t0 = new Date('2026-12-01T00:00:00Z').getTime()
const paid = (plan, at) => ({ status: 'paid', plan, paidAt: new Date(at) })

describe('replayProUntil', () => {
  test('tanpa pembayaran lunas → null; status lain diabaikan', () => {
    expect(replayProUntil([])).toBeNull()
    expect(replayProUntil([{ status: 'pending', plan: 'pro_30' }, { status: 'expired', plan: 'pro_30' }])).toBeNull()
  })

  test('pembayaran saat Pro masih aktif menyambung dari proUntil', () => {
    const until = replayProUntil([paid('pro_30', t0), paid('pro_30', t0 + 10 * DAY)])
    expect(until.getTime()).toBe(t0 + 60 * DAY)
  })

  test('pembayaran setelah Pro habis dihitung dari saat bayar, urutan masukan tidak berpengaruh', () => {
    const until = replayProUntil([paid('pro_30', t0 + 40 * DAY), paid('pro_30', t0)])
    expect(until.getTime()).toBe(t0 + 70 * DAY)
  })

  test('pencabutan Admin mengosongkan Pro, pembayaran sesudahnya mulai dari nol', () => {
    const revoked = { status: 'revoked', plan: null, periodStart: new Date(t0 + 5 * DAY) }
    expect(replayProUntil([paid('pro_365', t0), revoked])).toBeNull()
    expect(replayProUntil([paid('pro_365', t0), revoked, paid('pro_30', t0 + 6 * DAY)]).getTime()).toBe(t0 + 36 * DAY)
  })
})

test('sameProUntil menoleransi selisih kurang dari satu menit', () => {
  expect(sameProUntil(null, null)).toBe(true)
  expect(sameProUntil(new Date(t0), null)).toBe(false)
  expect(sameProUntil(new Date(t0), new Date(t0 + 500))).toBe(true)
  expect(sameProUntil(new Date(t0), new Date(t0 + 2 * 60 * 1000))).toBe(false)
})

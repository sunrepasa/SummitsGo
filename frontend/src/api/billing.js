import client from './client'

// { isPro, proUntil, usage } milik pengguna yang sedang masuk
export async function getMyPlan() {
  const { data } = await client.get('/billing/me')
  return data
}

// { plans, limits, perks } — tabel paket jarang berubah, jadi cukup diambil sekali per sesi.
// Bila gagal, cache dibuang supaya percobaan berikutnya meminta ulang.
let plansPromise = null
export function getPlans() {
  plansPromise ??= client.get('/billing/plans').then(({ data }) => data).catch((err) => {
    plansPromise = null
    throw err
  })
  return plansPromise
}

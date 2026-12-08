import client from './client'

// { isPro, proUntil, usage } milik pengguna yang sedang masuk
export async function getMyPlan() {
  const { data } = await client.get('/billing/me')
  return data
}

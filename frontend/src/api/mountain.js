import client from './client'

export async function getMountains({
  sort = 'popular',
  limit,
  q,
  location,
  difficulty = [],
  status = [],
  minElevation,
  maxElevation,
} = {}) {
  const { data } = await client.get('/mountains', {
    params: { sort, limit, q, location, difficulty, status, minElevation, maxElevation },
    paramsSerializer: { indexes: null },
  })
  return data
}

export async function getProvinces() {
  const { data } = await client.get('/mountains/provinces')
  return data
}

export async function getRecommendedMountains() {
  const { data } = await client.get('/mountains/recommended')
  return data
}

export async function getHeroSlides() {
  const { data } = await client.get('/promotions')
  return data
}

// Klik slide beranda dicatat untuk laporan sponsor. Tanpa login dan tanpa ditunggu:
// kegagalan (misalnya slide baru saja ditarik Admin) tidak boleh mengganggu pengguna.
export function trackPromotionClick(id) {
  client.post(`/promotions/${id}/click`).catch(() => {})
}

export async function getMountainRoutes(mountainId) {
  const { data } = await client.get(`/mountains/${mountainId}/routes`)
  return data
}

// gunung yang detailnya belum lengkap tetap valid: bagian yang kosong disembunyikan halaman
export async function getMountainById(id) {
  const { data } = await client.get(`/mountains/${id}`)
  return data
}

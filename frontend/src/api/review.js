import client from './client'

export async function getMountainReviews(mountainId) {
  const { data } = await client.get(`/mountains/${mountainId}/reviews`)
  return data
}

// logbookId opsional: ulasan yang ditulis dari entri logbook terverifikasi mendapat badge Terverifikasi
// (dihitung backend dari logbookId). Respons { ...ulasan, status }: "pending" = menunggu dicek Admin.
export async function createReview(mountainId, { rating, text, tags = [], route = null, logbookId = null }) {
  const { data } = await client.post(`/mountains/${mountainId}/reviews`, { rating, text, tags, route, logbookId })
  return data
}

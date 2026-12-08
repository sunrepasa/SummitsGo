import client from './client'

// Semua endpoint /admin/* butuh token akun admin; tanpa itu backend menjawab 401/403.

// GET /admin/stats?days=7|30|90 — angka dashboard: perlu tindakan, ringkasan, status gunung, grafik
export async function getAdminStats(days) {
  const { data } = await client.get('/admin/stats', { params: { days } })
  return data
}

// GET /admin/reports/mountains?days= — { days, from, to, items } satu baris per gunung aktif
export async function getMountainReport(days) {
  const { data } = await client.get('/admin/reports/mountains', { params: { days } })
  return data
}

// Laporan yang sama dalam CSV (titik koma + BOM, langsung rapi di Excel). Nama file diambil dari server.
export async function downloadMountainReportCsv(days) {
  const res = await client.get('/admin/reports/mountains', { params: { days, format: 'csv' }, responseType: 'blob' })
  const match = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')
  const filename = match?.[1] ?? `laporan-gunung-${days}hari.csv`
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return filename
}

// jumlah review yang menunggu moderasi, untuk lencana di navigasi admin
export async function getPendingReviewCount() {
  const { data } = await client.get('/admin/reviews', { params: { status: 'pending', limit: 1 } })
  return data.total
}

// ---------------- Moderasi Review ----------------

// GET /admin/reviews — status 'pending' (antrean, tertua di atas) atau 'decided' (riwayat, terbaru di atas).
// params: { status, decision, q, mountainId, days, page, limit } → { items, total }
export async function getAdminReviews(params) {
  const { data } = await client.get('/admin/reviews', { params })
  return data
}

// PATCH /admin/reviews/:id — { status: approved|rejected|pending, reason, note }; pending = urungkan
export async function moderateReview(id, body) {
  const { data } = await client.patch(`/admin/reviews/${id}`, body)
  return data
}

// nama gunung aktif untuk chip filter (id = slug); 100 = batas maksimal satu halaman di backend
export async function getAdminMountainOptions() {
  const { data } = await client.get('/admin/mountains', { params: { limit: 100 } })
  return data.items.map((m) => ({ id: m.id, name: m.name }))
}

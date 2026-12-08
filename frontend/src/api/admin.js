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

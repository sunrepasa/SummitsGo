import client from './client'
import { compressImage } from '../utils/compressImage'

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

// ---------------- Kelola User ----------------

// GET /admin/users — params: { q, filter: all|active|warned|disabled, sort: new|warnings|name, page, limit }
export async function getAdminUsers(params) {
  const { data } = await client.get('/admin/users', { params })
  return data
}

// GET /admin/users/:id — detail, statistik, 3 ulasan terbaru, riwayat peringatan
export async function getAdminUser(id) {
  const { data } = await client.get(`/admin/users/${id}`)
  return data
}

// body: { reason, note } — alasan: spam|offensive|inappropriate|misleading|other
export async function warnUser(id, body) {
  const { data } = await client.post(`/admin/users/${id}/warnings`, body)
  return data
}

// body: { reason, note, hideReviews }
export async function disableUser(id, body) {
  const { data } = await client.post(`/admin/users/${id}/disable`, body)
  return data
}

export async function enableUser(id) {
  const { data } = await client.post(`/admin/users/${id}/enable`)
  return data
}

// ---------------- Entri & Profil Publik ----------------

// kind: 'entries' | 'profiles'; params: { q, filter: all|flag|hidden, page, limit }
export async function getPublicContent(kind, params) {
  const { data } = await client.get(`/admin/public/${kind}`, { params })
  return data
}

export async function getPublicContentDetail(kind, id) {
  const { data } = await client.get(`/admin/public/${kind}/${id}`)
  return data
}

// body: { reason, note } untuk hide; show tanpa body
export async function hidePublicContent(kind, id, body) {
  const { data } = await client.post(`/admin/public/${kind}/${id}/hide`, body)
  return data
}

export async function showPublicContent(kind, id) {
  const { data } = await client.post(`/admin/public/${kind}/${id}/show`)
  return data
}

// ---------------- Template Checklist bawaan ----------------

// GET /admin/checklist-templates — semua template sistem (tampil + tersembunyi) dan jumlah pemakaian
export async function getAdminTemplates() {
  const { data } = await client.get('/admin/checklist-templates')
  return data
}

// body: { name, items: [{ name, category }] } — template baru langsung tampil
export async function createAdminTemplate(body) {
  const { data } = await client.post('/admin/checklist-templates', body)
  return data
}

export async function updateAdminTemplate(id, body) {
  const { data } = await client.put(`/admin/checklist-templates/${id}`, body)
  return data
}

export async function setTemplateVisibility(id, isVisible) {
  const { data } = await client.patch(`/admin/checklist-templates/${id}/visibility`, { isVisible })
  return data
}

// salinan diberi nama "(salinan)" oleh backend dan disembunyikan dulu
export async function duplicateAdminTemplate(id) {
  const { data } = await client.post(`/admin/checklist-templates/${id}/duplicate`)
  return data
}

export async function deleteAdminTemplate(id) {
  await client.delete(`/admin/checklist-templates/${id}`)
}

// ---------------- Pengumuman ----------------

export async function getAnnouncements(params) {
  const { data } = await client.get('/admin/announcements', { params })
  return data
}

export async function getAnnouncement(id) {
  const { data } = await client.get(`/admin/announcements/${id}`)
  return data
}

// target: 'all' | 'mountain' (+ mountainId slug) → jumlah penerima
export async function countAnnouncementRecipients(target, mountainId) {
  const { data } = await client.get('/admin/announcements/recipients-count', { params: { target, mountainId } })
  return data.count
}

// body: { message, to, target, mountainId } — dikirim seketika
export async function sendAnnouncement(body) {
  const { data } = await client.post('/admin/announcements', body)
  return data
}

// hapus notifikasinya dari lonceng semua penerima; riwayat tetap tercatat
export async function withdrawAnnouncement(id) {
  const { data } = await client.post(`/admin/announcements/${id}/withdraw`)
  return data
}

// ---------------- Promosi Beranda ----------------

// GET /admin/promotions — semua slide sesuai urutan tayang: { items, total, counts }
export async function getAdminPromotions() {
  const { data } = await client.get('/admin/promotions')
  return data
}

// body = FormData (multipart): field teks slide + gambar pada field image / imageDesktop / imageMobile
export async function createPromotion(body) {
  const { data } = await client.post('/admin/promotions', body)
  return data
}

export async function updatePromotion(id, body) {
  const { data } = await client.put(`/admin/promotions/${id}`, body)
  return data
}

// tayangkan (true) atau jadikan draf (false); 409 PROMOTION_SLOTS_FULL bila slot aktif penuh
export async function setPromotionPublished(id, published) {
  const { data } = await client.patch(`/admin/promotions/${id}/publish`, { published })
  return data
}

// ids = semua id slide sesuai urutan baru → daftar terbaru
export async function reorderPromotions(ids) {
  const { data } = await client.put('/admin/promotions/order', { ids })
  return data
}

export async function deletePromotion(id) {
  await client.delete(`/admin/promotions/${id}`)
}

// ---------------- Kelola Gunung ----------------

// GET /admin/mountains?q&status&archived=true|false&page&limit — { items, total }; gunung lengkap
// dengan jalur, pemakaian pengguna (usage), dan daftar data yang belum diisi (missing)
export async function getAdminMountains(params) {
  const { data } = await client.get('/admin/mountains', { params })
  return data
}

// Tidak ada GET satu gunung untuk admin: ambil semua halaman (aktif atau arsip) sekaligus.
// Jumlah gunung kecil, jadi daftar, detail, dan form memakai data yang sama.
export async function getAllAdminMountains(archived) {
  const limit = 100
  const first = await getAdminMountains({ archived, page: 1, limit })
  const items = [...first.items]
  for (let page = 2; items.length < first.total; page += 1) {
    const next = await getAdminMountains({ archived, page, limit })
    if (!next.items.length) break
    items.push(...next.items)
  }
  return items
}

// body sama dengan bentuk gunung (tanpa id/routes/usage/missing). PUT mengganti semua isian.
export async function createMountain(body) {
  const { data } = await client.post('/mountains', body)
  return data
}

export async function updateMountain(id, body) {
  const { data } = await client.put(`/mountains/${id}`, body)
  return data
}

// status: 'open' | 'quota_full' | 'closed'
export async function setMountainStatus(id, status) {
  const { data } = await client.patch(`/mountains/${id}/status`, { status })
  return data
}

export async function archiveMountain(id) {
  const { data } = await client.post(`/mountains/${id}/archive`)
  return data
}

export async function restoreMountain(id) {
  const { data } = await client.post(`/mountains/${id}/restore`)
  return data
}

// 409 MOUNTAIN_IN_USE (+ usage) bila sudah dipakai logbook/checklist/ulasan
export async function deleteMountain(id) {
  await client.delete(`/mountains/${id}`)
}

// body jalur: { name, difficulty, duration, description, basecamp, summit, posts, path? }
// path tidak dikirim = garis peta lama dipertahankan; [] = hapus peta
export async function createRoute(mountainId, body) {
  const { data } = await client.post(`/mountains/${mountainId}/routes`, body)
  return data
}

export async function updateRoute(routeId, body) {
  const { data } = await client.put(`/routes/${routeId}`, body)
  return data
}

export async function deleteRoute(routeId) {
  await client.delete(`/routes/${routeId}`)
}

// baca berkas GPX tanpa menyimpan: { fileName, tracks: [{ name, pointCount, distanceKm, avgSpacingM, points }], waypoints }
export async function previewGpx(file) {
  const body = new FormData()
  body.append('file', file)
  const { data } = await client.post('/admin/routes/gpx-preview', body)
  return data
}

// ---------------- Pembayaran & Pro ----------------

// GET /admin/payments?status&q&days=7|30|90&page&limit → { items, total, revenue: { days, from, to, amount, count } }
export async function getAdminPayments(params) {
  const { data } = await client.get('/admin/payments', { params })
  return data
}

// beri Pro: { plan: 'pro_30'|'pro_365', reason }; cabut: { revoke: true, reason } → { isPro, proUntil, payment }
export async function setUserPro(userId, body) {
  const { data } = await client.post(`/admin/users/${userId}/pro`, body)
  return data
}

// POST /admin/payments/:id/sync — cocokkan pembayaran pending ke Midtrans (untuk pembayaran yang nyangkut)
// → item pembayaran admin + { previousStatus, changed }
export async function syncAdminPayment(id) {
  const { data } = await client.post(`/admin/payments/${id}/sync`)
  return data
}

// ---- lokasi cuaca BMKG (Kelola Gunung) ----

// parent kosong → provinsi; '52' → kab/kota; '52.03' → kecamatan; '52.03.10' → desa. → [{ code, name }]
export async function getRegions(parent = '') {
  const { data } = await client.get('/admin/regions', { params: parent ? { parent } : {} })
  return data
}

// memastikan BMKG punya prakiraan untuk desa ini → bentuk sama dengan GET /mountains/:id/weather
export async function previewWeather(adm4) {
  const { data } = await client.get('/admin/weather/preview', { params: { adm4 } })
  return data
}

// POST /admin/mountains/cover — foto sampul gunung (field "photo") → { url }. Dipakai sebagai isian cover di form.
export async function uploadMountainCover(file) {
  const body = new FormData()
  body.append('photo', await compressImage(file))
  const { data } = await client.post('/admin/mountains/cover', body)
  return data
}

// DELETE /admin/users/:id/warnings?at= — tarik peringatan yang keliru; at = createdAt peringatan itu
export async function revokeWarning(id, at) {
  const { data } = await client.delete(`/admin/users/${id}/warnings`, { params: { at } })
  return data
}

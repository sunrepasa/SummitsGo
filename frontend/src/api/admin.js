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

import client from './client'
import { compressImage } from '../utils/compressImage'

// batas tertinggi foto per entri (paket Pro); batas paket Free dibaca dari GET /billing/plans
export const MAX_PHOTOS = 10

export async function getMyLogbooks() {
  const { data } = await client.get('/logbooks/me')
  return data
}

export async function getLogbookDrafts() {
  const { data } = await client.get('/logbooks/drafts')
  return data
}

export async function confirmLogbookDraft(id) {
  await client.post(`/logbooks/drafts/${id}/confirm`)
}

export async function dismissLogbookDraft(id) {
  await client.delete(`/logbooks/drafts/${id}`)
}

// multipart/form-data: foto opsional dikirim pada field "photo"
export async function createLogbook({ mountainId, route, startDate, days, note, photo }) {
  const body = new FormData()
  body.append('mountainId', mountainId)
  body.append('route', route)
  body.append('startDate', startDate)
  if (days) body.append('days', days)
  if (note) body.append('note', note)
  if (photo) body.append('photo', await compressImage(photo))
  await client.post('/logbooks', body)
}

// detail + climbs { verified, manual } (rekap "Didaki N×")
export async function getLogbookById(id) {
  const { data } = await client.get(`/logbooks/${id}`)
  return data
}

export async function updateLogbookNote(id, note) {
  await client.put(`/logbooks/${id}`, { note })
}

export async function deleteLogbook(id) {
  await client.delete(`/logbooks/${id}`)
}

export async function addLogbookPhoto(id, file) {
  const body = new FormData()
  body.append('photo', await compressImage(file))
  await client.post(`/logbooks/${id}/photos`, body)
}

export async function setLogbookLike(id, liked) {
  if (liked) await client.post(`/logbooks/${id}/like`)
  else await client.delete(`/logbooks/${id}/like`)
}

// slug dibuat backend sekali saat pertama dipublikkan, lalu dipertahankan
export async function setLogbookPublic(id, isPublic) {
  const { data } = await client.patch(`/logbooks/${id}/visibility`, { isPublic })
  return data
}

// Pendakian yang terekam di halaman peta dan sudah sampai puncak → draf logbook (menunggu konfirmasi pemilik).
// Aman dikirim ulang: pendakian yang sama mengembalikan draf yang sudah ada. → { id, status: 'draft' | 'confirmed' }
export async function createTripDraft({ mountainId, route, startDate, endDate }) {
  const { data } = await client.post('/logbooks/drafts', { mountainId, route, startDate, endDate })
  return data
}

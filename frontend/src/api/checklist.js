import client from './client'
import { buildRecommendations } from '../utils/checklistRecommendations'
import { getAffiliateLinks, withAffiliateLinks } from './affiliate'
import { getMountainById } from './mountain'

// ---------- Daftar & detail ----------

export async function getMyChecklists() {
  const { data } = await client.get('/checklists')
  return data
}

export async function getChecklistById(id) {
  const { data } = await client.get(`/checklists/${id}`)
  // Backend mengirim recommendations kosong; saran barang dihitung di sini dari data gunung yang asli
  // (aturan sederhana di utils/checklistRecommendations.js). Kalau data gunung gagal dimuat, checklist tetap tampil.
  const [details, links] = await Promise.all([
    getMountainById(data.mountain.id).catch(() => null),
    getAffiliateLinks().catch(() => null),
  ])
  const recommendations = details
    ? buildRecommendations({ mountain: details, details, route: data.route, items: data.items })
    : []
  return { ...data, recommendations: withAffiliateLinks(recommendations, links) }
}

export async function getChecklistTemplates() {
  const { data } = await client.get('/checklist-templates')
  return data
}

export async function createChecklist({ mountainId, route, plannedDate, templateId }) {
  await client.post('/checklists', {
    mountainId,
    route,
    plannedDate: plannedDate || undefined,
    templateId: templateId || undefined,
  })
}

export async function deleteChecklist(id) {
  await client.delete(`/checklists/${id}`)
}

export async function saveAsTemplate(id, name) {
  await client.post(`/checklists/${id}/template`, { name })
}

// ---------- Barang ----------

export async function claimItem(checklistId, itemId) {
  await client.post(`/checklists/${checklistId}/items/${itemId}/claim`)
}

export async function unclaimItem(checklistId, itemId) {
  await client.delete(`/checklists/${checklistId}/items/${itemId}/claim`)
}

export async function setItemDone(checklistId, itemId, done) {
  await client.patch(`/checklists/${checklistId}/items/${itemId}`, { done })
}

export async function addItem(checklistId, { name, category }) {
  await client.post(`/checklists/${checklistId}/items`, { name, category })
}

export async function removeItem(checklistId, itemId) {
  await client.delete(`/checklists/${checklistId}/items/${itemId}`)
}

// ---------- Anggota & undangan ----------

export async function removeMember(checklistId, memberId) {
  await client.delete(`/checklists/${checklistId}/members/${memberId}`)
}

export async function createInviteLink(checklistId) {
  const { data } = await client.post(`/checklists/${checklistId}/invite-link`)
  return data.url
}

// state: 'member' | 'invited' | null. Minimal 2 karakter, maksimal 5 hasil.
export async function searchUsers(query, checklistId) {
  const q = query.trim().toLowerCase().replace(/^@/, '')
  const { data } = await client.get('/users/search', { params: { q, checklistId, limit: 5 } })
  return data
}

export async function inviteByUsername(checklistId, username) {
  await client.post(`/checklists/${checklistId}/invitations`, { username })
}

export async function cancelInvitation(checklistId, invitationId) {
  await client.delete(`/checklists/${checklistId}/invitations/${invitationId}`)
}

export async function getMyInvitations() {
  const { data } = await client.get('/invitations/me')
  return data
}

// mengembalikan id checklist yang baru diikuti
export async function acceptInvitation(invitationId) {
  const { data } = await client.post(`/invitations/${invitationId}/accept`)
  return data.checklistId
}

export async function declineInvitation(invitationId) {
  await client.post(`/invitations/${invitationId}/decline`)
}

// ---- Undangan lewat tautan /join/:code ----

// Info undangan untuk halaman /join/:code. Terbuka untuk guest (tanpa token); `joined` hanya benar bila yang melihat sudah anggota.
export async function getInviteByCode(code) {
  const { data } = await client.get(`/invites/${code}`)
  return data
}

// Gabung lewat kode (wajib login). Mengembalikan id checklist.
export async function joinByInviteCode(code) {
  const { data } = await client.post(`/invites/${code}/join`)
  return data.checklistId
}

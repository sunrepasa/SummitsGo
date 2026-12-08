import client from './client'

// dipakai ikon lonceng di navigasi agar angka belum-dibaca ikut berubah
export const NOTIFICATIONS_CHANGED = 'summitsgo:notifications-changed'
const announce = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))

// terbaru di atas
export async function getNotifications() {
  const { data } = await client.get('/notifications')
  return data
}

export async function getUnreadCount() {
  const { data } = await client.get('/notifications/unread-count')
  return data.count
}

export async function markNotificationRead(id) {
  await client.patch(`/notifications/${id}/read`)
  announce()
}

export async function markAllNotificationsRead() {
  await client.post('/notifications/read-all')
  announce()
}

export async function deleteNotification(id) {
  await client.delete(`/notifications/${id}`)
  announce()
}

// hanya yang sudah dibaca
export async function deleteReadNotifications() {
  await client.delete('/notifications', { params: { status: 'read' } })
  announce()
}

export async function deleteAllNotifications() {
  await client.delete('/notifications')
  announce()
}

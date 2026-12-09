import client from './client'

// Endpoint di file ini bisa dibuka tanpa login (guest). Backend membaca JWT secara opsional
// hanya untuk mengisi likedByMe; selain itu respons sama untuk semua pengunjung.
//   GET   /public/users/:username  -> { user, entries }       404 NOT_FOUND (juga untuk profil privat)
//   GET   /public/entries/:slug    -> entri publik            404 NOT_FOUND (privat atau sudah dihapus)
//   PUT / DELETE /public/entries/:slug/like  (wajib login)

export async function getPublicProfile(username) {
  const { data } = await client.get(`/public/users/${encodeURIComponent(username)}`)
  return data
}

export async function getPublicEntry(slug) {
  const { data } = await client.get(`/public/entries/${encodeURIComponent(slug)}`)
  return data
}

export async function setPublicEntryLike(slug, liked) {
  if (liked) await client.put(`/public/entries/${encodeURIComponent(slug)}/like`)
  else await client.delete(`/public/entries/${encodeURIComponent(slug)}/like`)
}

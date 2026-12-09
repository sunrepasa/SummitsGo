import client from './client'

export async function isMountainSaved(mountainId) {
  const { data } = await client.get(`/users/me/saved-mountains/${mountainId}`)
  return Boolean(data?.saved)
}

export async function setMountainSaved(mountainId, saved) {
  if (saved) await client.put(`/users/me/saved-mountains/${mountainId}`)
  else await client.delete(`/users/me/saved-mountains/${mountainId}`)
}

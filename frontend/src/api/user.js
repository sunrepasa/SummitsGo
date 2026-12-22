import client from './client'

export async function checkUsername(username) {
  const { data } = await client.get('/users/username-available', { params: { username } })
  return data.available
}

export async function updateProfile({ name, username, bio, socials, display }) {
  const { data } = await client.patch('/users/me', { name, username, bio, socials, display })
  return data
}

export async function changePassword({ currentPassword, newPassword }) {
  await client.put('/users/me/password', { currentPassword, newPassword })
}

export async function setProfilePublic(isPublic) {
  const { data } = await client.patch('/users/me', { isProfilePublic: isPublic })
  return data
}

export async function deleteAccount() {
  await client.delete('/users/me')
}

export async function setEmailReminders(enabled) {
  const { data } = await client.patch('/users/me', { emailReminders: enabled })
  return data
}

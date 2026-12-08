import client from './client'

// Error sudah dirapikan interceptor client.js menjadi { message, code, status, ...detail }.

export async function loginRequest({ identifier, password }) {
  const { data } = await client.post('/auth/login', { identifier: identifier.trim(), password })
  return data
}

// role tidak pernah dikirim dari klien: backend menetapkannya sebagai "user"
export async function registerRequest({ name, username, email, password }) {
  const { data } = await client.post('/auth/register', { name, username, email, password })
  return data
}

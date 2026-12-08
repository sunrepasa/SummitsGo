import axios from 'axios'
import { API_URL, AUTH_STORAGE_KEY } from '../config'

const client = axios.create({ baseURL: API_URL, timeout: 15000 })

// AuthContext mendengarkan event ini untuk keluar otomatis dan menampilkan alasannya di halaman Masuk
export const SESSION_ENDED_EVENT = 'summitsgo:session-ended'

client.interceptors.request.use((config) => {
  try {
    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY))
    if (stored?.token) config.headers.Authorization = `Bearer ${stored.token}`
  } catch {
    // data auth rusak di localStorage: lanjut sebagai guest
  }
  return config
})

// Hanya request yang membawa token yang bisa mengakhiri sesi. 401 dari form Masuk (kata sandi salah)
// tidak membawa token, jadi tidak ikut tertangkap di sini.
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const { status, data } = error.response ?? {}
    const hadToken = Boolean(error.config?.headers?.Authorization)
    if (hadToken && status === 401) {
      window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT, { detail: { code: 'SESSION_EXPIRED' } }))
    } else if (hadToken && status === 403 && data?.code === 'ACCOUNT_DISABLED') {
      window.dispatchEvent(
        new CustomEvent(SESSION_ENDED_EVENT, { detail: { code: 'ACCOUNT_DISABLED', reason: data.reason, note: data.note } }),
      )
    }
    return Promise.reject(error)
  },
)

// Error API dalam bentuk { message, code, ...detail } dari body backend. Tanpa respons = server tak terjangkau.
export function toApiError(err, fallback = 'Permintaan gagal') {
  if (!err.response) return Object.assign(new Error('Server tidak bisa dihubungi'), { code: 'NETWORK_ERROR' })
  const { message, code, ...detail } = err.response.data ?? {}
  return Object.assign(new Error(message ?? fallback), { ...detail, code, status: err.response.status })
}

export default client

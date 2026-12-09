import { PASSWORD_MIN } from './auth'

// bcrypt di backend hanya membaca 72 byte pertama, jadi backend menolak kata sandi yang lebih panjang
export const PASSWORD_MAX_BYTES = 72
const bytesOf = (value) => new TextEncoder().encode(value).length

// syarat yang ditampilkan sebagai daftar centang di bawah kolom kata sandi
export const passwordRules = (pw) => [
  { id: 'length', label: `Minimal ${PASSWORD_MIN} karakter`, ok: pw.length >= PASSWORD_MIN },
  { id: 'case', label: 'Huruf besar dan kecil', ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
  { id: 'digit', label: 'Angka', ok: /\d/.test(pw) },
  { id: 'symbol', label: 'Simbol (mis. ! @ # ?)', ok: /[^A-Za-z0-9\s]/.test(pw) },
]

const LEVELS = [
  { label: 'Terlalu pendek', tone: 'warn' },
  { label: 'Lemah', tone: 'warn' },
  { label: 'Sedang', tone: 'amber' },
  { label: 'Kuat', tone: 'leaf' },
  { label: 'Sangat kuat', tone: 'leaf' },
]

// skor 0–4: 0 bila di bawah panjang minimal; sisanya dari ragam karakter dan panjang ekstra.
// Pola yang mudah ditebak (satu karakter berulang, urutan angka/huruf) dikurangi.
export function passwordStrength(pw) {
  if (pw.length < PASSWORD_MIN) return { score: 0, ...LEVELS[0] }
  const rules = passwordRules(pw)
  let score = rules.slice(1).filter((r) => r.ok).length // 0–3
  if (pw.length >= 12) score += 1
  if (/^(.)\1+$/.test(pw) || /^(0123456789|1234567890|abcdefgh|qwerty|password)/i.test(pw)) score = 0
  score = Math.max(1, Math.min(4, score))
  return { score, ...LEVELS[score] }
}

// pesan error kata sandi baru (dipakai Daftar dan Ganti Kata Sandi); '' = aman
export function newPasswordProblem(pw) {
  if (!pw) return 'Kata sandi wajib diisi'
  if (pw.length < PASSWORD_MIN) return `Minimal ${PASSWORD_MIN} karakter`
  if (bytesOf(pw) > PASSWORD_MAX_BYTES) return 'Kata sandi terlalu panjang (maksimal 72 karakter)'
  if (passwordStrength(pw).score < 2) return 'Kata sandi terlalu lemah. Tambahkan huruf besar, angka, atau simbol.'
  return ''
}

export const PASSWORD_MIN = 8

const AUTH_PATH = /^\/(login|register)(\/|\?|$)/

const isInternalPath = (path) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')

// tujuan setelah masuk: area admin sendiri, atau halaman asal pengguna, atau Beranda
export function homeFor(user, from) {
  if (user?.role === 'admin') return '/admin'
  return isInternalPath(from) && !AUTH_PATH.test(from) ? from : '/'
}
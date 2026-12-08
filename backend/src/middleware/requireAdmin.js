import { AppError } from '../utils/AppError.js'

// Selalu dipasang SETELAH auth. auth sudah membaca role dari database (bukan dari token),
// jadi akun yang role-nya diturunkan langsung kehilangan akses Admin tanpa menunggu token habis.
// Tanpa token → 401 (dari auth); token pengguna biasa → 403.
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw new AppError('Hanya Admin yang boleh mengakses ini', 'FORBIDDEN', 403)
  next()
}

import { AppError } from './AppError.js'

// Akun yang dinonaktifkan Admin: login dan token lama sama-sama ditolak dengan 403, beserta alasan
// supaya pengguna tahu kenapa (Revisi SRS FR-015: alasan nonaktif ditampilkan saat mencoba masuk).
export const accountDisabledError = (disabled) =>
  new AppError('Akun ini dinonaktifkan oleh Admin SummitsGo', 'ACCOUNT_DISABLED', 403, {
    reason: disabled.reason,
    note: disabled.note ?? '',
  })

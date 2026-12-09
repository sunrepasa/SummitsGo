import multer from 'multer'
import { AppError } from '../utils/AppError.js'

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024 // 5 MB

// multer membaca body multipart/form-data. Berkas ditahan di memori dulu (bukan langsung ke disk)
// supaya isinya bisa diperiksa sebelum disimpan; berkas yang ditolak tidak pernah menyentuh disk.
const multipart = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PHOTO_BYTES,
    files: 1, // satu foto per request
    fields: 10, // field teks lain (mountainId, route, ...); mencegah body berisi ribuan field
    fieldSize: 4 * 1024, // tiap field teks maksimal 4 KB (catatan 1000 karakter masih muat)
  },
})

// field foto bernama "photo" (sesuai frontend api/logbook.js)
export const uploadPhoto = multipart.single('photo')

// Express tidak tahu pesan multer dalam bahasa Indonesia; dipetakan di errorHandler
export const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: 'Ukuran foto maksimal 5 MB',
  LIMIT_FILE_COUNT: 'Unggah satu foto per permintaan',
  LIMIT_UNEXPECTED_FILE: 'Foto harus dikirim pada field "photo"',
  LIMIT_FIELD_COUNT: 'Terlalu banyak field',
  LIMIT_FIELD_VALUE: 'Isian terlalu panjang',
  LIMIT_PART_COUNT: 'Terlalu banyak bagian data',
}

// ---- berkas GPX untuk pratinjau jalur (Admin) ----
export const MAX_GPX_BYTES = 5 * 1024 * 1024

const gpxMultipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_GPX_BYTES, files: 1, fields: 0 },
})

const GPX_MESSAGES = {
  LIMIT_FILE_SIZE: 'Ukuran berkas GPX maksimal 5 MB',
  LIMIT_FILE_COUNT: 'Unggah satu berkas GPX per permintaan',
  LIMIT_UNEXPECTED_FILE: 'Berkas GPX harus dikirim pada field "file"',
  LIMIT_FIELD_COUNT: 'Kirim berkas GPX saja tanpa field lain',
}

// Pesan multer umum menyebut "foto"; untuk GPX diterjemahkan sendiri supaya tidak membingungkan
export function uploadGpx(req, res, next) {
  gpxMultipart.single('file')(req, res, (err) => {
    if (err?.name === 'MulterError') {
      return next(new AppError(GPX_MESSAGES[err.code] ?? 'Unggahan tidak valid', 'VALIDATION_ERROR', 400))
    }
    next(err)
  })
}

// ---- gambar slide promosi (Admin) ----
// Mode text memakai "image" (latar, opsional); mode image memakai "imageDesktop" dan "imageMobile".
export const PROMOTION_IMAGE_FIELDS = ['image', 'imageDesktop', 'imageMobile']

const promotionMultipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 3, fields: 20, fieldSize: 4 * 1024 },
})

const PROMOTION_MESSAGES = {
  ...MULTER_MESSAGES,
  LIMIT_FILE_SIZE: 'Ukuran gambar maksimal 5 MB',
  LIMIT_FILE_COUNT: 'Maksimal 3 gambar per permintaan',
  LIMIT_UNEXPECTED_FILE: 'Gambar harus dikirim pada field image, imageDesktop, atau imageMobile',
}

export function uploadPromotionImages(req, res, next) {
  promotionMultipart.fields(PROMOTION_IMAGE_FIELDS.map((name) => ({ name, maxCount: 1 })))(req, res, (err) => {
    if (err?.name === 'MulterError') {
      return next(new AppError(PROMOTION_MESSAGES[err.code] ?? 'Unggahan tidak valid', 'VALIDATION_ERROR', 400))
    }
    next(err)
  })
}

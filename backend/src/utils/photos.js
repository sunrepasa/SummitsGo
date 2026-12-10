import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { AppError } from './AppError.js'

// Foto disimpan di MongoDB lewat GridFS (koleksi photos.files + photos.chunks), bukan di disk server:
// hosting serverless seperti Vercel tidak punya disk tetap. Dilayani lewat GET /api/v1/photos/:file.
// Foto lama berawalan /uploads/ (disimpan di disk saat pengembangan) tetap dilayani dan bisa dihapus.

// Jenis gambar dikenali dari beberapa byte pertama isi berkas ("magic bytes"), bukan dari nama atau
// mimetype kiriman klien yang bisa dipalsukan. Berkas .exe yang diganti namanya menjadi foto.jpg ditolak.
const SIGNATURES = [
  { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
]

const LEGACY_PREFIX = '/uploads/'
export const PHOTO_PREFIX = '/api/v1/photos/'
export const PHOTO_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const PHOTO_FILE = /^([0-9a-f]{24})\.(jpg|png|webp)$/

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'photos' })

// "<id>.webp" → { id, ext }; nama lain (termasuk ../) → null
export function parsePhotoFile(name) {
  const m = PHOTO_FILE.exec(String(name))
  return m ? { id: new mongoose.Types.ObjectId(m[1]), ext: m[2] } : null
}

// simpan foto ke GridFS dengan id baru; mengembalikan path relatif untuk disimpan di database.
// kind (opsional) menandai asal foto, dipakai untuk membersihkan unggahan yang tidak jadi dipakai.
export async function savePhoto(file, { kind } = {}) {
  const type = SIGNATURES.find((s) => file.buffer.length >= 12 && s.test(file.buffer))
  if (!type) throw new AppError('Foto harus berupa gambar JPG, PNG, atau WEBP', 'VALIDATION_ERROR', 400)

  // nama dari id acak: nama asli dari pengguna tidak dipakai (bisa berisi ../ atau karakter aneh)
  const id = new mongoose.Types.ObjectId()
  const name = `${id}.${type.ext}`
  await new Promise((resolve, reject) => {
    const upload = bucket().openUploadStreamWithId(id, name, {
      metadata: { contentType: PHOTO_TYPES[type.ext], ...(kind ? { kind } : {}) },
    })
    upload.once('finish', resolve).once('error', reject)
    upload.end(file.buffer)
  })
  return `${PHOTO_PREFIX}${name}`
}

// URL foto milik SummitsGo (path relatif, atau lengkap dengan PUBLIC_URL seperti yang dikirim ke frontend)
// → path relatif untuk disimpan di database. URL dari situs lain → null.
export function ownPhotoPath(url) {
  if (typeof url !== 'string') return null
  const rel = url.startsWith(`${env.publicUrl}${PHOTO_PREFIX}`) ? url.slice(env.publicUrl.length) : url
  return rel.startsWith(PHOTO_PREFIX) && parsePhotoFile(rel.slice(PHOTO_PREFIX.length)) ? rel : null
}

// buka foto untuk dikirim ke browser → { stream, length } atau null bila tidak ada
export async function openPhoto(name) {
  const parsed = parsePhotoFile(name)
  if (!parsed) return null
  const [doc] = await bucket().find({ _id: parsed.id }).limit(1).toArray()
  if (!doc) return null
  return { stream: bucket().openDownloadStream(parsed.id), length: doc.length, type: PHOTO_TYPES[parsed.ext] }
}

// path relatif foto berlabel kind yang diunggah sebelum waktu `before`
export async function photosOfKind(kind, before) {
  const files = await bucket()
    .find({ 'metadata.kind': kind, uploadDate: { $lt: before } }, { projection: { filename: 1 } })
    .toArray()
  return files.map((f) => `${PHOTO_PREFIX}${f.filename}`)
}

// hapus foto; kegagalan diabaikan karena data di database sudah terhapus
export async function deletePhotoFiles(urls) {
  await Promise.all(
    urls
      .filter((url) => typeof url === 'string')
      .map((url) => {
        if (url.startsWith(PHOTO_PREFIX)) {
          const parsed = parsePhotoFile(url.slice(PHOTO_PREFIX.length))
          return parsed ? bucket().delete(parsed.id).catch(() => {}) : null
        }
        if (url.startsWith(LEGACY_PREFIX)) return fs.unlink(path.join(env.uploadDir, path.basename(url))).catch(() => {})
        return null
      }),
  )
}

// path relatif → URL lengkap yang bisa dibuka browser dari origin frontend
export const publicPhotoUrl = (url) => (url.startsWith('/') ? `${env.publicUrl}${url}` : url)

export const toPhoto = (photo) => ({ id: String(photo._id), url: publicPhotoUrl(photo.url) })

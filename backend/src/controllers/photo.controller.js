import { pipeline } from 'node:stream/promises'
import { AppError } from '../utils/AppError.js'
import { openPhoto } from '../utils/photos.js'

// GET /photos/:file — foto dari MongoDB (GridFS). Publik seperti folder /uploads sebelumnya: nama berkas
// berupa id acak yang hanya diketahui dari data yang memang boleh dilihat.
export async function getPhoto(req, res) {
  const photo = await openPhoto(req.params.file)
  if (!photo) throw new AppError('Foto tidak ditemukan', 'NOT_FOUND', 404)
  res.set({
    'Content-Type': photo.type,
    'Content-Length': String(photo.length),
    // isi foto tidak pernah berubah untuk nama yang sama, jadi aman disimpan lama di cache browser/CDN
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    // foto boleh diambil fetch dari origin frontend (fitur poster html-to-image)
    'Cross-Origin-Resource-Policy': 'cross-origin',
  })
  await pipeline(photo.stream, res)
}

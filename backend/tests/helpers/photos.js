import mongoose from 'mongoose'
import { parsePhotoFile } from '../../src/utils/photos.js'

// foto disimpan di GridFS (koleksi photos.files); pembantu tes untuk mengecek ada/tidaknya
const files = () => mongoose.connection.db.collection('photos.files')

export async function photoExists(url) {
  const parsed = parsePhotoFile(String(url).split('/').pop())
  return Boolean(parsed && (await files().findOne({ _id: parsed.id })))
}

export const photoCount = () => files().countDocuments()

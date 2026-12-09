// Mengecilkan foto di browser sebelum diunggah: sisi terpanjang maks. 2048 px, format WebP (JPEG bila
// browser tidak bisa membuat WebP). Foto disimpan di MongoDB dan server Vercel membatasi ukuran unggahan,
// jadi foto HP 5-12 MB menjadi sekitar 150-400 KB. Bila gagal (format tidak dikenal), berkas asli dikirim.

// 2048 px: tetap tajam saat dibuka layar penuh/diperbesar di HP dan laptop, ukuran berkas masih ~300-700 KB
const MAX_SIDE = 2048
const SKIP_BELOW = 350 * 1024 // foto kecil yang ukurannya sudah wajar tidak diproses ulang

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))

export async function compressImage(file, { maxSide = MAX_SIDE, quality = 0.86 } = {}) {
  if (!(file instanceof Blob) || !file.type?.startsWith('image/')) return file
  try {
    // imageOrientation: foto HP yang diputar lewat data EXIF tetap tegak
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= SKIP_BELOW) {
      bitmap.close?.()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()

    // browser yang tidak mendukung WebP mengembalikan PNG (besar), jadi coba JPEG sebagai gantinya
    let blob = await toBlob(canvas, 'image/webp', quality)
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality)
    if (!blob || blob.size >= file.size) return file

    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
    const name = `${(file.name || 'foto').replace(/\.[^.]+$/, '')}.${ext}`
    return new File([blob], name, { type: blob.type, lastModified: Date.now() })
  } catch {
    return file
  }
}

// Mendaftarkan gambar lencana secara otomatis.
//
// Cara pakai: taruh gambar di public/badges dengan nama sesuai kunci lencana, lalu jalankan
//   npm run badges
// (otomatis juga dijalankan sebelum `npm run dev` dan `npm run build`).
//
// Nama file = kunci lencana:
//   rookie.webp, pro.webp            → lencana satu tingkat
//   wanderer-1.webp ... wanderer-3   → lencana bertingkat (angka = tingkat ke-, mulai dari 1)
// Format: .webp (disarankan) atau .png, persegi, minimal 256×256 px, latar transparan.
//
// Skrip ini menulis src/data/badgeImages.js (jangan diedit tangan) dan memeriksa:
//   - ukuran gambar (harus persegi, minimal 256 px)
//   - nama file yang tidak cocok dengan lencana mana pun di badgeCatalog.js
//   - tingkat lencana yang belum punya gambar (lencana itu belum tampil di aplikasi)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'public', 'badges')
const out = path.join(root, 'src', 'data', 'badgeImages.js')
const catalogFile = path.join(root, 'src', 'data', 'badgeCatalog.js')
const MIN_SIZE = 256
const MAX_BYTES = 150 * 1024

// ukuran gambar dari header berkas, tanpa pustaka tambahan
function sizeOf(buf) {
  if (buf.subarray(1, 4).toString('latin1') === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    const chunk = buf.subarray(12, 16).toString('latin1')
    if (chunk === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) }
    if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff }
    if (chunk === 'VP8L') {
      const bits = buf.readUInt32LE(21)
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 }
    }
  }
  return null
}

// kunci lencana yang dikenal katalog: id lencana, dan jumlah tingkatnya
function catalogKeys() {
  const src = fs.readFileSync(catalogFile, 'utf8')
  const keys = new Set()
  for (const m of src.matchAll(/id:\s*'([a-z0-9-]+)'[\s\S]*?tiers:\s*(categoryTiers\('([a-z0-9-]+)'\)|\[[^\]]*\])/g)) {
    const [, id, tiers] = m
    if (tiers.startsWith('categoryTiers')) [1, 2, 3].forEach((i) => keys.add(`${id}-${i}`))
    else {
      const count = (tiers.match(/min:/g) ?? []).length
      if (count <= 1) keys.add(id)
      else for (let i = 1; i <= count; i++) keys.add(`${id}-${i}`)
    }
  }
  return keys
}

const files = fs
  .readdirSync(dir)
  .filter((f) => /\.(webp|png)$/i.test(f))
  .sort()

const images = {}
const problems = []
for (const file of files) {
  const key = file.replace(/\.(webp|png)$/i, '').toLowerCase()
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) {
    problems.push(`✗ ${file}: nama file hanya boleh huruf kecil, angka, dan tanda minus`)
    continue
  }
  if (images[key]) {
    problems.push(`✗ ${file}: kunci "${key}" sudah dipakai ${images[key]}; hapus salah satu`)
    continue
  }
  const buf = fs.readFileSync(path.join(dir, file))
  const size = sizeOf(buf)
  if (!size) problems.push(`✗ ${file}: bukan gambar PNG/WEBP yang sah`)
  else if (size.w !== size.h || size.w < MIN_SIZE) problems.push(`! ${file}: ${size.w}×${size.h}, sebaiknya persegi minimal ${MIN_SIZE}×${MIN_SIZE}`)
  if (buf.length > MAX_BYTES) problems.push(`! ${file}: ${Math.round(buf.length / 1024)} KB, sebaiknya di bawah ${MAX_BYTES / 1024} KB (ubah ke .webp)`)
  if (size) images[key] = `/badges/${file}`
}

const known = catalogKeys()
for (const key of Object.keys(images)) {
  if (!known.has(key)) problems.push(`! ${images[key]}: belum ada lencana "${key}" di badgeCatalog.js (gambar tidak dipakai)`)
}
const missing = [...known].filter((k) => !images[k])

const body = Object.entries(images)
  .map(([k, v]) => `  '${k}': '${v}',`)
  .join('\n')
fs.writeFileSync(
  out,
  `// DIBUAT OTOMATIS oleh scripts/badges.mjs dari isi public/badges. Jangan diedit tangan:\n` +
    `// tambah/ganti gambar di public/badges lalu jalankan \`npm run badges\`.\n` +
    `export const BADGE_IMAGES = {\n${body}\n}\n`,
)

console.log(`Lencana: ${Object.keys(images).length} gambar terdaftar → src/data/badgeImages.js`)
if (missing.length) console.log(`  Belum punya gambar (belum tampil): ${missing.join(', ')}`)
problems.forEach((p) => console.log(`  ${p}`))
if (problems.some((p) => p.startsWith('✗'))) process.exitCode = 1

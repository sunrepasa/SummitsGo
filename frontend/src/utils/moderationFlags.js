// Penanda "Perlu dicek" untuk disorot di detail konten. Pola sama dengan backend (utils/moderation.js);
// keputusan flag tetap dari backend, ini hanya untuk menandai bagian teks mana yang memicunya.
const PATTERNS = [
  /(?:\+?62|\b0)\s?8[\d\s.-]{7,}\d/g,
  /https?:\/\/\S+|www\.\S+|wa\.me\S*|\b[a-z0-9-]+\.(?:com|id|co\.id|net|org|shop|store|xyz|link|me)\b/gi,
  /\b(?:promo|diskon|murah|jual|dijual|order|pesan sekarang|open trip|hubungi|whatsapp|wa|dm|slot terbatas|endorse)\b/gi,
]

// pecah teks menjadi potongan [{ text, hit }] supaya bisa dirender dengan <mark> tanpa innerHTML
export function splitFlagged(text = '') {
  const ranges = []
  for (const re of PATTERNS) for (const m of text.matchAll(re)) ranges.push([m.index, m.index + m[0].length])
  ranges.sort((a, b) => a[0] - b[0])
  const out = []
  let at = 0
  for (const [s, e] of ranges) {
    if (e <= at) continue
    const start = Math.max(s, at)
    if (start > at) out.push({ text: text.slice(at, start), hit: false })
    out.push({ text: text.slice(start, e), hit: true })
    at = e
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false })
  return out
}

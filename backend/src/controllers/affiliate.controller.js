import { AFFILIATE_LABEL, AFFILIATE_LINKS, IS_EXAMPLE } from '../config/affiliateLinks.js'

// GET /affiliate-links — tanpa login. Tautan afiliasi tidak memengaruhi isi rekomendasi;
// frontend hanya menampilkannya di samping barang yang cocok dengan label "Tautan mitra".
export function listAffiliateLinks(req, res) {
  res.json({ isExample: IS_EXAMPLE, label: AFFILIATE_LABEL, items: AFFILIATE_LINKS })
}

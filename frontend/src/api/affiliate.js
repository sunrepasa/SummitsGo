import client from './client'

// Tautan toko mitra untuk Rekomendasi Barang: { isExample, label, items: [{ key, name, store, url }] }.
// Isinya konfigurasi tetap di backend, jadi cukup diambil sekali per kunjungan.
let cached = null

export function getAffiliateLinks() {
  cached ??= client.get('/affiliate-links').then(({ data }) => data)
  // gagal tidak disimpan, supaya bisa dicoba lagi saat halaman checklist dibuka berikutnya
  cached.catch(() => {
    cached = null
  })
  return cached
}

// Pasangkan tautan mitra ke rekomendasi dengan key yang sama. Tautan tidak mengubah isi rekomendasi (FR-017).
export function withAffiliateLinks(recommendations, links) {
  if (!links?.items?.length) return recommendations
  const byKey = new Map(links.items.map((l) => [l.key, l]))
  return recommendations.map((r) => {
    const link = byKey.get(r.key)
    return link ? { ...r, affiliate: { ...link, label: links.label, isExample: links.isExample } } : r
  })
}

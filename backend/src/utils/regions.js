// Daftar wilayah administratif (kode Kemendagri, format sama dengan BMKG) dari wilayah.id, untuk pemilih
// lokasi cuaca di Kelola Gunung: provinsi → kab/kota → kecamatan → desa/kelurahan.
// Datanya jarang berubah, jadi disimpan di memori 24 jam.
const API = 'https://wilayah.id/api'
const TTL_MS = 24 * 60 * 60 * 1000
export const REGION_CODE = /^\d{2}(\.\d{2}(\.\d{2})?)?$/

export const regionClient = {
  async fetchList(path) {
    const response = await fetch(`${API}/${path}.json`, {
      headers: { Accept: 'application/json', 'User-Agent': 'SummitsGo/1.0' },
      signal: AbortSignal.timeout(10000),
    })
    if (response.status === 404) return []
    if (!response.ok) throw new Error(`wilayah.id ${response.status}`)
    const body = await response.json()
    return (body.data ?? []).map((r) => ({ code: r.code, name: r.name }))
  },
}

const cache = new Map()
export const clearRegionCache = () => cache.clear()

// parent kosong → provinsi; 2 digit → kab/kota; xx.xx → kecamatan; xx.xx.xx → desa
export async function listRegions(parent = '') {
  const depth = parent ? parent.split('.').length : 0
  const path = ['provinces', `regencies/${parent}`, `districts/${parent}`, `villages/${parent}`][depth]
  const hit = cache.get(path)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  const value = await regionClient.fetchList(path)
  cache.set(path, { at: Date.now(), value })
  return value
}

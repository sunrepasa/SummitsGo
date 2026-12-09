import client from './client'
import { mapIdOf } from '../utils/savedMaps'
import { readRouteData } from '../utils/offlineMaps'

// Peta satu jalur: garis jalur, titik basecamp/pos/puncak, dan fasilitas tiap pos.
// Endpoint publik (tanpa JWT) karena peta wajib bisa dibuka guest:
// GET /api/v1/public/mountains/:id/routes/:route/map
//
// Bentuk respons:
// { mountain: { id, name, elevation }, route, path: [[lat, lng], ...],
//   checkpoints: [{ type: 'basecamp' | 'post' | 'summit', name, lat, lng, pathIndex,
//                   facilities, dangerNote, distance, duration }] }
// path harus rapat (titik tiap puluhan meter) karena posisi pendaki dicocokkan ke titik terdekat.
export async function getRouteMap(mountainId, routeName) {
  try {
    const { data } = await client.get(`/public/mountains/${mountainId}/routes/${encodeURIComponent(routeName)}/map`)
    return data
  } catch (err) {
    // gagal jaringan (tanpa respons server) dan peta ini pernah diunduh: pakai data jalur yang tersimpan
    if (err.code === 'NETWORK_ERROR') {
      const offline = await readRouteData(mapIdOf(mountainId, routeName))
      if (offline) return offline
    }
    throw err
  }
}

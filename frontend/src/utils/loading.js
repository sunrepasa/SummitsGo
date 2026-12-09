// Penghitung request yang sedang berjalan, untuk progress bar di atas halaman (TopProgress).
// Diisi interceptor axios di api/client.js; komponen berlangganan lewat subscribeLoading.
let active = 0
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn(active))

export function startLoading() {
  active += 1
  emit()
}

export function endLoading() {
  active = Math.max(0, active - 1)
  emit()
}

export function subscribeLoading(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

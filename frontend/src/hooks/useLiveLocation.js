import { useCallback, useEffect, useRef, useState } from 'react'

const supported = () => typeof navigator !== 'undefined' && 'geolocation' in navigator

// Selang pengambilan posisi saat mode hemat baterai. GPS hanya dinyalakan sebentar tiap selang ini,
// bukan terus-menerus; berjalan santai di gunung ±25–40 m per selang, masih cukup untuk pos dan puncak.
export const SAVER_INTERVAL_MS = 45000

const toPosition = (pos) => ({
  lat: pos.coords.latitude,
  lng: pos.coords.longitude,
  accuracy: pos.coords.accuracy,
  // ketinggian dari GPS (meter di atas permukaan laut); null di banyak laptop dan sebagian browser
  altitude: pos.coords.altitude ?? null,
  // arah gerak dari GPS (derajat dari utara); null saat diam
  heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
  timestamp: pos.timestamp,
})

// Live Location: memantau posisi lewat Geolocation API.
// - Normal: watchPosition, posisi diperbarui terus (akurat, lebih boros baterai).
// - Hemat (`saver`): getCurrentPosition tiap SAVER_INTERVAL_MS, GPS istirahat di antaranya.
// Hanya berjalan selama halaman ini terbuka dan layar aktif; browser menghentikannya saat tab di latar belakang,
// jadi ini bukan tracking terus-menerus.
// status: 'idle' | 'waiting' (menunggu izin / sinyal pertama) | 'active' | 'denied' | 'unavailable' | 'error'
export function useLiveLocation({ autoStart = false, saver = false } = {}) {
  const [state, setState] = useState(() => ({
    status: !supported() ? 'unavailable' : autoStart ? 'waiting' : 'idle',
    position: null,
    weakSignal: false,
  }))
  const watchId = useRef(null)
  const timer = useRef(null)
  const running = useRef(false)
  const saverRef = useRef(saver)

  const clear = useCallback(() => {
    running.current = false
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current)
      watchId.current = null
    }
    clearTimeout(timer.current)
    timer.current = null
  }, [])

  const onSuccess = useCallback((pos) => setState({ status: 'active', weakSignal: false, position: toPosition(pos) }), [])

  // hanya mendaftarkan pemantauan; state diubah dari callback (asynchronous)
  const begin = useCallback(() => {
    if (!supported() || running.current) return
    running.current = true

    const onError = (err) => {
      // TIMEOUT (3): tetap mencoba lagi, cukup tandai sinyal lemah
      if (err.code === err.TIMEOUT) {
        setState((s) => ({ ...s, weakSignal: true }))
        return true
      }
      clear()
      setState({ status: err.code === err.PERMISSION_DENIED ? 'denied' : 'error', position: null, weakSignal: false })
      return false
    }

    if (saverRef.current) {
      const poll = () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!running.current) return
            onSuccess(pos)
            timer.current = setTimeout(poll, SAVER_INTERVAL_MS)
          },
          (err) => {
            if (running.current && onError(err)) timer.current = setTimeout(poll, SAVER_INTERVAL_MS)
          },
          { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 },
        )
      }
      poll()
      return
    }

    watchId.current = navigator.geolocation.watchPosition(onSuccess, onError, {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 20000,
    })
  }, [clear, onSuccess])

  const start = useCallback(() => {
    if (!supported()) return
    setState({ status: 'waiting', position: null, weakSignal: false })
    begin()
  }, [begin])

  const stop = useCallback(() => {
    clear()
    setState({ status: supported() ? 'idle' : 'unavailable', position: null, weakSignal: false })
  }, [clear])

  // ganti cara pengambilan posisi saat mode hemat dinyalakan/dimatikan; posisi terakhir tetap ditampilkan
  useEffect(() => {
    saverRef.current = saver
    if (running.current) {
      clear()
      begin()
    }
  }, [saver, clear, begin])

  useEffect(() => {
    if (autoStart) begin()
    return clear
    // autoStart hanya dibaca saat halaman dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { ...state, start, stop }
}

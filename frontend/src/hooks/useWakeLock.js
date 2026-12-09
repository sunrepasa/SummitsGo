import { useEffect } from 'react'

export const supportsWakeLock = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator

// Menjaga layar tetap menyala selama enabled. Live Location di browser berhenti saat layar mati,
// jadi ini membuat posisi dan jejak tetap terekam. Browser melepas kunci saat tab disembunyikan,
// maka kunci diminta lagi setiap halaman terlihat kembali.
export function useWakeLock(enabled) {
  useEffect(() => {
    if (!enabled || !supportsWakeLock()) return
    let lock = null
    let stopped = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (stopped) lock.release().catch(() => {})
      } catch {
        // ditolak (mis. mode hemat daya): layar mengikuti pengaturan perangkat
      }
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => {})
    }
  }, [enabled])
}

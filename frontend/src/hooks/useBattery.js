import { useEffect, useState } from 'react'

// Sisa baterai (0–100) dan status mengisi. null bila browser tidak menyediakannya (Safari, Firefox).
export function useBattery() {
  const [battery, setBattery] = useState(null)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.getBattery) return
    let manager = null
    const read = () => setBattery({ level: Math.round(manager.level * 100), charging: manager.charging })
    navigator
      .getBattery()
      .then((b) => {
        manager = b
        read()
        b.addEventListener('levelchange', read)
        b.addEventListener('chargingchange', read)
      })
      .catch(() => {})
    return () => {
      manager?.removeEventListener('levelchange', read)
      manager?.removeEventListener('chargingchange', read)
    }
  }, [])
  return battery
}

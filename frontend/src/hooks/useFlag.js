import { useCallback, useEffect, useRef, useState } from 'react'

// Penanda sesaat (misalnya "Tersimpan" di tombol): flash() menyalakan, lalu padam sendiri setelah ms.
export function useFlag(ms = 1600) {
  const [on, setOn] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const flash = useCallback(() => {
    clearTimeout(timer.current)
    setOn(true)
    timer.current = setTimeout(() => setOn(false), ms)
  }, [ms])
  return [on, flash]
}

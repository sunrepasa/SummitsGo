import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

// Angka yang menghitung naik dari nilai sebelumnya (atau 0) ke nilai baru, ease-out ~0,8 detik.
// format = pengubah angka ke teks (formatNumber, formatRupiah, ...). Nilai bukan angka ditampilkan apa adanya.
export default function CountUp({ value, format = (n) => String(n), duration = 0.8 }) {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(reduced || typeof value !== 'number' ? value : 0)
  const from = useRef(0)

  useEffect(() => {
    if (typeof value !== 'number' || reduced) return undefined
    const controls = animate(from.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => setShown(Math.round(n)),
    })
    from.current = value
    return () => controls.stop()
  }, [value, duration, reduced])

  const display = typeof value !== 'number' || reduced ? value : shown
  return <span className="tabular-nums">{typeof display === 'number' ? format(display) : display}</span>
}

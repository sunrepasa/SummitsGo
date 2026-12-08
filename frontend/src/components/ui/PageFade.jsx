import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Transisi halus setiap pindah halaman: isi halaman memudar masuk tanpa dipasang ulang, jadi
// data dan state halaman tetap. Hanya opacity (tanpa transform) supaya bilah aksi "fixed" di
// halaman tidak ikut bergeser selama animasi.
// fadeKey (opsional) = kunci halaman; bawaan pathname. Halaman split view memberi kunci bagiannya
// supaya memilih item di daftar tidak membuat seluruh halaman berkedip.
export default function PageFade({ children, className = '', fadeKey }) {
  const ref = useRef(null)
  const { pathname } = useLocation()
  const key = fadeKey ?? pathname

  useEffect(() => {
    if (!ref.current?.animate || reduced()) return
    ref.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' })
  }, [key])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}

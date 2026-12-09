import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom'
import { transitionOf } from '../utils/pageTransition'

// posisi gulir per entri riwayat, supaya tombol kembali mendarat di posisi semula
const scrollPositions = new Map()

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Pengganti BrowserRouter dengan animasi pindah halaman (View Transitions API).
// Browser memotret halaman lama, React merender halaman baru, lalu keduanya dianimasikan bersamaan:
// halaman lama tetap terlihat sampai halaman baru siap, jadi tidak ada kedipan layar kosong.
// Potret layar yang bergeser; navigasi (kelas vt-nav-*) punya potret sendiri yang diam. Browser tanpa View Transitions tetap pindah halaman biasa.
export default function TransitionRouter({ children }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState(() => ({ action: history.action, location: history.location }))
  // lokasi terakhir yang dirender, dibaca di listener (bukan saat render)
  const current = useRef(null)

  useLayoutEffect(() => {
    current.current = { action: history.action, location: history.location }
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
    return history.listen(({ action, location }) => {
      const prev = current.current.location
      const next = { action, location }
      current.current = next
      scrollPositions.set(prev.key, window.scrollY)

      const direction = transitionOf(prev, location, action)
      // Halaman baru dibuka dari atas (kembali: posisi semula). Ini terjadi SEBELUM potret halaman baru
      // diambil, jadi lompatannya tidak terlihat; yang terlihat hanya geseran halaman.
      const apply = () => {
        flushSync(() => setState(next))
        if (direction) window.scrollTo({ top: action === 'POP' ? (scrollPositions.get(location.key) ?? 0) : 0, behavior: 'instant' })
      }

      if (!direction || !document.startViewTransition || reducedMotion() || document.hidden) {
        // tanpa animasi tidak perlu flushSync; navigate() bisa dipanggil dari dalam effect saat React
        // sedang merender, dan flushSync di saat itu memicu peringatan React
        setState(next)
        if (direction) window.scrollTo({ top: action === 'POP' ? (scrollPositions.get(location.key) ?? 0) : 0, behavior: 'instant' })
        return
      }
      const root = document.documentElement
      root.dataset.nav = direction
      const transition = document.startViewTransition(apply)
      // transisi dilewati bila navigasi berikutnya datang lebih dulu; itu wajar, bukan error
      transition.ready.catch(() => {})
      transition.finished.finally(() => {
        if (current.current === next) delete root.dataset.nav
      })
    })
  }, [history])

  return (
    <Router navigationType={state.action} location={state.location} navigator={history}>
      {children}
    </Router>
  )
}

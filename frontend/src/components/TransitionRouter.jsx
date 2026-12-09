import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom'
import { transitionOf } from '../utils/pageTransition'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Pengganti BrowserRouter dengan animasi pindah halaman (View Transitions API).
// Browser memotret halaman lama, React merender halaman baru, lalu keduanya dianimasikan bersamaan:
// halaman lama tetap terlihat sampai halaman baru siap, jadi tidak ada kedipan layar kosong.
// Hanya elemen ber-view-transition-name "page" (isi halaman, lihat PageView) yang bergeser;
// navigasi (sidebar, bottom nav) diam. Browser tanpa View Transitions tetap pindah halaman biasa.
export default function TransitionRouter({ children }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState(() => ({ action: history.action, location: history.location }))
  // lokasi terakhir yang dirender, dibaca di listener (bukan saat render)
  const current = useRef(null)

  useLayoutEffect(() => {
    current.current = { action: history.action, location: history.location }
    return history.listen(({ action, location }) => {
      const prev = current.current.location
      const next = { action, location }
      current.current = next

      const direction = transitionOf(prev, location, action)
      // posisi gulir sengaja tidak diubah di sini: menggulir di tengah transisi membuat potret
      // halaman lama dan baru tidak sejajar (halaman tampak melompat)
      const apply = () => flushSync(() => setState(next))

      if (!direction || !document.startViewTransition || reducedMotion() || document.hidden) {
        apply()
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

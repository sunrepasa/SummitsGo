import { useSyncExternalStore } from 'react'

// true bila media query cocok, ikut berubah saat ukuran layar berubah
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}

// breakpoint area admin: sidebar dan tampilan desktop mulai lg (1024px)
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')

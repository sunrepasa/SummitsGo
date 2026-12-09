import { useEffect, useRef, useState } from 'react'
import { subscribeLoading } from '../../utils/loading'

const SHOW_AFTER_MS = 150 // muatan yang sangat cepat tidak perlu progress bar

// Progress bar tipis di atas halaman selama data dimuat. Bergerak dengan transform (scaleX) saja:
// cepat di awal lalu melambat mendekati 90%, lalu penuh dan memudar saat semua request selesai.
export default function TopProgress() {
  const [phase, setPhase] = useState('idle') // idle | loading | done
  const timer = useRef(null)

  useEffect(
    () =>
      subscribeLoading((active) => {
        clearTimeout(timer.current)
        if (active > 0) {
          timer.current = setTimeout(() => setPhase((p) => (p === 'loading' ? p : 'loading')), SHOW_AFTER_MS)
        } else {
          setPhase((p) => (p === 'loading' ? 'done' : 'idle'))
          timer.current = setTimeout(() => setPhase('idle'), 400)
        }
      }),
    [],
  )

  return (
    <div aria-hidden="true" className="vt-progress pointer-events-none fixed inset-x-0 top-0 z-[80] h-[3px]">
      <div
        key={phase === 'loading' ? 'run' : 'rest'}
        className={`h-full origin-left bg-linear-to-r from-leaf to-[#A6DC8A] shadow-[0_0_10px_rgba(127,176,105,.7)] ${
          phase === 'loading'
            ? 'animate-[progress-run_8s_cubic-bezier(.08,.8,.2,1)_forwards]'
            : phase === 'done'
              ? 'scale-x-100 opacity-0 transition-[transform,opacity] duration-[250ms,300ms] delay-[0ms,150ms]'
              : 'scale-x-0 opacity-0'
        }`}
      />
    </div>
  )
}

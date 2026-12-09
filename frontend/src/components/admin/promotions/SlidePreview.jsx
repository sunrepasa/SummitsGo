import { useEffect, useRef, useState } from 'react'
import HeroSlide from '../../home/HeroSlide'

const SIZE = { m: { w: 350, h: 172, r: 20 }, d: { w: 1100, h: 250, r: 22 } }

// Pratinjau slide seukuran asli beranda (HP 350 × 172, desktop 1100 × 250) lalu diperkecil selebar wadah.
// onFit(muat) dilaporkan untuk pratinjau HP mode text.
export default function SlidePreview({ slide, device = 'm', onFit, className = '' }) {
  const boxRef = useRef(null)
  const [width, setWidth] = useState(0)
  const size = SIZE[device]

  useEffect(() => {
    const box = boxRef.current
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const k = width ? width / size.w : 0
  return (
    <div ref={boxRef} className={`relative w-full overflow-hidden ${className}`} style={{ height: size.h * k, borderRadius: size.r * k }}>
      <div
        className="absolute left-0 top-0 origin-top-left overflow-hidden"
        style={{ width: size.w, height: size.h, borderRadius: size.r, transform: `scale(${k})`, visibility: k ? 'visible' : 'hidden' }}
        aria-hidden="true"
      >
        <HeroSlide slide={slide} device={device} preview onFit={device === 'm' ? onFit : undefined} />
        <div className={`absolute z-10 flex ${device === 'm' ? 'bottom-3 left-[22px] gap-[5px]' : 'bottom-[18px] left-12 gap-1.5'}`}>
          {[0, 1, 2].map((i) => (
            <i
              key={i}
              className={`block rounded-full ${device === 'm' ? 'h-[5px]' : 'h-1.5'} ${
                i === 0 ? `bg-white ${device === 'm' ? 'w-3.5' : 'w-[18px]'}` : `bg-white/35 ${device === 'm' ? 'w-[5px]' : 'w-1.5'}`
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import HeroSlide from './HeroSlide'

const INTERVAL_MS = 3500
const frame =
  'relative mx-5 mb-6 mt-3.5 h-[172px] overflow-hidden rounded-[20px] md:mx-0 md:mb-[22px] md:mt-[26px] md:h-[250px] md:rounded-[22px]'

export default function HeroCarousel({ slides }) {
  const [index, setIndex] = useState(0)

  // index ikut jadi dependency supaya klik titik manual me-reset hitungan 3,5 detik
  useEffect(() => {
    if (slides.length < 2) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), INTERVAL_MS)
    return () => clearInterval(timer)
  }, [slides.length, index])

  return (
    <div className={frame}>
      {slides.map((s, i) => (
        <div
          key={s.id}
          aria-hidden={i !== index}
          className={`absolute inset-0 transition-opacity duration-500 ${
            i === index ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <HeroSlide slide={s} active={i === index} />
        </div>
      ))}

      {slides.length > 1 && (
        <div className="absolute bottom-3 left-[22px] z-10 flex gap-[5px] md:bottom-[18px] md:left-12 md:gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-[5px] rounded-full transition-all md:h-1.5 ${
                i === index ? 'w-3.5 bg-white md:w-[18px]' : 'w-[5px] bg-white/35 md:w-1.5'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function HeroSkeleton() {
  return <div className={`${frame} animate-pulse bg-line`} />
}

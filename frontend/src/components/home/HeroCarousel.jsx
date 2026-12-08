import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { trackPromotionClick } from '../../api/mountain'

const INTERVAL_MS = 3500
const frame =
  'relative mx-5 mb-6 mt-3.5 h-[172px] overflow-hidden rounded-[20px] md:mx-0 md:mb-[22px] md:mt-[26px] md:h-[250px] md:rounded-[22px]'

// Palet latar slide mode text: bg dari backend adalah indeks 0-4 ke daftar ini (Revisi SRS, collection promotions).
// Tiga warna pertama sama dengan slide awal sebelumnya; dua terakhir dari warna cover gunung.
const SLIDE_PALETTE = [
  ['#24473A', '#142822'],
  ['#2E5A44', '#12271D'],
  ['#3B6350', '#16281F'],
  ['#4A5A3E', '#1A2314'],
  ['#5A7A8C', '#1F343E'],
]

const FOCUS = { left: 'left center', center: 'center', right: 'right center' }

function textBackground(s) {
  const [from, to] = SLIDE_PALETTE[s.bg] ?? SLIDE_PALETTE[0]
  const gradient = `linear-gradient(160deg, ${from} 0%, ${to} 78%)`
  if (!s.image) return gradient
  // gambar latar opsional: diberi lapisan warna palet supaya teks tetap terbaca
  return `linear-gradient(160deg, ${from}E6 0%, ${to}B3 78%), ${FOCUS[s.focus] ?? 'center'} / cover no-repeat url("${s.image}")`
}

// Tautan slide: rute internal lewat router; tautan sponsor (https) dibuka di tab baru.
// Klik dicatat tanpa menunggu hasilnya, supaya perpindahan halaman tidak tertahan.
function SlideLink({ slide, active, className, children, label }) {
  const common = {
    tabIndex: active ? 0 : -1,
    className,
    'aria-label': label,
    onClick: () => trackPromotionClick(slide.id),
  }
  if (slide.external) {
    return (
      <a href={slide.to} target="_blank" rel="noopener noreferrer sponsored" {...common}>
        {children}
      </a>
    )
  }
  return (
    <Link to={slide.to} {...common}>
      {children}
    </Link>
  )
}

function TextSlide({ s, active }) {
  return (
    <div
      className="absolute inset-0 px-[22px] py-[26px] text-[#F3F1EA] md:px-12 md:py-[42px]"
      style={{ background: textBackground(s) }}
    >
      {!s.image && (
        <div
          className="absolute -bottom-10 -right-[30px] size-[150px] rounded-full opacity-35 blur-[6px] md:-bottom-[60px] md:-right-10 md:size-[300px] md:blur-lg"
          style={{ background: 'conic-gradient(from 210deg, #7FB069, transparent 40%)' }}
        />
      )}
      {/* judul maksimal 70 karakter (SRS) dibatasi 2 baris, supaya tombol tidak terdorong keluar bingkai */}
      <div className="relative flex h-full flex-col items-start">
        {(s.eyebrow || s.type === 'sponsor') && (
          <p className="mb-2 flex items-center gap-2 text-[12.5px] text-[#B9CDC1] md:mb-3 md:text-[13px]">
            {s.eyebrow}
            {s.type === 'sponsor' && (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#F3F1EA] md:text-[11px]">
                Sponsor
              </span>
            )}
          </p>
        )}
        <h1 className="line-clamp-2 max-w-[320px] font-heading text-[20px] font-bold leading-[1.28] md:max-w-[560px] md:text-[32px] md:leading-[1.2]">
          {s.title}
        </h1>
        <SlideLink
          slide={s}
          active={active}
          className="mt-auto inline-flex items-center gap-1.5 rounded-full bg-leaf px-4 py-[9px] text-[13.5px] font-semibold text-[#12210F] md:px-[22px] md:py-[11px] md:text-sm"
        >
          {s.cta}
          <ArrowRight size={15} />
        </SlideLink>
      </div>
    </div>
  )
}

// Mode image: seluruh slide adalah gambar buatan sendiri (desktop dan mobile), seluruhnya bisa diklik
function ImageSlide({ s, active }) {
  return (
    <SlideLink slide={s} active={active} label={s.alt} className="absolute inset-0 block">
      <picture>
        <source media="(min-width: 768px)" srcSet={s.imageDesktop} />
        <img src={s.imageMobile} alt={s.alt ?? ''} className="size-full object-cover" />
      </picture>
      {s.type === 'sponsor' && (
        <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2 py-0.5 text-[10.5px] font-semibold text-white md:text-[11px]">
          Sponsor
        </span>
      )}
    </SlideLink>
  )
}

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
          {s.mode === 'image' ? <ImageSlide s={s} active={i === index} /> : <TextSlide s={s} active={i === index} />}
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

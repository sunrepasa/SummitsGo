import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, Monitor, Smartphone } from 'lucide-react'
import { trackPromotionClick } from '../../api/mountain'
import { mobileTitleSize, textBackground } from '../../utils/heroSlides'

// Kelas tiap bagian slide. r = responsif (beranda: HP lalu md: desktop); m dan d = dipaksa HP / desktop
// untuk pratinjau admin. Ditulis utuh (bukan dirakit) supaya terbaca oleh Tailwind.
const C = {
  text: {
    r: 'px-[22px] py-[26px] md:px-12 md:py-[42px]',
    m: 'px-[22px] py-[26px]',
    d: 'px-12 py-[42px]',
  },
  glow: {
    r: '-bottom-10 -right-[30px] size-[150px] blur-[6px] md:-bottom-[60px] md:-right-10 md:size-[300px] md:blur-lg',
    m: '-bottom-10 -right-[30px] size-[150px] blur-[6px]',
    d: '-bottom-[60px] -right-10 size-[300px] blur-lg',
  },
  content: {
    r: 'relative flex flex-col items-start md:h-full',
    m: 'relative flex flex-col items-start',
    d: 'relative flex h-full flex-col items-start',
  },
  eyebrow: {
    r: 'mb-[10px] text-[12.5px] md:mb-3 md:text-[13px]',
    m: 'mb-[10px] text-[12.5px]',
    d: 'mb-3 text-[13px]',
  },
  badge: { r: 'text-[10.5px] md:text-[11px]', m: 'text-[10.5px]', d: 'text-[11px]' },
  // judul HP selebar penuh, maks. 3 baris, ukuran mengikuti panjangnya; desktop 2 baris
  title: {
    r: {
      lg: 'line-clamp-3 text-[23px] leading-[1.28] md:line-clamp-2 md:max-w-[560px] md:text-[32px] md:leading-[1.2]',
      md: 'line-clamp-3 text-[20px] leading-[1.3] md:line-clamp-2 md:max-w-[560px] md:text-[32px] md:leading-[1.2]',
      sm: 'line-clamp-3 text-[18px] leading-[1.3] md:line-clamp-2 md:max-w-[560px] md:text-[32px] md:leading-[1.2]',
    },
    m: {
      lg: 'line-clamp-3 text-[23px] leading-[1.28]',
      md: 'line-clamp-3 text-[20px] leading-[1.3]',
      sm: 'line-clamp-3 text-[18px] leading-[1.3]',
    },
    d: 'line-clamp-2 max-w-[560px] text-[32px] leading-[1.2]',
  },
  // HP: tombol 16 px di bawah judul; desktop: menempel di bawah bingkai
  cta: {
    r: 'mt-4 px-4 py-[9px] text-[13.5px] md:mt-auto md:px-[22px] md:py-[11px] md:text-sm',
    m: 'mt-4 px-4 py-[9px] text-[13.5px]',
    d: 'mt-auto px-[22px] py-[11px] text-sm',
  },
  sponsor: { r: 'text-[10.5px] md:text-[11px]', m: 'text-[10.5px]', d: 'text-[11px]' },
}
const pick = (part, device) => part[device ?? 'r']
const MOBILE_CONTENT_MAX = 140

// Tautan slide: rute internal lewat router; tautan sponsor (https) dibuka di tab baru.
// Klik dicatat tanpa menunggu hasilnya. Di pratinjau admin (preview) tautan tidak aktif.
function SlideLink({ slide, active, preview, className, children, label }) {
  if (preview) return <span className={className}>{children}</span>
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

function TextSlide({ s, active, device, preview, onFit }) {
  const contentRef = useRef(null)
  const titleRef = useRef(null)
  const size = mobileTitleSize(s.title).key
  const titleClass = device === 'd' ? C.title.d : pick(C.title, device)[size]

  // pratinjau HP: laporkan apakah isi muat di bingkai 172 px. Isi (mulai 26 px dari atas) boleh setinggi
  // 140 px dan judul tidak boleh terpotong oleh batas 3 baris.
  useLayoutEffect(() => {
    if (!onFit) return
    const title = titleRef.current
    onFit(contentRef.current.offsetHeight <= MOBILE_CONTENT_MAX && title.scrollHeight <= title.clientHeight + 1)
  })

  return (
    <div className={`absolute inset-0 text-[#F3F1EA] ${pick(C.text, device)}`} style={{ background: textBackground(s) }}>
      {!s.image && (
        <div
          className={`absolute rounded-full opacity-35 ${pick(C.glow, device)}`}
          style={{ background: 'conic-gradient(from 210deg, #7FB069, transparent 40%)' }}
        />
      )}
      <div ref={contentRef} className={pick(C.content, device)}>
        {(s.eyebrow || s.type === 'sponsor') && (
          <p className={`flex shrink-0 items-center gap-2 text-[#B9CDC1] ${pick(C.eyebrow, device)}`}>
            {s.eyebrow}
            {s.type === 'sponsor' && (
              <span className={`rounded-full bg-white/15 px-2 py-0.5 font-semibold text-[#F3F1EA] ${pick(C.badge, device)}`}>Sponsor</span>
            )}
          </p>
        )}
        <h1 ref={titleRef} className={`font-heading font-bold ${titleClass}`}>
          {s.title || (preview ? 'Judul slide' : '')}
        </h1>
        <SlideLink
          slide={s}
          active={active}
          preview={preview}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-leaf font-semibold text-[#12210F] ${pick(C.cta, device)}`}
        >
          {s.cta || (preview ? 'Tombol' : '')}
          {s.external ? <ExternalLink size={15} /> : <ArrowRight size={15} />}
        </SlideLink>
      </div>
    </div>
  )
}

// Mode image: seluruh slide adalah gambar buatan sendiri (desktop dan HP), seluruhnya bisa diklik
function ImageSlide({ s, active, device, preview }) {
  const sponsor = s.type === 'sponsor' && (
    <span className={`absolute right-3 top-3 rounded-full bg-black/45 px-2 py-0.5 font-semibold text-white ${pick(C.sponsor, device)}`}>
      Sponsor
    </span>
  )
  if (device) {
    const src = device === 'd' ? s.imageDesktop : s.imageMobile
    const Icon = device === 'd' ? Monitor : Smartphone
    return (
      <div className="absolute inset-0">
        {src ? (
          <img src={src} alt={s.alt ?? ''} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-[#DDE4D9] text-[15px] text-mute">
            <Icon size={28} />
            Gambar {device === 'd' ? 'desktop' : 'HP'} belum diunggah
          </div>
        )}
        {sponsor}
      </div>
    )
  }
  return (
    <SlideLink slide={s} active={active} preview={preview} label={s.alt} className="absolute inset-0 block">
      <picture>
        <source media="(min-width: 768px)" srcSet={s.imageDesktop} />
        <img src={s.imageMobile} alt={s.alt ?? ''} className="size-full object-cover" />
      </picture>
      {sponsor}
    </SlideLink>
  )
}

// Satu slide carousel. device: undefined = beranda (responsif), 'm' / 'd' = pratinjau admin ukuran HP / desktop.
// onFit(muat) hanya untuk pratinjau mode text.
export default function HeroSlide({ slide, active = true, device, preview = false, onFit }) {
  return slide.mode === 'image' ? (
    <ImageSlide s={slide} active={active} device={device} preview={preview} />
  ) : (
    <TextSlide s={slide} active={active} device={device} preview={preview} onFit={onFit} />
  )
}

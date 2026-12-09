import { useState } from 'react'
import { CalendarDays, ExternalLink, GripVertical, Link2, TriangleAlert } from 'lucide-react'
import SlidePreview from './SlidePreview'
import { STATUS, TYPES, periodLabel, slideName, targetLabel } from './promoFormat'

// Kartu satu slide: pratinjau HP, pegangan urutan, status, jenis, jadwal, tujuan.
// grip = props untuk tombol pegangan (seret / panah atas-bawah) dari halaman.
export default function PromotionCard({ slide, index, mountains, active, dragging, onOpen, grip, menu, style, cardRef }) {
  const [fits, setFits] = useState(true)
  const st = STATUS[slide.status]
  const ty = TYPES[slide.type]
  const dim = slide.status !== 'live'
  return (
    <div
      ref={cardRef}
      style={style}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && onOpen()}
      className={`cursor-pointer rounded-2xl border bg-paper p-2.5 text-left ${active ? 'border-pine ring-1 ring-pine' : 'border-line'} ${
        dragging ? 'relative z-20 shadow-xl' : 'transition-transform duration-150'
      }`}
    >
      <div className={dim ? 'opacity-60' : ''}>
        <SlidePreview slide={slide} device="m" onFit={setFits} />
      </div>
      <div className="flex items-start gap-2 px-1 pt-2.5">
        <div className="flex flex-col items-center">
          <button
            type="button"
            {...grip}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Urutan ${index + 1}. Tahan lalu seret, atau tekan panah atas/bawah`}
            title="Tahan lalu seret untuk mengubah urutan"
            className="flex size-8 touch-none cursor-grab items-center justify-center rounded-lg text-mute hover:bg-stone active:cursor-grabbing"
          >
            <GripVertical size={18} />
          </button>
          <span className="text-[11px] font-semibold text-mute">{index + 1}</span>
        </div>
        <div className="min-w-0 flex-1">
          <b className="line-clamp-2 font-heading text-[13.5px] leading-snug">{slideName(slide)}</b>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${st.cls}`}>{st.label}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${ty.cls}`}>{ty.label}</span>
            <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10.5px] font-semibold text-[#4A5850]">
              {slide.mode === 'text' ? 'Isi teks' : 'Gambar sendiri'}
            </span>
            {slide.mode === 'text' && !fits && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warnbg px-2 py-0.5 text-[10.5px] font-semibold text-warn">
                <TriangleAlert size={11} />
                Tombol terpotong di HP
              </span>
            )}
          </div>
          <small className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-mute">
            <CalendarDays size={13} />
            {periodLabel(slide)}
          </small>
          <small className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-mute">
            {slide.external ? <ExternalLink size={13} /> : <Link2 size={13} />}
            <span className="truncate">{targetLabel(slide, mountains)}</span>
          </small>
        </div>
        {menu}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'

const ZOOM = 2.5
const SWIPE_PX = 50

// Penampil foto layar penuh. photos: [{ id, url, alt? }], index: foto pertama yang dibuka.
// Geser kiri/kanan (sentuh) atau panah keyboard untuk pindah foto; ketuk dua kali / klik untuk memperbesar,
// lalu seret untuk melihat bagian lain. Esc, tombol X, atau klik latar untuk menutup.
export default function PhotoViewer({ photos, index: startIndex = 0, onClose }) {
  const [index, setIndex] = useState(startIndex)
  const [zoom, setZoom] = useState(null) // null = ukuran pas layar; { x, y } = titik yang diperbesar (persen)
  const [loaded, setLoaded] = useState({})
  const [dragging, setDragging] = useState(false)
  const pointer = useRef(null)
  const lastTap = useRef(0)
  const closeRef = useRef(null)
  const count = photos.length
  const photo = photos[index]

  const go = useCallback(
    (step) => {
      if (count < 2) return
      setZoom(null)
      setIndex((i) => (i + step + count) % count)
    },
    [count],
  )

  // kunci gulir halaman di belakang, kembalikan fokus ke elemen sebelumnya saat ditutup
  useEffect(() => {
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose])

  // muat dulu foto sebelum dan sesudahnya supaya pindah foto terasa instan
  useEffect(() => {
    for (const step of [1, -1]) {
      const next = photos[(index + step + count) % count]
      if (next?.url) new Image().src = next.url
    }
  }, [index, photos, count])

  const zoomAt = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setZoom((z) => (z ? null : { x, y }))
  }

  const onPointerDown = (e) => {
    pointer.current = { x: e.clientX, y: e.clientY, zoom, moved: false }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e) => {
    const p = pointer.current
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) p.moved = true
    // saat diperbesar, seret = geser bagian foto yang terlihat
    if (p.zoom) {
      const rect = e.currentTarget.getBoundingClientRect()
      const clamp = (v) => Math.min(100, Math.max(0, v))
      setZoom({ x: clamp(p.zoom.x - (dx / rect.width) * 100 / (ZOOM - 1)), y: clamp(p.zoom.y - (dy / rect.height) * 100 / (ZOOM - 1)) })
    }
  }

  const onPointerUp = (e) => {
    const p = pointer.current
    pointer.current = null
    setDragging(false)
    if (!p) return
    const dx = e.clientX - p.x
    if (!p.zoom && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
      go(dx < 0 ? 1 : -1)
      return
    }
    if (p.moved) return
    // sentuh: ketuk dua kali untuk memperbesar; mouse: sekali klik
    if (e.pointerType === 'mouse') return zoomAt(e)
    const now = Date.now()
    if (now - lastTap.current < 300) {
      lastTap.current = 0
      zoomAt(e)
    } else {
      lastTap.current = now
    }
  }

  const iconBtn =
    'flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white'

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Penampil foto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[90] flex flex-col bg-[rgba(8,14,11,.94)] text-white"
    >
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(14px,env(safe-area-inset-top))]">
        <span className="text-[13px] font-semibold tabular-nums text-white/80">{count > 1 ? `${index + 1} / ${count}` : ''}</span>
        <div className="flex gap-2">
          <button type="button" className={iconBtn} onClick={() => setZoom((z) => (z ? null : { x: 50, y: 50 }))} aria-label={zoom ? 'Perkecil' : 'Perbesar'}>
            {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          </button>
          <button ref={closeRef} type="button" className={iconBtn} onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>
      </div>

      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.img
            key={photo.id ?? index}
            src={photo.url}
            alt={photo.alt ?? `Foto ${index + 1}`}
            draggable={false}
            initial={{ opacity: 0 }}
            animate={{ opacity: loaded[photo.url] ? 1 : 0.4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onLoad={() => setLoaded((l) => ({ ...l, [photo.url]: true }))}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              pointer.current = null
              setDragging(false)
            }}
            style={{
              transform: zoom ? `scale(${ZOOM})` : 'scale(1)',
              transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : '50% 50%',
              transition: dragging && zoom ? 'none' : 'transform .25s ease',
              cursor: zoom ? 'grab' : 'zoom-in',
            }}
            className="absolute inset-0 m-auto max-h-full max-w-full touch-none select-none object-contain px-0 md:px-16"
          />
        </AnimatePresence>
        {!loaded[photo.url] && (
          <span className="pointer-events-none absolute left-1/2 top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-2 border-white/70 border-r-transparent" />
        )}

        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Foto sebelumnya" className={`${iconBtn} absolute left-3 top-1/2 hidden -translate-y-1/2 md:flex`}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Foto berikutnya" className={`${iconBtn} absolute right-3 top-1/2 hidden -translate-y-1/2 md:flex`}>
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>

      <p className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 text-center text-[11.5px] text-white/55">
        {zoom ? 'Seret untuk melihat bagian lain' : count > 1 ? 'Geser untuk foto lain · ketuk dua kali untuk memperbesar' : 'Ketuk dua kali untuk memperbesar'}
      </p>
    </motion.div>,
    document.body,
  )
}

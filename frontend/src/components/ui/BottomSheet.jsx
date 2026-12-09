import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useDragControls } from 'motion/react'
import { X } from 'lucide-react'
import { useMediaQuery } from '../../hooks/useMediaQuery'

// di HP: geser ke bawah lebih dari ini (atau lempar cukup cepat) untuk menutup
const CLOSE_OFFSET = 110
const CLOSE_VELOCITY = 600

export default function BottomSheet({ open, onClose, title, titleAddon, children, footer, modal = false, closeOnEscape = true }) {
  const panelRef = useRef(null)
  const wide = useMediaQuery('(min-width: 768px)')
  const centered = modal && wide // desktop: dialog di tengah; selain itu sheet dari bawah
  const drag = useDragControls()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && closeOnEscape) onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose, closeOnEscape])

  // efek terpisah dari yang di atas: onClose sering berganti identitas tiap render,
  // dan fokus tidak boleh direbut ulang setiap kali itu terjadi
  useEffect(() => {
    if (open) panelRef.current?.focus()
  }, [open])

  if (!open) return null

  // lewat portal karena TopBar sticky membentuk stacking context sendiri,
  // tanpa portal sheet bisa tertutup BottomNav
  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end ${
        modal ? 'md:items-center md:justify-center md:p-6' : 'md:hidden'
      }`}
    >
      <div className="absolute inset-0 animate-fade-in bg-[rgba(10,20,15,.45)]" onClick={onClose} />

      <motion.div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={centered ? { opacity: 0, scale: 0.95 } : { y: '100%' }}
        animate={centered ? { opacity: 1, scale: 1, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        // sheet bisa ditarik lewat pegangan/judul (bukan isi, supaya isi tetap bisa digulir)
        drag={centered ? false : 'y'}
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.9 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) onClose()
        }}
        className={`relative flex max-h-[85vh] w-full flex-col rounded-t-[22px] bg-paper outline-none ${
          modal ? 'md:max-h-[90vh] md:max-w-[480px] md:rounded-[20px]' : ''
        }`}
      >
        <div
          onPointerDown={(e) => !centered && drag.start(e)}
          className="flex cursor-grab touch-none justify-center pb-1 pt-2.5 active:cursor-grabbing md:hidden"
        >
          <div className="h-1 w-10 rounded-full bg-line" />
        </div>

        <header
          onPointerDown={(e) => !centered && !e.target.closest('button') && drag.start(e)}
          className="flex touch-none items-center justify-between px-5 pb-2 pt-1 md:touch-auto md:px-6 md:pb-3 md:pt-6"
        >
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="font-heading text-[17px] font-bold">{title}</h2>
            {titleAddon}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex size-8 items-center justify-center rounded-full bg-stone text-mute"
          >
            <X size={16} />
          </button>
        </header>

        <div className="overflow-y-auto px-5 py-2 md:px-6">{children}</div>

        {footer && (
          <div className="border-t border-line px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-6">
            {footer}
          </div>
        )}
      </motion.div>
    </div>,
    document.body,
  )
}
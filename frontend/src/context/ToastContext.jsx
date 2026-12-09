import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, X } from 'lucide-react'

const ToastContext = createContext(null)
const DURATION_MS = 3500
const MAX_VISIBLE = 3

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast.id, onDismiss])

  const isError = toast.type === 'error'

  // masuk: naik + memudar (spring); keluar: memudar + mengecil (ease-in, cepat);
  // toast lain bergeser halus mengisi tempatnya (layout). Bisa digeser ke samping untuk ditutup.
  return (
    <motion.div
      layout
      role="status"
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15, ease: [0.55, 0, 1, 0.45] } }}
      drag="x"
      dragSnapToOrigin
      dragElastic={0.6}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 80 || Math.abs(info.velocity.x) > 500) onDismiss(toast.id)
      }}
      className={`pointer-events-auto flex w-full max-w-[360px] cursor-grab touch-pan-y items-center gap-2.5 rounded-xl px-3.5 py-3 text-[12.5px] font-medium text-white shadow-lg active:cursor-grabbing ${
        isError ? 'bg-warn' : 'bg-pine'
      }`}
    >
      <motion.span
        initial={{ scale: 0.4, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 18, delay: 0.05 }}
        className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
          isError ? 'bg-white/25' : 'bg-leaf text-[#12210F]'
        }`}
      >
        {isError ? <X size={12} strokeWidth={3} /> : <Check size={12} strokeWidth={3} />}
      </motion.span>
      {toast.message}
    </motion.div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback((message, type) => {
    nextId.current += 1
    const toast = { id: nextId.current, message, type }
    setToasts((list) => [...list, toast].slice(-MAX_VISIBLE))
  }, [])

  const api = useMemo(
    () => ({
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-[90px] z-[70] flex flex-col items-center gap-2 px-5 md:inset-x-auto md:bottom-auto md:right-6 md:top-[84px] md:items-end md:px-0"
        >
          <AnimatePresence initial={false}>
            {toasts.map((t) => (
              <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hook dan provider sengaja satu file
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast harus dipakai di dalam ToastProvider')
  return ctx
}
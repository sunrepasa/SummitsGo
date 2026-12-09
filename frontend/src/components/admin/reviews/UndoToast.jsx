import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export const UNDO_MS = 5000

// Toast dengan tombol Urungkan selama 5 detik (mockup Moderasi Review). key dari pemanggil
// diganti setiap keputusan baru supaya hitung mundurnya mulai ulang.
export default function UndoToast({ message, onUndo, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, UNDO_MS)
    return () => clearTimeout(t)
  }, [onDone])

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[90px] z-[70] flex justify-center px-5 lg:bottom-6">
      <div role="status" className="pointer-events-auto relative w-full max-w-[420px] animate-toast-in overflow-hidden rounded-xl bg-pine-deep text-white shadow-lg">
        <div className="flex items-center gap-3 px-3.5 py-3 text-[12.5px]">
          <span className="flex-1 leading-snug">{message}</span>
          <button type="button" onClick={onUndo} className="shrink-0 text-[12.5px] font-bold text-leaf">
            Urungkan
          </button>
        </div>
        <i className="absolute bottom-0 left-0 h-[3px] w-full origin-left animate-[undo-bar_5s_linear_forwards] bg-leaf" />
      </div>
    </div>,
    document.body,
  )
}

import { AnimatePresence, motion } from 'motion/react'
import CheckMark from './CheckMark'

const swap = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.12, ease: [0.55, 0, 1, 0.45] } },
}

// Isi tombol yang berganti halus: label → spinner + "Menyimpan..." → centang + "Tersimpan".
// done (opsional) = sesaat setelah berhasil; pemanggil yang mengatur kapan kembali ke label biasa.
export default function BusyLabel({ busy, done = false, busyText = 'Menyimpan...', doneText = 'Tersimpan', children }) {
  const state = busy ? 'busy' : done ? 'done' : 'idle'
  return (
    <span className="relative inline-grid place-items-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={state} {...swap} className="inline-flex items-center justify-center gap-2">
          {state === 'busy' && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />}
          {state === 'done' && <CheckMark size={14} />}
          {state === 'busy' ? busyText : state === 'done' ? doneText : children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

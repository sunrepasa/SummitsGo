import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUUpLeftIcon, CaretLeftIcon, MountainsIcon } from '@phosphor-icons/react'

const KEY = 'summitsgo_admin_pill_min'
const ease = [0.22, 1, 0.36, 1]

// Kapsul melayang "Mode Admin" saat Admin melihat situs pengunjung. Menggantikan strip di atas halaman:
// tidak memakan ruang, tidak menutupi header, dan bisa diciutkan menjadi tombol bulat kecil
// (pilihan diciutkan diingat selama sesi). Di mobile duduk di atas nav bawah.
export default function AdminReturnPill({ aboveNav }) {
  const [min, setMin] = useState(() => sessionStorage.getItem(KEY) === '1')
  const toggle = (next) => {
    setMin(next)
    if (next) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease, delay: 0.15 }}
      className={`vt-nav-strip fixed z-30 md:bottom-6 md:left-6 md:right-auto ${aboveNav ? 'bottom-[88px] right-3' : 'bottom-4 right-3'}`}
    >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        style={{ borderRadius: 999 }}
        className="relative flex items-center overflow-hidden bg-pine-deep p-1.5 text-white shadow-[0_14px_34px_rgba(20,40,34,.32)] ring-1 ring-white/10"
      >
        {/* punggungan gunung samar di dasar kapsul */}
        <svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3 w-full opacity-[.18]">
          <path d="M0 20L0 13L22 6L38 11L60 2L84 10L104 5L128 12L150 3L172 9L200 4L200 20Z" fill="#A6DC8A" />
        </svg>

        <AnimatePresence initial={false} mode="popLayout">
          {min ? (
            <motion.button
              key="min"
              type="button"
              onClick={() => toggle(false)}
              aria-label="Tampilkan pintasan Mode Admin"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12, ease: 'easeIn' } }}
              className="relative flex size-10 items-center justify-center rounded-full bg-leaf/15 text-leaf hover:bg-leaf/25"
            >
              <MountainsIcon size={20} weight="duotone" />
              <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-leaf ring-2 ring-pine-deep" />
            </motion.button>
          ) : (
            <motion.div
              key="full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.08 } }}
              exit={{ opacity: 0, transition: { duration: 0.1, ease: 'easeIn' } }}
              className="relative flex items-center gap-2"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-leaf/15 text-leaf">
                <MountainsIcon size={20} weight="duotone" />
              </span>
              <span className="hidden pr-1 leading-tight sm:block">
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                  <span className="relative flex size-1.5">
                    <span className="absolute inset-0 animate-ping rounded-full bg-leaf opacity-60" />
                    <span className="relative size-1.5 rounded-full bg-leaf" />
                  </span>
                  Mode Admin
                </span>
                <span className="block text-[11px] text-[#A9C2B4]">Kamu melihat situs pengunjung</span>
              </span>
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-leaf px-3.5 py-2 text-[12.5px] font-semibold text-pine-deep transition-colors hover:bg-[#93C47C]"
              >
                <ArrowUUpLeftIcon size={15} weight="bold" />
                <span>
                  <span className="sm:hidden">Admin</span>
                  <span className="hidden sm:inline">Kembali ke Panel</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => toggle(true)}
                aria-label="Ciutkan pintasan Mode Admin"
                className="flex size-8 items-center justify-center rounded-full text-[#A9C2B4] hover:bg-white/10 hover:text-white"
              >
                <CaretLeftIcon size={14} weight="bold" className="max-md:rotate-180" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

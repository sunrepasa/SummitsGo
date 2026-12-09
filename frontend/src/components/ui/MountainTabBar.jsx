import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { haptic } from '../../utils/haptic'

const isActive = (pathname, { to, end }) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`))

// Siluet gunung penanda tab aktif: badan gelap dengan puncak bersalju. Lebarnya sedikit melebihi tab
// supaya kakinya landai ke tab tetangga (dipotong rapi oleh sudut bar di tab paling pinggir).
function Peak() {
  return (
    <svg
      viewBox="0 0 120 66"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-y-0 -left-5 h-full w-[calc(100%+40px)]"
    >
      <defs>
        <linearGradient id="peak-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2C5442" />
          <stop offset="1" stopColor="#142822" />
        </linearGradient>
      </defs>
      {/* badan gunung: kaki landai, lereng curam, puncak membulat */}
      <path d="M0 66C20 66 27 59 35 46C43 32 48 13 55.5 6.5Q60 2.5 64.5 6.5C72 13 77 32 85 46C93 59 100 66 120 66Z" fill="url(#peak-body)" />
      {/* punggungan samar di lereng kanan */}
      <path d="M64.5 6.5C70 12 72 22 77 30" stroke="#3B6A52" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity=".7" />
      {/* salju di puncak */}
      <path
        d="M49 17C52 12 54 8.5 55.5 6.5Q60 2.5 64.5 6.5C66 8.5 68 12 71 17C68.5 15 66.5 18.5 63.5 15.5C61 19 58.5 16 56 18.5C53.5 16 51.5 18.5 49 17Z"
        fill="#EAF3E4"
      />
    </svg>
  )
}

// Nav bawah mobile bergaya gunung: bar melayang, dan gunung penanda bergeser (spring) ke tab yang dipilih
// lalu "tumbuh" di posisi barunya. Hanya transform yang dianimasikan.
// items: [{ to, label, end?, icon: (active) => ReactNode, badge? }]
export default function MountainTabBar({ items, label, className = '' }) {
  const { pathname } = useLocation()
  const active = items.findIndex((it) => isActive(pathname, it))
  const n = items.length

  return (
    <nav
      aria-label={label}
      className={`vt-nav-bottom fixed inset-x-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-20 ${className}`}
    >
      <div className="relative h-[66px] overflow-hidden rounded-[24px] bg-paper shadow-[0_12px_30px_rgba(20,40,34,.18)] ring-1 ring-black/5">
        {/* cahaya lengkung di atas bar, seperti langit di balik punggungan */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(140%_75%_at_50%_-12%,rgba(127,176,105,.16),transparent_60%)]" />
        {/* barisan bukit jauh, sangat samar */}
        <svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-5 w-full opacity-[.07]">
          <path d="M0 24L0 16L30 8L55 14L90 4L120 13L150 9L185 16L220 6L255 12L290 3L325 13L355 8L400 15L400 24Z" fill="#1F3A2E" />
        </svg>

        {active >= 0 && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0"
            style={{ width: `${100 / n}%` }}
            initial={false}
            animate={{ x: `${active * 100}%` }}
            transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }}
          >
            {/* dipasang ulang tiap pindah tab: gunung tumbuh dari bawah di posisi baru */}
            <motion.div
              key={active}
              className="absolute inset-0 origin-bottom"
              initial={{ scaleY: 0.55, opacity: 0.6 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.06 }}
            >
              <Peak />
            </motion.div>
          </motion.div>
        )}

        <div className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {items.map((it, i) => {
            const on = i === active
            return (
              <Link
                key={it.to}
                to={it.to}
                aria-current={on ? 'page' : undefined}
                aria-label={it.label}
                onClick={() => !on && haptic()}
                className="relative flex min-h-11 flex-col items-center justify-center gap-[3px] pt-2"
              >
                <span
                  className={`relative transition-[transform,color] duration-[250ms] ease-[cubic-bezier(.22,1,.36,1)] ${
                    on ? 'translate-y-[3px] scale-110 text-white delay-75' : 'text-mute'
                  }`}
                >
                  {it.icon(on)}
                  {it.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 rounded-full border-2 border-paper bg-warn px-[5px] text-[9.5px] font-bold leading-[14px] text-white">
                      {it.badge > 99 ? '99+' : it.badge}
                    </span>
                  )}
                </span>
                <span
                  className={`max-w-full truncate px-1 text-[10px] leading-tight transition-colors duration-[250ms] ${
                    on ? 'translate-y-[3px] font-semibold text-[#DCEBD3]' : 'font-medium text-mute'
                  }`}
                >
                  {it.label}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

import { useRef, useState } from 'react'
import { MoreHorizontal, MoreVertical } from 'lucide-react'
import BottomSheet from '../ui/BottomSheet'
import { useDismiss } from '../../hooks/useDismiss'
import { useIsDesktop } from '../../hooks/useMediaQuery'

const TONE = { warn: 'text-warn', amber: 'text-amber' }

// Menu aksi ⋯ untuk kartu/baris admin: dropdown di desktop, bottom sheet di mobile (mockup).
// items: [{ icon, label, tone?, onClick }]; header = isi kepala sheet di mobile (opsional)
export default function ActionMenu({ items, label = 'Aksi', header, vertical }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const desktop = useIsDesktop()
  useDismiss(ref, open && desktop, () => setOpen(false))
  const Icon = vertical ? MoreVertical : MoreHorizontal

  const pick = (item) => {
    setOpen(false)
    item.onClick()
  }

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex size-8 items-center justify-center rounded-lg text-mute hover:bg-stone ${open ? 'bg-stone text-ink' : ''}`}
      >
        <Icon size={18} />
      </button>
      {open && desktop && (
        <div className="absolute right-0 top-9 z-20 w-[230px] overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => pick(item)}
              className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-stone ${TONE[item.tone] ?? ''}`}
            >
              <item.icon size={16} className={item.tone ? '' : 'text-mute'} />
              {item.label}
            </button>
          ))}
        </div>
      )}
      {!desktop && (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={header ? 'Pilih aksi' : label}>
          {header && <div className="mb-1 border-b border-line pb-3">{header}</div>}
          <div className="pb-3">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => pick(item)}
                className={`flex w-full items-center gap-3 border-b border-line py-3.5 text-left text-[13.5px] font-medium last:border-b-0 ${TONE[item.tone] ?? ''}`}
              >
                <item.icon size={18} className={item.tone ? '' : 'text-mute'} />
                {item.label}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
    </div>
  )
}

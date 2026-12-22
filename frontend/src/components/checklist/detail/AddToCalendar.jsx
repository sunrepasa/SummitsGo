import { useCallback, useRef, useState } from 'react'
import { CalendarPlus, Download, ExternalLink } from 'lucide-react'
import { useDismiss } from '../../../hooks/useDismiss'
import { useToast } from '../../../context/ToastContext'
import { buildIcs, checklistEvent, downloadIcs, googleCalendarUrl } from '../../../utils/calendar'
import { todayIso } from '../../../utils/date'

// Tombol "Tambah ke Kalender" untuk checklist yang punya tanggal rencana (hari ini atau nanti).
// Dua pilihan: file .ics untuk aplikasi Kalender di HP (lengkap dengan alarm H-3 dan H-1),
// atau langsung ke Google Calendar.
export default function AddToCalendar({ checklist, compact = false }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const toast = useToast()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  if (!checklist.plannedDate || checklist.plannedDate < todayIso()) return null
  const event = checklistEvent(checklist)

  const saveIcs = () => {
    downloadIcs(`pendakian-${checklist.mountain.name}-${checklist.plannedDate}.ics`.replace(/\s+/g, '-').toLowerCase(), buildIcs(event))
    toast.success('File kalender diunduh. Buka file itu untuk menyimpannya di kalender HP.')
    close()
  }

  const item =
    'flex w-full items-start gap-2.5 rounded-[10px] px-3 py-2.5 text-left hover:bg-stone focus-visible:bg-stone focus-visible:outline-none'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={
          compact
            ? 'flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-[5px] text-[11px] font-semibold text-pine-deep'
            : 'flex items-center gap-1.5 rounded-xl border border-line bg-paper px-3.5 py-2 text-[13px] font-semibold text-pine-deep hover:bg-stone'
        }
      >
        <CalendarPlus size={compact ? 12 : 14} />
        {compact ? 'Kalender' : 'Tambah ke Kalender'}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1.5 w-[260px] rounded-[14px] border border-line bg-paper p-1.5 shadow-lg"
        >
          <button type="button" role="menuitem" onClick={saveIcs} className={item}>
            <Download size={15} className="mt-0.5 shrink-0 text-pine" />
            <span>
              <span className="block text-[13px] font-semibold text-ink">Kalender HP (.ics)</span>
              <span className="block text-[11.5px] leading-snug text-mute">Android, iPhone, Outlook. Alarm H-3 dan H-1 pukul 09.00</span>
            </span>
          </button>
          <a
            role="menuitem"
            href={googleCalendarUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            className={item}
          >
            <ExternalLink size={15} className="mt-0.5 shrink-0 text-pine" />
            <span>
              <span className="block text-[13px] font-semibold text-ink">Google Calendar</span>
              <span className="block text-[11.5px] leading-snug text-mute">Buka di tab baru lalu tekan Simpan</span>
            </span>
          </a>
        </div>
      )}
    </div>
  )
}

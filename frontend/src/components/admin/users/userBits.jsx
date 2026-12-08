import { TriangleAlert } from 'lucide-react'
import { initialsOf } from '../../../utils/initials'

export const StatusChip = ({ status }) =>
  status === 'disabled' ? (
    <span className="rounded-full border border-[#F0D3BD] bg-warnbg px-[9px] py-[3px] text-[10.5px] font-semibold text-warn">Nonaktif</span>
  ) : (
    <span className="rounded-full border border-[#CFE0CC] bg-[#E3EEE6] px-[9px] py-[3px] text-[10.5px] font-semibold text-pine-deep">Aktif</span>
  )

export const WarningChip = ({ count, short }) =>
  count > 0 ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#EEDB9F] bg-amberbg px-[9px] py-[3px] text-[10.5px] font-semibold text-amber">
      <TriangleAlert size={11} />
      {short ? count : `${count} peringatan`}
    </span>
  ) : null

export const UserAvatar = ({ name, size = 38, dim }) => (
  <span
    className={`flex shrink-0 items-center justify-center rounded-full bg-[#E3EEE6] font-heading font-bold text-pine ${dim ? 'opacity-55' : ''}`}
    style={{ width: size, height: size, fontSize: size * 0.36 }}
  >
    {initialsOf(name)}
  </span>
)

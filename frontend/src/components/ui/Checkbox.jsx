import CheckMark from './CheckMark'
import { haptic } from '../../utils/haptic'

export default function Checkbox({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-[9px] py-[5px] text-[12.5px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          if (e.target.checked) haptic()
          onChange(e.target.checked)
        }}
        className="peer sr-only"
      />
      <span
        className={`flex size-[17px] items-center justify-center rounded-[5px] border-[1.5px] text-white transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-leaf ${
          checked ? 'border-pine bg-pine' : 'border-line bg-paper'
        }`}
      >
        {checked && <CheckMark />}
      </span>
      {children}
    </label>
  )
}
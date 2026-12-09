import { Check } from 'lucide-react'
import { passwordRules, passwordStrength } from '../../utils/passwordStrength'

const bar = { warn: 'bg-warn', amber: 'bg-[#E0A93B]', leaf: 'bg-leaf-deep' }
const text = { warn: 'text-warn', amber: 'text-[#B07A12]', leaf: 'text-leaf-deep' }

// Meter kekuatan kata sandi: 4 segmen yang terisi sesuai skor + daftar syarat yang tercentang.
// Tampil hanya setelah pengguna mulai mengetik.
export default function PasswordStrength({ value, id }) {
  if (!value) return null
  const { score, label, tone } = passwordStrength(value)

  return (
    <div id={id} aria-live="polite" className="mt-2 animate-fade-in">
      <div className="flex items-center gap-2.5">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
              <span
                className={`block h-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${bar[tone]} ${
                  i <= score ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </span>
          ))}
        </div>
        <span className={`w-[78px] text-right text-[11px] font-semibold ${text[tone]}`}>{label}</span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {passwordRules(value).map((r) => (
          <li key={r.id} className={`flex items-center gap-1.5 text-[11px] transition-colors ${r.ok ? 'text-leaf-deep' : 'text-mute'}`}>
            <span
              className={`flex size-3.5 shrink-0 items-center justify-center rounded-full transition-colors ${
                r.ok ? 'bg-leaf-deep text-white' : 'border border-line'
              }`}
            >
              {r.ok && <Check size={9} strokeWidth={3.5} />}
            </span>
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

// tanda hijau di bawah kolom "Ulangi kata sandi" saat isinya sudah sama
export function MatchHint() {
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-leaf-deep">
      <Check size={12} strokeWidth={3} />
      Kata sandi cocok
    </span>
  )
}

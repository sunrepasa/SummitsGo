import { Sparkles } from 'lucide-react'

// Penanda pengguna Pro (isPro dari backend). Hanya tampilan, tidak membuka fitur apa pun.
export default function ProBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#F3EBD3] px-1.5 py-px align-middle text-[9.5px] font-bold text-[#7A5A1E] md:text-[10.5px] ${className}`}
    >
      <Sparkles size={10} />
      Pro
    </span>
  )
}

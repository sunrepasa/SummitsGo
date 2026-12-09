import { useState } from 'react'
import { methodOf } from '../../utils/paymentMethods'

// Logo bank/QRIS di atas latar putih supaya warna aslinya terbaca.
// Bila gambar gagal dimuat, kembali ke penanda teks berwarna (nama bank tetap terbaca).
export default function PaymentLogo({ method, className = 'h-9 w-[64px]', imgClassName = 'max-h-[60%]' }) {
  const m = methodOf(method)
  const [broken, setBroken] = useState(false)
  if (!m?.logo || broken) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-lg px-2 font-heading text-[12px] font-bold text-white ${className}`}
        style={{ background: m?.color ?? '#1F3A2E' }}
      >
        {m?.short ?? 'Bank'}
      </span>
    )
  }
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg border border-line bg-white px-2 ${className}`}>
      <img src={m.logo} alt={m.short} draggable={false} onError={() => setBroken(true)} className={`max-w-full object-contain ${imgClassName}`} />
    </span>
  )
}

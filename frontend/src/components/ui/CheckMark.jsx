// Tanda centang yang "digambar" dari kiri ke kanan saat muncul (kelas check-draw di index.css)
export default function CheckMark({ size = 12, strokeWidth = 3, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`check-draw ${className}`}>
      <path d="M2.2 6.4 4.9 9 9.8 3.4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

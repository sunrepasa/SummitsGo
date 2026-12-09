// Kartu keadaan kosong / gagal / tidak cocok di halaman admin (mockup: ikon bulat, judul, teks, tombol)
export default function StateCard({ icon: Icon, warn, title, children, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-2 rounded-2xl border border-line bg-paper px-5 py-8 text-center lg:col-span-2 ${className}`}>
      <span className={`mb-1 flex size-[52px] items-center justify-center rounded-full ${warn ? 'bg-warnbg text-warn' : 'bg-[#E7F0E1] text-pine'}`}>
        <Icon size={24} className={warn ? '' : 'animate-float'} />
      </span>
      <b className="font-heading text-[15px]">{title}</b>
      <p className="text-[12.5px] leading-normal text-mute">{children}</p>
      {action}
    </div>
  )
}

export function RetryButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="mt-1.5 rounded-full bg-leaf px-4 py-[9px] text-[12.5px] font-semibold text-[#12210F]">
      Coba Lagi
    </button>
  )
}

export function ResetButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="mt-1.5 rounded-full border border-line bg-paper px-4 py-[9px] text-[12.5px] font-semibold">
      Reset filter
    </button>
  )
}

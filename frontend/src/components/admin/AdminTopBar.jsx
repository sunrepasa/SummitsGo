import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import Logo from '../ui/Logo'

export const AdminChip = () => (
  <span className="whitespace-nowrap rounded-full border border-[#CFE0CC] bg-[#E3EEE6] px-[9px] py-[3px] text-[10.5px] font-semibold text-pine-deep">
    Admin
  </span>
)

// Bilah atas admin di mobile (disembunyikan di desktop karena ada sidebar).
// back = tujuan tombol kembali (halaman turunan Akun); tanpa back tampil merek SummitsGo.
export default function AdminTopBar({ title, back, onBack, right }) {
  const backClass = 'flex size-[38px] shrink-0 items-center justify-center rounded-full border border-line bg-paper'
  return (
    <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-line bg-stone px-5 py-3 lg:hidden">
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Kembali" className={backClass}>
          <ChevronLeft size={18} />
        </button>
      ) : back ? (
        <Link to={back} aria-label="Kembali" className={backClass}>
          <ChevronLeft size={18} />
        </Link>
      ) : null}
      {back || onBack ? (
        <h1 className="flex-1 font-heading text-[17px] font-bold">{title}</h1>
      ) : (
        <div className="flex flex-1 items-center gap-[9px]">
          <Logo size={34} />
          <span className="font-heading text-lg font-bold">SummitsGo</span>
        </div>
      )}
      {right ?? <AdminChip />}
    </header>
  )
}

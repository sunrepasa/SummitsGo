import { Link } from 'react-router-dom'
import { MountainsIcon } from '@phosphor-icons/react'
import { useAuth } from '../../context/AuthContext'

// Pintasan kembali ke panel Admin saat Admin melihat situs pengunjung. Menempel di header yang sudah ada
// (bukan melayang), jadi tidak menutupi tombol atau isi halaman. Tidak tampil untuk pengguna biasa.
//   desktop: kapsul "Panel Admin" di header atas
//   mobile:  tombol bulat seukuran ikon header lain, dengan titik hijau penanda mode Admin
export default function AdminShortcut({ compact = false }) {
  const { role } = useAuth()
  if (role !== 'admin') return null

  if (compact) {
    return (
      <Link
        to="/admin"
        aria-label="Kembali ke Panel Admin"
        title="Kembali ke Panel Admin"
        className="relative flex size-[34px] items-center justify-center rounded-full bg-pine-deep text-leaf transition-transform active:scale-95"
      >
        <MountainsIcon size={17} weight="duotone" />
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-stone bg-leaf" />
      </Link>
    )
  }

  return (
    <Link
      to="/admin"
      title="Kamu sedang melihat situs sebagai Admin"
      className="group flex h-9 shrink-0 items-center gap-2 rounded-full bg-pine-deep pl-1 pr-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-pine"
    >
      <span className="relative flex size-7 items-center justify-center rounded-full bg-leaf/15 text-leaf">
        <MountainsIcon size={16} weight="duotone" />
        <span className="absolute -right-px -top-px size-2 rounded-full bg-leaf ring-2 ring-pine-deep group-hover:ring-pine" />
      </span>
      Panel Admin
    </Link>
  )
}

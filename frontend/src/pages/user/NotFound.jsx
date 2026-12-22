import { SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import StateScreen from '../../components/public/StateScreen'

// alamat yang tidak cocok dengan halaman mana pun: tampilkan pesan, bukan layar kosong
export default function NotFound({ home = '/', homeLabel = 'Ke Beranda' }) {
  return (
    <StateScreen
      icon={SearchX}
      title="Halaman tidak ditemukan"
      text="Alamat yang kamu buka tidak ada atau sudah dipindahkan."
      action={
        <Link to={home} replace className="rounded-full bg-pine px-5 py-2.5 text-[13px] font-semibold text-white">
          {homeLabel}
        </Link>
      }
    />
  )
}

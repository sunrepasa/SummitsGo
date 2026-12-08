import { Construction } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'

// penampung sementara untuk halaman admin yang dikerjakan di sub-fase berikutnya
export default function AdminComingSoon({ title }) {
  return (
    <>
      <AdminTopBar title={title} back="/admin/account" />
      <div className="mx-auto max-w-[640px] px-4 pt-10 text-center lg:pt-16">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#E7F0E1] text-pine">
          <Construction size={26} />
        </span>
        <h1 className="mt-3 font-heading text-lg font-bold">{title}</h1>
        <p className="mt-1 text-[13px] text-mute">Halaman ini sedang disiapkan.</p>
      </div>
    </>
  )
}

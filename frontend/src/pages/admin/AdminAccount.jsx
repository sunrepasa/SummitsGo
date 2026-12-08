import { Link, useOutletContext } from 'react-router-dom'
import { ChevronRight, ClipboardList, ExternalLink, FileText, Image, KeyRound, LogOut, Megaphone, Users } from 'lucide-react'
import AdminTopBar, { AdminChip } from '../../components/admin/AdminTopBar'
import { useAuth } from '../../context/AuthContext'
import { initialsOf } from '../../utils/initials'

function Row({ icon: Icon, label, to, href, onClick, danger }) {
  const cls = `flex w-full items-center gap-3 border-t border-line px-3.5 py-3 text-left first:border-t-0 ${danger ? 'text-warn' : ''}`
  const body = (
    <>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${danger ? 'bg-warnbg' : 'bg-[#E7F0E1] text-pine'}`}>
        <Icon size={17} />
      </span>
      <span className="flex-1 text-[13.5px] font-semibold">{label}</span>
      {href ? <ExternalLink size={15} className="text-mute" /> : !danger && <ChevronRight size={16} className="text-mute" />}
    </>
  )
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>
  return <button type="button" onClick={onClick} className={cls}>{body}</button>
}

function Group({ title, children }) {
  return (
    <section>
      <h2 className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[.05em] text-mute">{title}</h2>
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">{children}</div>
    </section>
  )
}

// Halaman Akun admin (mobile): pintasan ke menu yang tidak muat di nav bawah, keamanan, dan keluar
export default function AdminAccount() {
  const { user } = useAuth()
  const { openPassword, openSignOut } = useOutletContext()

  return (
    <>
      <AdminTopBar />
      <div className="mx-auto max-w-[640px] space-y-5 px-4 pt-4 lg:pt-8">
        <h1 className="hidden font-heading text-[24px] font-bold lg:block">Akun</h1>
        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper p-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-pine font-heading text-base font-bold text-white">
            {initialsOf(user?.name ?? 'Admin')}
          </span>
          <div className="min-w-0 flex-1">
            <b className="block truncate font-heading text-[15px]">{user?.name}</b>
            <small className="block truncate text-xs text-mute">{user?.email}</small>
          </div>
          <AdminChip />
        </div>

        <Group title="Pengguna">
          <Row icon={Users} label="Kelola User" to="/admin/users" />
          <Row icon={FileText} label="Entri Publik" to="/admin/public" />
        </Group>
        <Group title="Konten">
          <Row icon={Image} label="Promosi Beranda" to="/admin/promotions" />
          <Row icon={Megaphone} label="Pengumuman" to="/admin/announcements" />
          <Row icon={ClipboardList} label="Template Checklist" to="/admin/templates" />
        </Group>
        <Group title="Keamanan">
          <Row icon={KeyRound} label="Ganti Kata Sandi" onClick={openPassword} />
        </Group>
        <Group title="Lainnya">
          <Row icon={ExternalLink} label="Lihat situs pengunjung" href="/" />
          <Row icon={LogOut} label="Keluar" onClick={openSignOut} danger />
        </Group>

        <p className="pb-2 text-center text-[11.5px] text-mute">
          Akun admin dikelola tim SummitsGo dan tidak bisa didaftarkan dari aplikasi.
        </p>
      </div>
    </>
  )
}

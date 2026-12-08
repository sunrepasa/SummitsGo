import { useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ChevronLeft, Globe, KeyRound, LogOut } from 'lucide-react'
import { ADMIN_NAV, activeGroup, formatBadge } from './adminNav'
import { useDismiss } from '../../hooks/useDismiss'
import { initialsOf } from '../../utils/initials'
import Logo from '../ui/Logo'

// Sidebar admin desktop (lg ke atas): rail ikon gelap + panel menu yang bisa diciutkan.
// Saat diciutkan, isi grup muncul sebagai flyout ketika ikon disorot.
function Flyout({ group, pending }) {
  return (
    <div className="absolute left-[58px] top-0 z-30 hidden pl-2 group-hover/ri:block group-focus-within/ri:block">
      <div className="min-w-[190px] rounded-xl bg-pine p-2 shadow-xl">
        <b className="block px-2.5 pb-1.5 pt-1 text-[11px] uppercase tracking-[.06em] text-[#9DB7A6]">{group.label}</b>
        {group.items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className="flex justify-between rounded-lg px-2.5 py-[7px] text-[12.5px] text-[#E3ECE5] hover:bg-white/10"
          >
            {it.label}
            {it.badge === 'pending' && pending > 0 && <span>{formatBadge(pending)}</span>}
          </NavLink>
        ))}
      </div>
    </div>
  )
}

function ProfileCard({ user, onPassword, onSignOut, onClose }) {
  const item = 'flex w-full items-center gap-2.5 rounded-[9px] px-1.5 py-2.5 text-[13px] hover:bg-stone'
  return (
    <div role="menu" className="absolute bottom-[18px] left-[94px] z-40 w-[250px] rounded-2xl border border-line bg-paper p-3.5 shadow-xl">
      <div className="mb-1.5 flex items-center gap-2.5 border-b border-line pb-3">
        <span className="flex size-[38px] items-center justify-center rounded-full bg-pine font-heading font-bold text-white">
          {initialsOf(user.name)}
        </span>
        <div className="min-w-0 text-[13px] font-semibold">
          {user.name}
          <span className="block truncate text-[11.5px] font-normal text-mute">{user.email}</span>
        </div>
      </div>
      <button type="button" role="menuitem" className={item} onClick={() => { onClose(); onPassword() }}>
        <KeyRound size={16} /> Ganti kata sandi
      </button>
      <a role="menuitem" href="/" target="_blank" rel="noreferrer" className={item} onClick={onClose}>
        <Globe size={16} /> Lihat situs pengunjung
      </a>
      <button type="button" role="menuitem" className={`${item} text-warn`} onClick={() => { onClose(); onSignOut() }}>
        <LogOut size={16} /> Keluar
      </button>
    </div>
  )
}

export default function AdminSidebar({ user, pending, collapsed, onToggle, onPassword, onSignOut }) {
  const { pathname } = useLocation()
  const current = activeGroup(pathname)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)
  useDismiss(profileRef, profileOpen, () => setProfileOpen(false))

  return (
    <nav
      aria-label="Menu admin"
      className="group/side sticky top-0 z-25 hidden h-screen shrink-0 bg-stone py-3.5 pl-3.5 transition-[width] duration-200 lg:flex"
      style={{ width: collapsed ? 96 : 316 }}
    >
      <div ref={profileRef} className="relative z-2 flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-[26px] bg-pine-deep pb-4 pt-[18px] shadow-[0_10px_26px_rgba(20,40,34,.22)]">
        <span className="mb-[18px]">
          <Logo size={40} tone="glass" className="bg-leaf!" />
        </span>
        {ADMIN_NAV.map((g) => {
          const on = g.key === current
          const Icon = g.icon
          return (
            <div key={g.key} className="group/ri relative flex w-full justify-center">
              <NavLink
                to={g.items[0].to}
                end={g.items[0].end}
                aria-label={g.label}
                className={`relative flex size-11 items-center justify-center rounded-xl ${
                  on ? 'bg-leaf/20 text-white' : 'text-[#8FA898] hover:bg-white/7 hover:text-white'
                }`}
              >
                <Icon size={20} />
                {g.badge === 'pending' && pending > 0 && (
                  <span className="absolute right-[7px] top-[7px] size-2 rounded-full border-2 border-pine-deep bg-warn" />
                )}
              </NavLink>
              {on && (
                <span className="absolute inset-y-[3px] right-0 w-[5px] rounded-l-[5px] bg-[#A6DC8A] shadow-[0_0_12px_rgba(166,220,138,.75)]" />
              )}
              {collapsed && <Flyout group={g} pending={pending} />}
            </div>
          )
        })}
        <div className="flex-1" />
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          aria-label="Lihat situs pengunjung"
          title="Lihat situs pengunjung"
          className="flex size-11 items-center justify-center rounded-xl text-[#8FA898] hover:bg-white/7 hover:text-white"
        >
          <Globe size={20} />
        </a>
        <button
          type="button"
          onClick={() => setProfileOpen((o) => !o)}
          aria-label="Akun admin"
          aria-expanded={profileOpen}
          className="mt-2 flex size-10 items-center justify-center rounded-full bg-leaf font-heading text-[15px] font-bold text-pine-deep shadow-[0_0_0_3px_rgba(127,176,105,.25)]"
        >
          {initialsOf(user.name)}
        </button>
        {profileOpen && (
          <ProfileCard user={user} onPassword={onPassword} onSignOut={onSignOut} onClose={() => setProfileOpen(false)} />
        )}
      </div>

      {!collapsed && (
        <div className="-ml-[26px] flex min-w-0 flex-1 flex-col overflow-hidden whitespace-nowrap rounded-r-[26px] bg-linear-to-b from-[#E3EEDC] to-[#DCE9D4] pb-4 pl-12 pr-[18px] pt-6 shadow-[0_10px_26px_rgba(20,40,34,.10)]">
          <h2 className="mb-4 flex items-center gap-2 font-heading text-[21px] font-bold">
            Admin
            <span className="rounded-full border border-[#CFE0CC] bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-pine-deep">SummitsGo</span>
          </h2>
          {ADMIN_NAV.map((g) => (
            <div key={g.key} className="mb-[18px]">
              <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[.07em]">{g.label}</div>
              <div className="ml-0.5 flex flex-col border-l-2 border-[#BFD3B5]">
                {g.items.map((it) => (
                  <NavLink
                    key={it.to}
                    to={it.to}
                    end={it.end}
                    className={({ isActive }) =>
                      `-ml-0.5 flex items-center gap-2 rounded-r-[9px] border-l-2 px-3 py-[7px] text-[13.5px] ${
                        isActive
                          ? 'border-pine bg-white/75 font-semibold text-pine-deep'
                          : 'border-transparent text-[#4F6357] hover:bg-white/45 hover:text-ink'
                      }`
                    }
                  >
                    {it.label}
                    {it.badge === 'pending' && pending > 0 && (
                      <span className="ml-auto rounded-full border border-warn bg-warn px-2 text-[11px] font-semibold text-white">
                        {formatBadge(pending)}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
          <div className="flex-1" />
          <p className="px-1 text-[11px] leading-normal text-[#6E8476]">
            Panel admin SummitsGo.
            <br />
            Pengunjung tidak melihat halaman ini.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? 'Lebarkan navigasi' : 'Ciutkan navigasi'}
        title={collapsed ? 'Lebarkan navigasi' : 'Ciutkan navigasi'}
        className={`absolute right-[-9px] top-1/2 z-5 -mt-[22px] flex h-11 w-[18px] items-center justify-center rounded-r-[10px] opacity-0 transition-opacity focus-visible:opacity-100 group-hover/side:opacity-100 ${
          collapsed ? 'bg-pine-deep text-[#8FA898] hover:text-white' : 'bg-[#DCE9D4] text-[#6E8476] hover:text-pine-deep'
        }`}
      >
        <ChevronLeft size={14} className={collapsed ? 'rotate-180' : ''} />
      </button>
    </nav>
  )
}

import { useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { GlobeIcon, KeyIcon, SidebarSimpleIcon, SignOutIcon } from '@phosphor-icons/react'
import { ADMIN_NAV, activeGroup, formatBadge } from './adminNav'
import { useDismiss } from '../../hooks/useDismiss'
import { initialsOf } from '../../utils/initials'
import Logo from '../ui/Logo'

const EASE = 'ease-[cubic-bezier(.22,1,.36,1)]'

// Sidebar admin desktop (lg ke atas): rail ikon gelap + panel menu yang bisa diciutkan.
// Saat diciutkan, isi grup muncul sebagai flyout selama kursor ada di ikon atau flyout-nya, lalu menutup
// sendiri sesaat setelah kursor pergi (juga setelah item diklik). Fokus keyboard (Tab) ikut membukanya,
// tapi klik mouse tidak, supaya flyout tidak "nyangkut" terbuka karena fokus tertinggal di tautan.
function Flyout({ group, pending }) {
  return (
    <div className="invisible absolute left-[58px] top-0 z-30 -translate-x-1 pl-2 opacity-0 transition-[opacity,translate,visibility] delay-100 duration-150 group-hover/ri:visible group-hover/ri:translate-x-0 group-hover/ri:opacity-100 group-hover/ri:delay-0 group-has-[:focus-visible]/ri:visible group-has-[:focus-visible]/ri:translate-x-0 group-has-[:focus-visible]/ri:opacity-100">
      <div className="min-w-[200px] rounded-xl bg-pine p-2 shadow-xl">
        <b className="block px-2.5 pb-1.5 pt-1 text-[11px] uppercase tracking-[.06em] text-[#9DB7A6]">{group.label}</b>
        {group.items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              `flex justify-between rounded-lg px-2.5 py-[7px] text-[12.5px] transition-colors ${isActive ? 'bg-white/12 font-semibold text-white' : 'text-[#E3ECE5] hover:bg-white/10'}`
            }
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
    <div role="menu" className="absolute bottom-[18px] left-[94px] z-40 w-[250px] origin-bottom-left animate-pop-in rounded-2xl border border-line bg-paper p-3.5 shadow-xl">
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
        <KeyIcon size={17} weight="duotone" /> Ganti kata sandi
      </button>
      <Link role="menuitem" to="/" className={item} onClick={onClose}>
        <GlobeIcon size={17} weight="duotone" /> Lihat situs pengunjung
      </Link>
      <button type="button" role="menuitem" className={`${item} text-warn`} onClick={() => { onClose(); onSignOut() }}>
        <SignOutIcon size={17} weight="duotone" /> Keluar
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

  // klik dua kali di area kosong sidebar: ciutkan / lebarkan (tidak berlaku di tautan dan tombol)
  const onDoubleClick = (e) => {
    if (e.target.closest('a, button, input, [role="menu"]')) return
    window.getSelection?.()?.removeAllRanges()
    onToggle()
  }

  return (
    <nav
      aria-label="Menu admin"
      onDoubleClick={onDoubleClick}
      className={`group/side sticky top-0 z-25 hidden h-screen shrink-0 select-none bg-stone py-3.5 pl-3.5 transition-[width] duration-300 lg:flex ${EASE}`}
      style={{ width: collapsed ? 96 : 316 }}
    >
      <div ref={profileRef} className="relative z-2 flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-[26px] bg-pine-deep pb-4 pt-[18px] shadow-[0_10px_26px_rgba(20,40,34,.22)]">
        <Link to="/admin" aria-label="Dashboard admin" className="mb-[18px] transition-transform duration-300 hover:rotate-[-6deg] hover:scale-105">
          <Logo size={40} tone="glass" className="bg-leaf!" />
        </Link>
        {ADMIN_NAV.map((g) => {
          const on = g.key === current
          const Icon = g.icon
          return (
            <div key={g.key} className="group/ri relative flex w-full justify-center">
              <NavLink
                to={g.items[0].to}
                end={g.items[0].end}
                aria-label={g.label}
                className={`relative flex size-11 items-center justify-center rounded-xl transition-all duration-200 ${
                  on ? 'bg-leaf/20 text-white shadow-[inset_0_0_0_1px_rgba(166,220,138,.25)]' : 'text-[#8FA898] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon size={22} weight={on ? 'fill' : 'duotone'} className="transition-transform duration-200 group-hover/ri:scale-110" />
                {g.badge === 'pending' && pending > 0 && (
                  <span className="absolute right-[7px] top-[7px] flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-warn opacity-60" />
                    <span className="relative size-2 rounded-full bg-warn ring-2 ring-pine-deep" />
                  </span>
                )}
              </NavLink>
              <span
                className={`absolute inset-y-[3px] right-0 w-[5px] origin-right rounded-l-[5px] bg-[#A6DC8A] shadow-[0_0_12px_rgba(166,220,138,.75)] transition-all duration-300 ${EASE} ${
                  on ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                }`}
              />
              {collapsed && <Flyout group={g} pending={pending} />}
            </div>
          )
        })}
        <div className="flex-1" />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Lebarkan navigasi' : 'Ciutkan navigasi'}
          title={`${collapsed ? 'Lebarkan' : 'Ciutkan'} navigasi · bisa juga klik dua kali area kosong`}
          aria-expanded={!collapsed}
          className="group/tg flex size-11 items-center justify-center rounded-xl text-[#8FA898] transition-colors hover:bg-white/8 hover:text-white"
        >
          <SidebarSimpleIcon
            size={22}
            weight={collapsed ? 'duotone' : 'fill'}
            className={`transition-transform duration-300 ${EASE} group-hover/tg:scale-110 ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>
        <Link
          to="/"
          aria-label="Lihat situs pengunjung"
          title="Lihat situs pengunjung"
          className="flex size-11 items-center justify-center rounded-xl text-[#8FA898] transition-colors hover:bg-white/8 hover:text-white"
        >
          <GlobeIcon size={22} weight="duotone" />
        </Link>
        <button
          type="button"
          onClick={() => setProfileOpen((o) => !o)}
          aria-label="Akun admin"
          aria-expanded={profileOpen}
          className="mt-2 flex size-10 items-center justify-center rounded-full bg-leaf font-heading text-[15px] font-bold text-pine-deep shadow-[0_0_0_3px_rgba(127,176,105,.25)] transition-shadow hover:shadow-[0_0_0_5px_rgba(127,176,105,.35)]"
        >
          {initialsOf(user.name)}
        </button>
        {profileOpen && <ProfileCard user={user} onPassword={onPassword} onSignOut={onSignOut} onClose={() => setProfileOpen(false)} />}
      </div>

      {/* panel menu: tetap dipasang supaya bisa memudar & menyempit halus saat diciutkan */}
      <div
        inert={collapsed}
        aria-hidden={collapsed}
        className={`-ml-[26px] flex min-w-0 flex-1 flex-col overflow-hidden whitespace-nowrap rounded-r-[26px] bg-linear-to-b from-[#E3EEDC] to-[#DCE9D4] pb-4 pt-6 shadow-[0_10px_26px_rgba(20,40,34,.10)] transition-[opacity,padding] duration-300 ${EASE} ${
          collapsed ? 'pl-[26px] pr-0 opacity-0' : 'pl-12 pr-[18px] opacity-100'
        }`}
      >
        <h2 className="mb-4 flex items-center gap-2 font-heading text-[21px] font-bold">
          Admin
          <span className="rounded-full border border-[#CFE0CC] bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-pine-deep">SummitsGo</span>
        </h2>
        <div className="-mr-[18px] min-h-0 flex-1 overflow-y-auto pr-[18px] [scrollbar-width:thin]">
          {ADMIN_NAV.map((g) => {
            const Icon = g.icon
            const on = g.key === current
            return (
              <div key={g.key} className="mb-4">
                <div className={`mb-1.5 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[.07em] transition-colors ${on ? 'text-pine-deep' : 'text-[#4F6357]'}`}>
                  <Icon size={14} weight={on ? 'fill' : 'bold'} />
                  {g.label}
                </div>
                <div className="ml-[6px] flex flex-col border-l-2 border-[#BFD3B5]">
                  {g.items.map((it) => (
                    <NavLink
                      key={it.to}
                      to={it.to}
                      end={it.end}
                      className={({ isActive }) =>
                        `-ml-0.5 flex items-center gap-2 rounded-r-[10px] border-l-2 px-3 py-[7px] text-[13.5px] transition-all duration-200 ${
                          isActive
                            ? 'border-pine bg-white/80 font-semibold text-pine-deep shadow-[0_2px_8px_rgba(20,40,34,.06)]'
                            : 'border-transparent text-[#4F6357] hover:translate-x-0.5 hover:bg-white/45 hover:text-ink'
                        }`
                      }
                    >
                      {it.label}
                      {it.badge === 'pending' && pending > 0 && (
                        <span className="ml-auto rounded-full border border-warn bg-warn px-2 text-[11px] font-semibold text-white">{formatBadge(pending)}</span>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <p className="mt-2 px-1 text-[11px] leading-normal text-[#6E8476]">
          Panel admin SummitsGo.
          <br />
          Pengunjung tidak melihat halaman ini.
        </p>
      </div>
    </nav>
  )
}

import { AtSign, BadgeCheck, Flag, Globe, Heart, Image } from 'lucide-react'
import { UserAvatar } from '../users/userBits'
import { dayLabel } from '../../../utils/adminStats'
import { ENTRY_STATE, PROFILE_STATE, entryTitle } from './publicLabels'

const chipCls = {
  ok: 'border-[#CFE0CC] bg-[#E3EEE6] text-pine-deep',
  hid: 'border-line bg-[#EEF1EC] text-[#4A5850]',
  off: 'border-[#F0D3BD] bg-warnbg text-warn',
  warn: 'border-[#F0D3BD] bg-warnbg text-warn',
  plain: 'border-line bg-stone text-mute',
}
export const Chip = ({ tone = 'ok', icon: Icon, children }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-[9px] py-[3px] text-[10.5px] font-semibold ${chipCls[tone]}`}>
    {Icon && <Icon size={11} />}
    {children}
  </span>
)

export function EntryCard({ entry: e, active, onOpen }) {
  const [tone, label] = ENTRY_STATE[e.state]
  const dim = e.state !== 'shown'
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active || undefined}
      className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left ${active ? 'border-pine ring-1 ring-pine' : 'border-line'} ${dim ? 'bg-[#F8F9F6]' : 'bg-paper'}`}
    >
      <span
        className={`relative flex size-[70px] shrink-0 items-center justify-center overflow-hidden rounded-xl ${
          e.cover ? 'bg-pine text-white/75' : 'border border-dashed border-[#C9D3C4] bg-stone text-mute'
        } ${dim ? 'opacity-55' : ''}`}
      >
        {e.cover ? <img src={e.cover} alt="" className="size-full object-cover" loading="lazy" /> : <Image size={22} />}
        {e.photoCount > 0 && (
          <span className="absolute bottom-1 right-1 flex items-center gap-[3px] rounded-full bg-black/50 px-1.5 py-px text-[10px] font-semibold text-white">
            <Image size={10} />
            {e.photoCount}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className={`block truncate text-[13.5px] font-semibold ${dim ? 'opacity-55' : ''}`}>{entryTitle(e)}</b>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-mute">
          <span className="font-medium text-leaf-deep">@{e.owner?.username ?? '–'}</span>
          <span>{dayLabel(e.startDate)}</span>
          <span className="inline-flex items-center gap-0.5">
            <Heart size={11} />
            {e.likes}
          </span>
        </span>
        <span className={`mt-1 line-clamp-2 block text-xs leading-snug ${e.note ? 'text-[#3A4640]' : 'italic text-mute'}`}>{e.note || 'Tanpa catatan'}</span>
        <span className="mt-1.5 flex flex-wrap gap-1">
          <Chip tone={tone}>{label}</Chip>
          {e.state === 'shown' && e.flags.length > 0 && (
            <Chip tone="warn" icon={Flag}>
              Perlu dicek
            </Chip>
          )}
          {e.verified && (
            <Chip tone="plain" icon={BadgeCheck}>
              Terverifikasi
            </Chip>
          )}
        </span>
      </span>
    </button>
  )
}

export function Socials({ socials }) {
  const list = [
    socials.instagram && [AtSign, socials.instagram],
    socials.tiktok && [AtSign, `${socials.tiktok} (TikTok)`],
    socials.website && [Globe, socials.website],
  ].filter(Boolean)
  if (!list.length) return null
  return (
    <span className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-mute">
      {list.map(([Icon, text]) => (
        <span key={text} className="inline-flex items-center gap-0.5">
          <Icon size={11} />
          {text}
        </span>
      ))}
    </span>
  )
}

export function ProfileCard({ profile: p, active, onOpen }) {
  const [tone, label] = PROFILE_STATE[p.state]
  const dim = p.state !== 'shown'
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active || undefined}
      className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left ${active ? 'border-pine ring-1 ring-pine' : 'border-line'} ${dim ? 'bg-[#F8F9F6]' : 'bg-paper'}`}
    >
      <UserAvatar name={p.name} size={44} dim={dim} />
      <span className="min-w-0 flex-1">
        <b className={`block truncate text-[13.5px] font-semibold ${dim ? 'opacity-55' : ''}`}>{p.name}</b>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[11.5px] text-mute">
          <span className="font-medium text-leaf-deep">@{p.username}</span>
          <span>{p.publicEntryCount} entri publik</span>
        </span>
        <span className={`mt-1 line-clamp-2 block text-xs leading-snug ${p.bio ? 'text-[#3A4640]' : 'italic text-mute'}`}>{p.bio || 'Tanpa bio'}</span>
        <Socials socials={p.socials} />
        <span className="mt-1.5 flex flex-wrap gap-1">
          <Chip tone={tone}>{label}</Chip>
          {p.state === 'shown' && p.flags.length > 0 && (
            <Chip tone="warn" icon={Flag}>
              Perlu dicek
            </Chip>
          )}
        </span>
      </span>
    </button>
  )
}


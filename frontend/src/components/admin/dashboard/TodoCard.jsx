import { Link } from 'react-router-dom'
import { ChevronRight, CircleCheck, Flag, Image, MessageSquare, ClipboardList, TriangleAlert } from 'lucide-react'
import { formatBadge } from '../adminNav'

const tones = { w: 'bg-warnbg text-warn', a: 'bg-[#FBEFCB] text-[#9A6A12]', g: 'bg-[#E7F0E1] text-leaf-deep' }

// "Perlu tindakan": hanya hal yang memang ada angkanya dari GET /admin/stats (todo)
function itemsOf(todo) {
  const flagged = todo.flaggedEntries + todo.flaggedProfiles
  return [
    todo.pendingReviews > 0 && {
      icon: MessageSquare, tone: 'w', n: todo.pendingReviews, to: '/admin/reviews',
      title: 'Review menunggu moderasi', sub: 'Ulasan pendaki belum tayang sebelum disetujui',
    },
    flagged > 0 && {
      icon: Flag, tone: 'a', n: flagged, to: '/admin/public?filter=flag',
      title: 'Konten publik perlu dicek',
      sub: `${todo.flaggedEntries} entri dan ${todo.flaggedProfiles} profil berisi kontak, tautan, atau promosi`,
    },
    todo.incompleteMountains > 0 && {
      icon: ClipboardList, tone: 'a', n: todo.incompleteMountains, to: '/admin/mountains',
      title: 'Data gunung belum lengkap', sub: 'Ada data penting gunung yang belum diisi',
    },
    todo.warnedUsers > 0 && {
      icon: TriangleAlert, tone: 'a', n: todo.warnedUsers, to: '/admin/users?filter=warned',
      title: 'Pengguna dengan banyak peringatan', sub: 'Sudah 2 peringatan atau lebih, pertimbangkan tindak lanjut',
    },
    todo.promotionsEmpty && {
      icon: Image, tone: 'a', n: null, to: '/admin/promotions',
      title: 'Belum ada promosi tayang', sub: 'Carousel di Beranda sedang kosong',
    },
  ].filter(Boolean)
}

export default function TodoCard({ todo }) {
  const items = itemsOf(todo)
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-heading text-base font-bold">Perlu tindakan</h2>
        {items.length > 0 && <small className="text-[11.5px] text-mute">{items.length} hal</small>}
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        {items.length ? (
          items.map(({ icon: Icon, tone, n, to, title, sub }) => (
            <Link key={to} to={to} className="flex items-center gap-3 border-t border-line px-3.5 py-3 first:border-t-0 hover:bg-stone/60">
              <span className={`flex size-[38px] shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[13.5px] font-semibold">{title}</b>
                <small className="mt-px block text-[11.5px] leading-snug text-mute">{sub}</small>
              </div>
              {n != null && <span className="font-heading text-xl font-bold">{formatBadge(n)}</span>}
              <ChevronRight size={16} className="text-mute" />
            </Link>
          ))
        ) : (
          <div className="flex items-center gap-3 px-3.5 py-4">
            <span className={`flex size-[38px] items-center justify-center rounded-xl ${tones.g}`}>
              <CircleCheck size={18} />
            </span>
            <div>
              <b className="block text-[13.5px]">Tidak ada yang perlu ditindak</b>
              <small className="text-[11.5px] text-mute">Review, konten publik, data gunung, dan promosi semuanya beres.</small>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

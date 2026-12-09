import { useState } from 'react'
import { BadgeCheck, Check, Flag, Repeat, X } from 'lucide-react'
import Stars from '../../ui/Stars'
import { initialsOf } from '../../../utils/initials'
import { reviewTagLabel } from '../../../utils/reviewTags'
import { formatTimeAgo } from '../../../utils/notifications'
import { rejectReasonLabel } from './reviewLabels'

const LONG_TEXT = 140

const decidedDate = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })

// Satu ulasan di Moderasi Review. Antrean: tombol Setujui/Tolak. Riwayat: keputusan, alasan, dan Ubah keputusan.
export default function AdminReviewCard({ review, busy, onApprove, onReject, onChange }) {
  const [open, setOpen] = useState(false)
  const pending = review.status === 'pending'
  const flagged = pending && review.flags.length > 0
  const long = review.text.length > LONG_TEXT
  const author = review.author ?? { name: 'Akun dihapus', username: null }

  return (
    <article className={`rounded-2xl border bg-paper p-3.5 lg:p-4 ${flagged ? 'border-[#F0D3BD]' : 'border-line'} ${busy ? 'opacity-60' : ''}`}>
      {flagged && (
        <div className="mb-2.5 flex items-center gap-1.5 rounded-[10px] border border-[#F0D3BD] bg-warnbg px-2.5 py-[7px] text-[11.5px] font-semibold text-warn">
          <Flag size={13} />
          Perlu dicek: berisi kontak, tautan, atau kata promosi
        </div>
      )}
      <div className="flex items-start gap-2.5">
        <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#E3EEE6] font-heading text-[13.5px] font-bold text-pine">
          {initialsOf(author.name)}
        </span>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[13.5px] font-semibold">{author.name}</b>
          <span className="text-[11.5px] font-medium text-leaf-deep">
            {author.username ? `@${author.username}` : ''}
            {pending && <span className="font-normal text-mute"> · {formatTimeAgo(Date.parse(review.createdAt))}</span>}
          </span>
        </div>
        {review.verified && (
          <span className="inline-flex items-center gap-[3px] whitespace-nowrap rounded-full bg-[#E7F0E1] px-2 py-[3px] text-[10px] font-semibold text-pine-deep">
            <BadgeCheck size={12} />
            Pendaki Terverifikasi
          </span>
        )}
      </div>

      <div className="mb-1.5 mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-mute">
        <Stars value={review.rating} />
        <b className="font-semibold text-ink">{review.mountain?.name ?? 'Gunung dihapus'}</b>
        {review.route && <span>· {review.route}</span>}
      </div>
      <p className={`whitespace-pre-line text-[12.8px] leading-[1.55] text-[#3A4640] lg:text-[13.2px] ${long && !open ? 'line-clamp-3' : ''}`}>
        {review.text}
      </p>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 text-xs font-semibold text-leaf-deep">
          {open ? 'Tutup' : 'Selengkapnya'}
        </button>
      )}
      {review.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-[5px]">
          {review.tags.map((t) => (
            <span key={t} className="rounded-full border border-line bg-stone px-[9px] py-[3px] text-[10.5px] font-semibold text-mute">
              {reviewTagLabel(t) ?? t}
            </span>
          ))}
        </div>
      )}

      {pending ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onApprove}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-pine p-2.5 text-[12.5px] font-semibold text-white"
          >
            <Check size={15} />
            Setujui
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onReject}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-warnbg p-2.5 text-[12.5px] font-semibold text-warn"
          >
            <X size={15} />
            Tolak
          </button>
        </div>
      ) : (
        <>
          {review.status === 'rejected' && (
            <p className="mt-2 text-[11.5px] text-warn">
              Alasan: <b className="font-semibold">{rejectReasonLabel(review.rejectReason)}</b>
              {review.rejectNote && ` · ${review.rejectNote}`}
            </p>
          )}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
            <span
              className={`rounded-full border px-[9px] py-[3px] text-[10.5px] font-semibold ${
                review.status === 'rejected' ? 'border-[#F0D3BD] bg-warnbg text-warn' : 'border-[#CFE0CC] bg-[#E3EEE6] text-pine-deep'
              }`}
            >
              {review.status === 'approved' ? 'Disetujui' : 'Ditolak'}
            </span>
            {review.moderatedAt && <small className="text-[11.5px] text-mute">{decidedDate(review.moderatedAt)}</small>}
            <button
              type="button"
              disabled={busy}
              onClick={onChange}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-leaf-deep"
            >
              <Repeat size={13} />
              Ubah keputusan
            </button>
          </div>
        </>
      )}
    </article>
  )
}

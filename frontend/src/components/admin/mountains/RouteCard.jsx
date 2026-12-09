import { Droplets, MapPin, Pencil, Plus, Signal, Tent, Trash2, TriangleAlert, Upload } from 'lucide-react'
import { DiffChip, PlainChip } from './MountainBits'
import { FACILITY_LABEL, MAX_POSTS, coordText, formatRp } from './mountainFormat'
import { formatNumber } from '../../../utils/adminStats'

const TAG_ICON = { water: Droplets, camp: Tent, blankspot: Signal, danger: TriangleAlert }

function Coord({ point }) {
  const text = coordText(point)
  return (
    <span className="inline-flex items-center gap-1 text-[11.5px] text-mute">
      <MapPin size={12} className="shrink-0" />
      {text ?? <i className="opacity-70">koordinat belum diisi</i>}
    </span>
  )
}

export function PostTags({ post }) {
  if (!post.facilities?.length) return null
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {post.facilities.map((f) => {
        const Icon = TAG_ICON[f]
        return (
          <span
            key={f}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
              f === 'danger' ? 'bg-warnbg text-warn' : 'bg-[#E7F0E1] text-pine'
            }`}
          >
            <Icon size={11} />
            {FACILITY_LABEL[f]}
            {f === 'danger' && post.dangerNote ? `: ${post.dangerNote}` : ''}
          </span>
        )
      })}
    </div>
  )
}

const iconBtn = 'flex size-8 shrink-0 items-center justify-center rounded-lg text-mute hover:bg-stone disabled:opacity-40'

// Kartu satu jalur: ringkasan basecamp, puncak, peta GPX, dan daftar pos.
// Tanpa handler (detail) = hanya baca; dengan handler (form) = tombol ubah/hapus/unggah tampil.
export default function RouteCard({ route, actions }) {
  const bc = route.basecamp
  const edit = Boolean(actions)
  return (
    <article className="rounded-2xl border border-line bg-paper p-3.5">
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 font-heading text-[14.5px] font-bold">{route.name}</h3>
        {edit && (
          <>
            <button type="button" aria-label={`Ubah jalur ${route.name}`} onClick={actions.onEdit} className={iconBtn}>
              <Pencil size={15} />
            </button>
            <button type="button" aria-label={`Hapus jalur ${route.name}`} onClick={actions.onDelete} className={`${iconBtn} hover:text-warn`}>
              <Trash2 size={15} />
            </button>
          </>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        <DiffChip value={route.difficulty} />
        <PlainChip>{route.duration || 'Estimasi -'}</PlainChip>
      </div>

      <div className="mt-2.5 space-y-0.5 rounded-xl bg-stone px-3 py-2.5 text-[12px] leading-relaxed">
        <p>
          <b>{bc?.name || 'Basecamp belum diisi'}</b> · {formatRp(bc?.price)}
        </p>
        <p className="text-[#4A5850]">
          WA {bc?.whatsapp || '-'} · Tel {bc?.phone || '-'}
        </p>
        <Coord point={bc} />
        {bc?.address && <p className="text-[#4A5850]">{bc.address}</p>}
      </div>
      {route.description && <p className="mt-2 text-[12px] leading-relaxed text-[#4A5850]">{route.description}</p>}
      <p className="mt-2 text-[12px]">
        <span className="text-mute">Puncak:</span> <b>{route.summit?.name || 'Puncak'}</b>{' '}
        <span className="text-[11.5px] text-mute">({coordText(route.summit) ?? 'koordinat belum diisi'})</span>
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#C9D3C4] px-3 py-2.5">
        {route.mapAvailable ? (
          <>
            <PlainChip>Peta tersedia</PlainChip>
            <small className="text-[11.5px] text-mute">{formatNumber(route.pathPointCount)} titik jalur</small>
            {edit && (
              <span className="ml-auto flex gap-3">
                <button type="button" onClick={actions.onUploadGpx} className="text-[12px] font-semibold text-pine">
                  Ganti
                </button>
                <button type="button" onClick={actions.onDeleteMap} className="text-[12px] font-semibold text-warn">
                  Hapus
                </button>
              </span>
            )}
          </>
        ) : (
          <>
            <PlainChip warn>Peta belum tersedia</PlainChip>
            {edit && (
              <button
                type="button"
                onClick={actions.onUploadGpx}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-semibold"
              >
                <Upload size={13} />
                Unggah GPX
              </button>
            )}
          </>
        )}
      </div>

      <div className="mt-2.5">
        <h4 className="mb-1 text-[12px] font-bold">
          Pos <span className="font-medium text-mute">({route.posts.length})</span>
        </h4>
        {!route.posts.length && (
          <p className="py-1 text-[11.5px] leading-normal text-mute">
            Belum ada pos.{edit && ' Tambahkan berurutan dari basecamp ke puncak.'}
          </p>
        )}
        {route.posts.map((p, i) => (
          <div key={p.name} className="flex gap-2.5 border-t border-line py-2 first-of-type:border-t-0">
            <span className="mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full bg-[#E7F0E1] text-[11px] font-bold text-pine">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[12.5px]">{p.name}</b>
              <small className="block text-[11.5px] text-mute">
                {p.distance || '-'} · {p.duration || '-'}
              </small>
              <Coord point={p} />
              <PostTags post={p} />
            </div>
            {edit && (
              <>
                <button type="button" aria-label={`Ubah ${p.name}`} onClick={() => actions.onEditPost(i)} className={iconBtn}>
                  <Pencil size={14} />
                </button>
                <button type="button" aria-label={`Hapus ${p.name}`} onClick={() => actions.onDeletePost(i)} className={`${iconBtn} hover:text-warn`}>
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        ))}
        {edit && (
          <button
            type="button"
            onClick={actions.onAddPost}
            disabled={route.posts.length >= MAX_POSTS}
            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 text-[12.5px] font-semibold text-pine disabled:text-mute"
          >
            <Plus size={14} />
            {route.posts.length >= MAX_POSTS ? `Maksimal ${MAX_POSTS} pos` : 'Tambah Pos'}
          </button>
        )}
      </div>
    </article>
  )
}

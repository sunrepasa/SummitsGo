import { useMemo, useRef, useState } from 'react'
import { Check, CircleAlert, FileUp, LoaderCircle, MapPin, Plus, Route, TriangleAlert } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import Toggle from '../../ui/Toggle'
import { btn } from '../buttonStyles'
import { previewGpx } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import { formatNumber } from '../../../utils/adminStats'
import { MAX_POSTS, WAYPOINT_ON_TRACK_M, applyWaypoints, matchWaypoints, newPostCandidates, routeBody, withTrackEnds } from './mountainFormat'
import BusyLabel from '../../ui/BusyLabel'

const TARGET_LABEL = { basecamp: 'basecamp', post: 'pos', summit: 'puncak' }
const DENSE_M = 50 // jarak rata-rata antar titik yang cukup rapat untuk Live Location

// Unggah data peta (GPX): berkas dibaca server tanpa disimpan, admin memilih satu jejak,
// lalu garis jalur (dan koordinat dari waypoint yang namanya cocok) disimpan ke jalur.
// Waypoint yang tidak cocok tetapi berada di garis bisa dijadikan pos baru; jaraknya dari basecamp
// dihitung sepanjang garis dan posnya disisipkan sesuai urutan di jalur.
// onSave(body, summary) menyimpan jalur dan melempar error bila gagal.
export default function GpxSheet({ route, onSave, onClose }) {
  const inputRef = useRef(null)
  const [state, setState] = useState({ status: 'idle' }) // idle | loading | error | ready
  const [track, setTrack] = useState(0)
  const [useWpt, setUseWpt] = useState(true)
  const [saving, setSaving] = useState(false)
  // waypoint yang TIDAK dijadikan pos baru (bawaan: semua usulan dipakai)
  const [skippedPosts, setSkippedPosts] = useState(() => new Set())

  const points = state.status === 'ready' ? state.data.tracks[track]?.points : null
  // kecocokan nama + titik di awal/ujung garis jejak yang dipilih (berubah bila jejak diganti)
  const matches = useMemo(
    () => (state.status === 'ready' ? withTrackEnds(route, state.matches, points) : []),
    [state, route, points],
  )
  const candidates = useMemo(() => newPostCandidates(route, matches, points), [route, matches, points])
  const chosenPosts = candidates.filter((c) => !skippedPosts.has(c.key))
  const room = Math.max(0, MAX_POSTS - route.posts.length)
  const candidateOf = new Map(candidates.map((c) => [c.key, c]))
  const togglePost = (key) =>
    setSkippedPosts((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const pick = async (file) => {
    if (!file) return
    setState({ status: 'loading', fileName: file.name })
    try {
      const data = await previewGpx(file)
      if (!data.tracks.length) {
        setState({ status: 'error', fileName: file.name, message: 'Berkas tidak berisi jejak jalur (track).' })
        return
      }
      setTrack(0)
      setSkippedPosts(new Set())
      setState({ status: 'ready', fileName: data.fileName, data, matches: matchWaypoints(route, data.waypoints) })
    } catch (err) {
      setState({ status: 'error', fileName: file.name, message: errorText(err, 'Berkas tidak bisa dibaca. Coba lagi.') })
    }
  }

  const submit = async () => {
    const chosen = state.data.tracks[track]
    const { body, filled, added } = useWpt
      ? applyWaypoints(route, matches, { newPosts: chosenPosts, points: chosen.points })
      : { body: routeBody(route), filled: 0, added: 0 }
    setSaving(true)
    try {
      await onSave({ ...body, path: chosen.points }, { filled, added })
    } catch {
      setSaving(false)
    }
  }

  const ready = state.status === 'ready'
  const matched = matches.filter((w) => w.target).length

  return (
    <BottomSheet
      open
      modal
      onClose={saving ? () => {} : onClose}
      title="Unggah data peta (GPX)"
      footer={
        <div className="flex gap-2.5 [&>*]:flex-1">
          <button type="button" onClick={onClose} disabled={saving} className={`${btn.base} ${btn.ghost}`}>
            Batal
          </button>
          <button type="button" onClick={submit} disabled={!ready || saving} className={`${btn.base} ${btn.primary}`}>
            <BusyLabel busy={saving}>Gunakan jalur ini</BusyLabel>
          </button>
        </div>
      }
    >
      <input ref={inputRef} type="file" accept=".gpx" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
      <p className="mb-3 text-[12px] text-mute">
        Jalur <b className="text-ink">{route.name}</b>
        {route.mapAvailable && ' · peta lama akan diganti'}
      </p>

      {state.status === 'idle' ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mb-3 flex w-full flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[#C9D3C4] px-5 py-7 text-center"
        >
          <FileUp size={24} className="text-pine" />
          <b className="text-[13px]">Pilih berkas .gpx</b>
          <small className="text-[11.5px] text-mute">Ekspor dari aplikasi pencatat jejak (maks. 5 MB)</small>
        </button>
      ) : (
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E7F0E1] text-pine">
            {state.status === 'loading' ? <LoaderCircle size={17} className="animate-spin" /> : <Route size={17} />}
          </span>
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[12.5px]">{state.fileName}</b>
            <small className="text-[11.5px] text-mute">
              {state.status === 'loading'
                ? 'Membaca berkas...'
                : state.status === 'error'
                  ? 'Berkas tidak bisa dipakai'
                  : `${state.data.tracks.length} jejak dan ${state.data.waypoints.length} titik bernama ditemukan`}
            </small>
          </div>
          {state.status !== 'loading' && !saving && (
            <button type="button" onClick={() => inputRef.current?.click()} className="text-[12px] font-semibold text-pine">
              Ganti
            </button>
          )}
        </div>
      )}

      {state.status === 'error' && (
        <p className="mb-3 flex gap-2 rounded-xl bg-warnbg px-3 py-2.5 text-[12px] leading-normal text-warn">
          <CircleAlert size={15} className="mt-0.5 shrink-0" />
          {state.message}
        </p>
      )}

      {ready && (
        <>
          <h3 className="mb-1.5 text-[12.5px] font-bold">Pilih jejak</h3>
          <div role="radiogroup" aria-label="Pilih jejak" className="mb-3 space-y-1.5">
            {state.data.tracks.map((t, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={track === i}
                onClick={() => setTrack(i)}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left ${track === i ? 'border-pine bg-[#F1F6EE]' : 'border-line'}`}
              >
                <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${track === i ? 'border-pine' : 'border-line'}`}>
                  {track === i && <span className="size-2 rounded-full bg-pine" />}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[12.5px]">{t.name || `Jejak ${i + 1}`}</b>
                  <small className="text-[11.5px] text-mute">
                    {formatNumber(t.pointCount)} titik · {String(t.distanceKm).replace('.', ',')} km
                  </small>
                </span>
              </button>
            ))}
          </div>
          {(() => {
            const avg = state.data.tracks[track].avgSpacingM
            const dense = avg <= DENSE_M
            return (
              <p className={`mb-3 flex gap-2 rounded-xl px-3 py-2.5 text-[12px] leading-normal ${dense ? 'bg-[#EEF1EC] text-[#3A4640]' : 'bg-[#FBEFCB] text-[#7A5410]'}`}>
                {dense ? <Check size={15} className="mt-0.5 shrink-0" /> : <TriangleAlert size={15} className="mt-0.5 shrink-0" />}
                <span>
                  Jarak antar titik rata-rata <b>{avg} m</b>.{' '}
                  {dense
                    ? 'Cukup rapat untuk mencocokkan posisi pengguna di Live Location.'
                    : 'Terlalu jarang, posisi pengguna bisa meleset dari jalur. Pilih jejak yang lebih rapat bila ada.'}
                </span>
              </p>
            )
          })()}

          <h3 className="mb-1.5 text-[12.5px] font-bold">Titik bernama (waypoint)</h3>
          {state.matches.length ? (
            <>
              <div className="mb-2 flex items-start gap-3">
                <span className="flex-1 text-[12px] leading-normal">
                  Isi koordinat basecamp, pos, dan puncak otomatis dari waypoint yang namanya cocok, dan buat pos baru dari waypoint lain di
                  jalur
                </span>
                <Toggle checked={useWpt} onChange={setUseWpt} label="Isi koordinat otomatis dari waypoint" />
              </div>
              <div className={`mb-2 ${useWpt ? '' : 'opacity-50'}`}>
                {matches.map((w, i) => {
                  const candidate = candidateOf.get(i)
                  const adding = candidate && !skippedPosts.has(i)
                  return (
                    <div key={i} className="flex items-center gap-2 border-t border-line py-2 text-[12px] first:border-t-0">
                      {candidate ? <Plus size={13} className="shrink-0 text-pine" /> : <MapPin size={13} className="shrink-0 text-mute" />}
                      <b className="min-w-0 flex-1 truncate">{w.name || '(tanpa nama)'}</b>
                      {w.target ? (
                        <small className="font-semibold text-pine">
                          {w.target.byPosition ? `${TARGET_LABEL[w.target.type]} (ujung garis)` : `cocok: ${TARGET_LABEL[w.target.type]}`}
                        </small>
                      ) : candidate ? (
                        <label className="flex shrink-0 items-center gap-1.5">
                          <small className={adding ? 'font-semibold text-pine' : 'text-mute'}>pos baru · {candidate.distance}</small>
                          <input
                            type="checkbox"
                            checked={adding}
                            disabled={!useWpt}
                            onChange={() => togglePost(i)}
                            aria-label={`Jadikan ${w.name} pos baru`}
                            className="size-4 accent-pine"
                          />
                        </label>
                      ) : (
                        <small className="text-mute">tidak dipakai</small>
                      )}
                    </div>
                  )
                })}
              </div>
              {useWpt && !matched && !candidates.length && (
                <p className="mb-2 text-[11px] text-mute">Tidak ada nama waypoint yang cocok dengan basecamp, pos, atau puncak jalur ini.</p>
              )}
              {useWpt && candidates.length > 0 && (
                <p className="mb-2 text-[11px] leading-normal text-mute">
                  Pos baru disisipkan sesuai urutannya di jalur. Jarak dihitung dari awal garis GPX; lengkapi waktu tempuh dan fasilitas
                  lewat Edit Pos.
                  {chosenPosts.length > room && ` Hanya ${room} pos pertama yang ditambahkan (maksimal ${MAX_POSTS} pos per jalur).`}
                </p>
              )}
            </>
          ) : (
            <p className="mb-2 text-[11.5px] text-mute">Berkas ini tidak punya titik bernama.</p>
          )}
          {matches.some((w, i) => !w.target && !candidateOf.has(i)) && (
            <p className="mb-2 text-[11px] leading-normal text-mute">
              Waypoint "tidak dipakai" letaknya lebih dari {WAYPOINT_ON_TRACK_M} m dari garis, di ujung garis, atau namanya sudah dipakai.
            </p>
          )}
        </>
      )}
    </BottomSheet>
  )
}

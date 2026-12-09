import { useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  Flag,
  LoaderCircle,
  MapPinned,
  Mountain,
  PhoneCall,
  Satellite,
  Signpost,
  Timer,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { facilityIcon } from '../mountain/detail/facilityMeta'
import MapLegend from './MapLegend'
import ProgressBar from '../ui/ProgressBar'
import Toggle from '../ui/Toggle'
import { useNow } from '../../hooks/useNow'
import { formatAgo, formatBytes, formatDistance } from '../../utils/geo'
import { haptic } from '../../utils/haptic'
import { estimateMs, formatClock, formatEta, timeOf } from '../../utils/hike'
import { facilityLabel } from '../../utils/mountainDetail'

const STALE_MS = 5 * 60 * 1000
// geser ke bawah lebih dari ini (atau lempar cukup cepat) untuk menciutkan panel
const MINIMIZE_OFFSET = 60
const MINIMIZE_VELOCITY = 450
const spring = { type: 'spring', stiffness: 420, damping: 36 }

// Kartu di bawah peta, dua ukuran:
// - diciutkan: satu bar seperti bottom nav berisi angka terpenting. Seluruh bar bisa diketuk untuk membuka,
//   karena tombol kecil sulit diketuk saat berjalan atau memakai sarung tangan.
// - dibuka: persiapan (cek kesiapan + Mulai) atau angka pendakian, lalu daftar pos, pengaturan, dan Selesai.
//   Diciutkan lagi dengan mengetuk pegangan di atas atau menggeser kartu ke bawah.

// angka yang berganti bergeser masuk dari bawah, supaya perubahan jarak/waktu terasa hidup tapi tidak mengganggu
function Ticker({ value, className = '' }) {
  return (
    <span className={`relative inline-flex overflow-hidden ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '60%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-60%', opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

const iconTone = {
  ok: 'bg-[#E7F0E1] text-leaf-deep',
  warn: 'bg-warnbg text-warn',
  idle: 'bg-stone text-mute',
}

function ReadyRow({ icon: Icon, tone, title, text, action }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className={`relative flex size-9 shrink-0 items-center justify-center rounded-xl ${iconTone[tone]}`}>
        <Icon size={17} />
        {tone === 'ok' && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={spring}
            className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-leaf-deep text-white ring-2 ring-paper"
          >
            <Check size={10} strokeWidth={3.2} />
          </motion.span>
        )}
        {tone === 'warn' && (
          <span className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-warn text-white ring-2 ring-paper">
            <TriangleAlert size={9} strokeWidth={3} />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-[12.5px] leading-tight">{title}</b>
        <span className="block truncate text-[11px] leading-snug text-mute">{text}</span>
      </div>
      {action}
    </li>
  )
}

const smallBtn = 'shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold'

function readinessOf({ download, live, position, nav, contact }) {
  return [
    Boolean(download.saved),
    live.status === 'active' && Boolean(position) && !nav?.isFar,
    Boolean(contact),
  ].filter(Boolean).length
}

function Readiness({ download, canDownload, online, live, position, nav, contact, onDownload, onStartLive }) {
  const downloading = download.phase === 'downloading'
  const percent = download.progress.total ? (download.progress.done / download.progress.total) * 100 : 0

  let mapRow
  if (download.saved) {
    mapRow = <ReadyRow icon={CloudDownload} tone="ok" title="Peta offline tersimpan" text={`Bisa dipakai tanpa sinyal · ${formatBytes(download.saved.bytes)}`} />
  } else if (downloading) {
    mapRow = (
      <li className="py-2">
        <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold">
          <span className="flex items-center gap-1.5">
            <LoaderCircle size={14} className="animate-spin text-leaf-deep" /> Mengunduh peta… {Math.round(percent)}%
          </span>
          <button type="button" onClick={download.cancel} className="text-warn">
            Batal
          </button>
        </div>
        <ProgressBar value={percent} />
      </li>
    )
  } else {
    mapRow = (
      <ReadyRow
        icon={CloudDownload}
        tone="warn"
        title="Peta belum diunduh"
        text={canDownload ? `Sinyal biasanya hilang di jalur · ${formatBytes(download.plan.estimatedBytes)}` : 'Browser ini tidak mendukung peta offline.'}
        action={
          canDownload && (
            <motion.button whileTap={{ scale: 0.94 }} type="button" onClick={onDownload} disabled={!online} className={`${smallBtn} bg-leaf text-[#12210F] disabled:opacity-50`}>
              Unduh
            </motion.button>
          )
        }
      />
    )
  }

  let locationRow
  if (live.status === 'active' && position) {
    locationRow = (
      <ReadyRow
        icon={Satellite}
        tone={nav?.isFar ? 'warn' : 'ok'}
        title={nav?.isFar ? 'Lokasi aktif, tapi jauh dari jalur' : 'Lokasi aktif'}
        text={nav?.isFar ? `Kamu ±${formatDistance(nav.offRoute)} dari jalur ini.` : `Akurasi ±${Math.round(position.accuracy ?? 0)} m`}
      />
    )
  } else if (live.status === 'waiting' || live.status === 'active') {
    locationRow = (
      <ReadyRow icon={Satellite} tone="idle" title="Mencari posisimu…" text="Pastikan GPS menyala dan langit terlihat." action={<LoaderCircle size={18} className="animate-spin text-leaf-deep" />} />
    )
  } else if (live.status === 'denied') {
    locationRow = <ReadyRow icon={Satellite} tone="warn" title="Izin lokasi ditolak" text="Izinkan lokasi untuk situs ini di pengaturan browser." />
  } else if (live.status === 'unavailable') {
    locationRow = <ReadyRow icon={Satellite} tone="warn" title="Lokasi tidak tersedia" text="Perangkat atau browser ini tidak mendukung GPS." />
  } else {
    locationRow = (
      <ReadyRow
        icon={Satellite}
        tone="idle"
        title={live.status === 'error' ? 'Posisi belum ditemukan' : 'Lokasi belum aktif'}
        text="Untuk posisi, jarak ke pos, dan SOS."
        action={
          <motion.button whileTap={{ scale: 0.94 }} type="button" onClick={onStartLive} className={`${smallBtn} bg-pine text-white`}>
            Aktifkan
          </motion.button>
        }
      />
    )
  }

  return (
    <ul className="divide-y divide-dashed divide-line">
      {mapRow}
      {locationRow}
      {contact ? (
        <ReadyRow icon={PhoneCall} tone="ok" title="Kontak basecamp tersedia" text={`${contact.name ?? 'Basecamp'} · di tombol SOS`} />
      ) : (
        <ReadyRow icon={PhoneCall} tone="idle" title="Kontak basecamp belum ada" text="112 dan Basarnas 115 tetap ada di tombol SOS." />
      )}
    </ul>
  )
}

// nilai-nilai pendakian dipakai bersama oleh bar (diciutkan) dan kartu (dibuka)
function hikeFigures({ hike, nav, position, live, now }) {
  const descending = Boolean(hike.summitAt)
  const guided = Boolean(position && nav && !nav.isFar)
  const searching = live.status === 'active' || live.status === 'waiting'
  return {
    elapsed: formatClock(now - hike.startedAt),
    nextLabel: guided ? (nav.next ? `Ke ${nav.next.name}` : descending ? 'Basecamp' : 'Puncak') : 'Pos',
    nextValue: guided ? (nav.next ? formatDistance(nav.nextAlong) : 'Sampai') : '—',
    nextSub: guided ? (nav.next ? formatEta(estimateMs(nav.nextAlong, hike, now)) : '') : searching ? 'Mencari posisi…' : 'Lokasi mati',
    goalLabel: descending ? 'Ke basecamp' : 'Ke puncak',
    goalValue: guided ? formatDistance(nav.remaining) : '—',
    goalSub: guided ? formatEta(estimateMs(nav.remaining, hike, now)) : '',
    progress: guided ? nav.progress : null,
    descending,
  }
}

function StatTile({ icon: Icon, label, value, sub, tone = 'plain' }) {
  return (
    <div className="min-w-0">
      <div className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold text-mute">
        <Icon size={12} className={`shrink-0 ${tone === 'time' ? 'text-[#2E6FE0]' : 'text-leaf-deep'}`} />
        <span className="truncate">{label}</span>
      </div>
      <Ticker value={value} className={`font-heading font-bold leading-tight ${tone === 'time' ? 'text-[24px] text-pine-deep' : 'text-[19px]'}`} />
      <div className="truncate text-[11px] text-mute">{sub || '\u00a0'}</div>
    </div>
  )
}

// garis kemajuan dari basecamp ke puncak; saat turun dibalik (penuh = sudah di basecamp)
function ProgressLine({ progress, descending }) {
  if (progress == null) return null
  const value = descending ? 1 - progress : progress
  return (
    <div className="mt-3 flex items-center gap-2 text-[10px] font-semibold text-mute">
      <span>{descending ? 'Puncak' : 'Basecamp'}</span>
      <div className="relative h-1.5 flex-1 rounded-full bg-stone">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-leaf to-leaf-deep"
          animate={{ width: `${Math.round(value * 100)}%` }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span>{descending ? 'Basecamp' : 'Puncak'}</span>
    </div>
  )
}

function SignalLine({ position, live }) {
  const now = useNow(position ? 15000 : null)
  if (!position) return null
  const stale = now - position.timestamp > STALE_MS
  return (
    <p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-mute">
      <span className={`inline-block size-1.5 rounded-full ${stale || live.weakSignal ? 'bg-warn' : 'bg-leaf'}`} />
      Posisi {formatAgo(position.timestamp, now)}
      {position.accuracy ? ` · ±${Math.round(position.accuracy)} m` : ''}
      {position.altitude != null ? ` · ${Math.round(position.altitude).toLocaleString('id-ID')} mdpl (GPS)` : ''}
      {live.weakSignal && ' · sinyal lemah'}
    </p>
  )
}

function Checkpoints({ checkpoints, nav, descending, onFocus }) {
  return (
    <ul className="mt-1">
      {checkpoints.map((c) => {
        // saat turun, pos yang sudah dilewati adalah yang berada di atas posisi sekarang
        const passed = nav && !nav.isFar && (descending ? c.pathIndex >= nav.index : c.pathIndex <= nav.index)
        return (
          <li key={`${c.type}:${c.name}`} className="border-t border-dashed border-line first:border-t-0">
            <button
              type="button"
              onClick={() => onFocus(c)}
              className="flex w-full items-center justify-between gap-2 rounded-lg py-2.5 text-left text-[12.5px] hover:bg-stone"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className={`size-2 rounded-full ${passed ? 'bg-leaf' : 'border-[1.5px] border-mute'}`} />
                <b className={`font-semibold ${passed ? 'text-mute' : ''}`}>{c.name}</b>
                {(c.facilities ?? []).map((f) => {
                  const Icon = facilityIcon[f]
                  return (
                    <span
                      key={f}
                      role="img"
                      aria-label={facilityLabel[f]}
                      title={facilityLabel[f]}
                      className={f === 'blankspot' || f === 'danger' ? 'text-warn' : 'text-leaf-deep'}
                    >
                      <Icon size={13} />
                    </span>
                  )
                })}
              </span>
              <span className="whitespace-nowrap text-[11.5px] text-mute">
                {c.type === 'basecamp' ? 'Titik awal' : c.type === 'summit' ? 'Puncak' : (c.distance ?? '')}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function SettingRow({ title, text, children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <b className="block text-[12.5px]">{title}</b>
        {text && <span className="text-[11px] leading-snug text-mute">{text}</span>}
      </div>
      {children}
    </div>
  )
}

const toInput = (ms) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Hanya saat pengembangan (npm run dev), tidak ikut build produksi: memindahkan posisi palsu di sepanjang
// garis jalur supaya Mulai, jarak ke pos, deteksi puncak, dan kembali ke basecamp bisa dicoba dari rumah.
function DemoControls({ steps, sim, onChange }) {
  const btn = 'flex-1 rounded-lg border border-line bg-paper py-1.5 text-[11.5px] font-semibold disabled:opacity-40'
  const step = sim?.step ?? -1
  const move = (delta) => onChange({ step: Math.min(steps, Math.max(0, step + delta)), at: Date.now() })
  return (
    <div className="mt-3 rounded-xl border border-dashed border-line px-3 py-2">
      <p className="mb-1.5 text-[10.5px] text-mute">
        Mode demo (hanya saat pengembangan){sim ? ` · langkah ${sim.step}/${steps}` : ''}
      </p>
      <div className="flex gap-2">
        <button type="button" className={btn} disabled={step <= 0} onClick={() => move(-1)}>
          Turun
        </button>
        <button type="button" className={btn} disabled={step >= steps} onClick={() => move(1)}>
          {sim ? 'Naik' : 'Mulai demo'}
        </button>
        <button type="button" className={btn} disabled={!sim} onClick={() => onChange(null)}>
          Stop
        </button>
      </div>
    </div>
  )
}

export default function HikePanel({
  routeMap,
  hike,
  live,
  position,
  nav,
  online,
  download,
  canDownload,
  contact,
  keepAwake,
  wakeLockSupported,
  batterySaver,
  onBatterySaver,
  minimized,
  onMinimizedChange,
  demo,
  onDownload,
  onRemoveMap,
  onStartLive,
  onStopLive,
  onStart,
  onFinish,
  onSetStartedAt,
  onSetTurnaround,
  onKeepAwake,
  onFocus,
}) {
  const now = useNow(hike ? 1000 : null)
  const drag = useDragControls()
  const [legendOpen, setLegendOpen] = useState(false)
  // daftar pos dan pengaturan disembunyikan dulu supaya kartu tidak menutupi peta
  const [moreOpen, setMoreOpen] = useState(false)
  const liveOn = live.status === 'active' || live.status === 'waiting'
  const fig = hike ? hikeFigures({ hike, nav, position, live, now }) : null
  const ready = readinessOf({ download, live, position, nav, contact })

  const setMinimized = (value) => {
    haptic(10)
    onMinimizedChange(value)
  }

  return (
    <motion.section
      layout
      transition={spring}
      aria-label={hike ? 'Pendakian berjalan' : 'Persiapan pendakian'}
      drag={minimized ? false : 'y'}
      dragListener={false}
      dragControls={drag}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.04, bottom: 0.6 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > MINIMIZE_OFFSET || info.velocity.y > MINIMIZE_VELOCITY) setMinimized(true)
      }}
      style={{ borderRadius: minimized ? 22 : 24 }}
      className={`absolute inset-x-3 bottom-3 z-10 flex flex-col overflow-hidden bg-paper shadow-[0_-6px_24px_rgba(0,0,0,.16)] md:bottom-4 md:left-4 md:right-auto md:w-[390px] ${
        minimized ? '' : 'max-h-[74%] md:max-h-[calc(100%-110px)]'
      }`}
    >
      {minimized ? (
        <motion.button
          key="bar"
          layout="position"
          type="button"
          onClick={() => setMinimized(false)}
          whileTap={{ scale: 0.98 }}
          aria-label="Buka panel pendakian"
          aria-expanded={false}
          className="flex w-full items-center gap-3 px-4 py-3 text-left"
        >
          {hike ? (
            <>
              <span className="flex shrink-0 items-center gap-1.5">
                <Timer size={16} className="text-[#2E6FE0]" />
                <Ticker value={fig.elapsed} className="font-heading text-[18px] font-bold text-pine-deep" />
              </span>
              <span className="h-8 w-px shrink-0 bg-line" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-mute">
                  <Signpost size={11} className="text-leaf-deep" />
                  <span className="truncate">{fig.nextLabel}</span>
                </span>
                <span className="flex items-baseline gap-1.5">
                  <Ticker value={fig.nextValue} className="font-heading text-[15px] font-bold" />
                  <span className="truncate text-[11px] text-mute">{fig.nextSub}</span>
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="flex items-center justify-end gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-mute">
                  <Mountain size={11} className="text-leaf-deep" />
                  {fig.descending ? 'Basecamp' : 'Puncak'}
                </span>
                <Ticker value={fig.goalValue} className="font-heading text-[15px] font-bold" />
              </span>
            </>
          ) : (
            <>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pine text-white">
                <Flag size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-heading text-[14px]">Siap mendaki?</b>
                <span className="block truncate text-[11.5px] text-mute">
                  {ready}/3 siap · {routeMap.mountain.name} via {routeMap.route}
                </span>
              </span>
            </>
          )}
          <ChevronUp size={18} className="shrink-0 text-mute" />
        </motion.button>
      ) : (
        <motion.div
          key="card"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="flex min-h-0 flex-col"
        >
          {/* pegangan: ketuk atau geser ke bawah untuk menciutkan */}
          <button
            type="button"
            onPointerDown={(e) => drag.start(e)}
            onClick={() => setMinimized(true)}
            aria-label="Ciutkan panel"
            aria-expanded
            className="flex w-full shrink-0 touch-none flex-col items-center pb-1 pt-2.5"
          >
            <span className="h-1 w-10 rounded-full bg-line" />
            <ChevronDown size={16} className="mt-0.5 text-mute" />
          </button>

          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
            {hike ? (
              <>
                <AnimatePresence>
                  {hike.summitAt && (
                    <motion.p
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className="mb-3 flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E7F0E1] to-[#F3F7EF] px-3 py-2 text-[12px] font-semibold text-pine-deep"
                    >
                      <span className="flex size-6 items-center justify-center rounded-full bg-leaf-deep text-white">
                        <Flag size={13} />
                      </span>
                      Puncak tercapai {timeOf(hike.summitAt)} · menuju basecamp
                    </motion.p>
                  )}
                </AnimatePresence>
                <div className="grid grid-cols-[1fr_1.25fr_1fr] gap-2.5">
                  <StatTile icon={Timer} tone="time" label="Waktu" value={fig.elapsed} sub={`Mulai ${timeOf(hike.startedAt)}`} />
                  <StatTile icon={Signpost} label={fig.nextLabel} value={fig.nextValue} sub={fig.nextSub} />
                  <StatTile icon={Mountain} label={fig.goalLabel} value={fig.goalValue} sub={fig.goalSub} />
                </div>
                <ProgressLine progress={fig.progress} descending={fig.descending} />
                <SignalLine position={position} live={live} />
                {!liveOn && (
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={onStartLive}
                    disabled={live.status === 'unavailable'}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-pine py-3 text-[13px] font-semibold text-white disabled:opacity-40"
                  >
                    <MapPinned size={15} /> Nyalakan lokasi
                  </motion.button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-heading text-[17px] font-bold leading-tight">Siap mendaki?</h2>
                    <p className="truncate text-[11.5px] text-mute">
                      {routeMap.mountain.name} via {routeMap.route} · {routeMap.mountain.elevation.toLocaleString('id-ID')} mdpl
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-stone px-2.5 py-1 text-[11px] font-bold text-pine-deep">{ready}/3 siap</span>
                </div>
                <Readiness
                  download={download}
                  canDownload={canDownload}
                  online={online}
                  live={live}
                  position={position}
                  nav={nav}
                  contact={contact}
                  onDownload={onDownload}
                  onStartLive={onStartLive}
                />
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  whileHover={{ y: -1 }}
                  type="button"
                  onClick={onStart}
                  className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-pine py-3.5 text-[14px] font-bold text-white shadow-[0_6px_16px_rgba(31,58,46,.28)]"
                >
                  <Flag size={17} /> Mulai Pendakian
                </motion.button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className="mt-3 flex w-full items-center justify-between rounded-xl bg-stone px-3.5 py-2.5 text-[12.5px] font-semibold text-pine-deep"
            >
              {hike ? 'Pos, pengaturan, dan selesai' : 'Pos dan pengaturan'}
              <motion.span animate={{ rotate: moreOpen ? 180 : 0 }} transition={spring}>
                <ChevronDown size={16} />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {moreOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="mt-3 text-xs font-semibold text-mute">Pos di jalur ini</p>
                  <Checkpoints checkpoints={routeMap.checkpoints} nav={nav} descending={Boolean(hike?.summitAt)} onFocus={onFocus} />

                  <div className="mt-2 divide-y divide-dashed divide-line border-t border-line">
                    {hike && (
                      <SettingRow title="Jam mulai" text="Lupa menekan Mulai? Ubah ke jam sebenarnya.">
                        <input
                          type="time"
                          aria-label="Jam mulai"
                          value={toInput(hike.startedAt)}
                          onChange={(e) => {
                            const [h, m] = e.target.value.split(':').map(Number)
                            if (!Number.isInteger(h)) return
                            const d = new Date(hike.startedAt)
                            d.setHours(h, m, 0, 0)
                            if (d.getTime() <= Date.now()) onSetStartedAt(d.getTime())
                          }}
                          className="rounded-lg border border-line px-2 py-1 text-[12.5px]"
                        />
                      </SettingRow>
                    )}
                    {hike && (
                      <SettingRow title="Jam putar balik" text="Diingatkan 30 menit sebelumnya bila belum sampai puncak.">
                        <input
                          type="time"
                          aria-label="Jam putar balik"
                          value={hike.turnaroundAt ? toInput(hike.turnaroundAt) : ''}
                          onChange={(e) => onSetTurnaround(e.target.value)}
                          className="rounded-lg border border-line px-2 py-1 text-[12.5px]"
                        />
                      </SettingRow>
                    )}
                    <SettingRow
                      title="Hemat baterai"
                      text="Posisi diambil tiap 45 detik, layar boleh mati, tampilan 3D mati. Jejak jadi lebih kasar."
                    >
                      <Toggle checked={batterySaver} onChange={onBatterySaver} label="Hemat baterai" />
                    </SettingRow>
                    {wakeLockSupported && (
                      <SettingRow
                        title="Layar tetap menyala"
                        text={
                          batterySaver
                            ? 'Dimatikan selama hemat baterai.'
                            : 'Lokasi berhenti terekam saat layar mati. Lebih boros baterai.'
                        }
                      >
                        <Toggle
                          checked={keepAwake && !batterySaver}
                          onChange={onKeepAwake}
                          disabled={batterySaver}
                          label="Layar tetap menyala"
                        />
                      </SettingRow>
                    )}
                    <SettingRow title="Live Location" text="Hanya berjalan selama halaman ini terbuka.">
                      <Toggle
                        checked={liveOn}
                        onChange={(on) => (on ? onStartLive() : onStopLive())}
                        disabled={live.status === 'unavailable'}
                        label="Live Location"
                      />
                    </SettingRow>
                    {download.saved && (
                      <SettingRow title="Peta offline" text={`Tersimpan di perangkat · ${formatBytes(download.saved.bytes)}`}>
                        <motion.button
                          whileTap={{ scale: 0.94 }}
                          type="button"
                          onClick={onRemoveMap}
                          disabled={download.phase !== 'idle'}
                          className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11.5px] font-semibold text-warn disabled:opacity-50"
                        >
                          <Trash2 size={13} /> Hapus
                        </motion.button>
                      </SettingRow>
                    )}
                    {!download.saved && hike && canDownload && (
                      <SettingRow title="Peta offline" text="Belum diunduh.">
                        <motion.button
                          whileTap={{ scale: 0.94 }}
                          type="button"
                          onClick={onDownload}
                          disabled={!online || download.phase !== 'idle'}
                          className="flex items-center gap-1 rounded-full bg-leaf px-3 py-1.5 text-[11.5px] font-semibold text-[#12210F] disabled:opacity-50"
                        >
                          <CloudDownload size={13} /> Unduh
                        </motion.button>
                      </SettingRow>
                    )}
                    {contact?.phone && (
                      <SettingRow title={contact.name ?? 'Basecamp'} text={contact.phone}>
                        <a href={`tel:${contact.phone}`} className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11.5px] font-semibold">
                          <PhoneCall size={13} /> Telepon
                        </a>
                      </SettingRow>
                    )}
                    <SettingRow title="Keterangan ikon" text="Arti ikon fasilitas di label pos.">
                      <button
                        type="button"
                        onClick={() => setLegendOpen((v) => !v)}
                        aria-expanded={legendOpen}
                        className="rounded-full border border-line px-3 py-1.5 text-[11.5px] font-semibold"
                      >
                        {legendOpen ? 'Tutup' : 'Lihat'}
                      </button>
                    </SettingRow>
                    {legendOpen && <MapLegend inline />}
                  </div>

                  {hike && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={onFinish}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-pine py-3 text-[13px] font-semibold text-pine-deep"
                    >
                      <Check size={15} /> Selesai Pendakian
                    </motion.button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {demo && <DemoControls steps={demo.steps} sim={demo.sim} onChange={demo.onChange} />}
          </div>
        </motion.div>
      )}
    </motion.section>
  )
}

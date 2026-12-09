import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  BatteryLow,
  BatteryMedium,
  Leaf,
  Check,
  Download,
  Flag,
  LocateFixed,
  MapPinned,
  Navigation,
  Siren,
  Trash2,
  TriangleAlert,
  WifiOff,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import LeafletMap from '../../components/map/LeafletMap'
import HikePanel from '../../components/map/HikePanel'
import { FinishSheet, SosSheet, StartSheet } from '../../components/map/HikeSheets'
import StateScreen from '../../components/public/StateScreen'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { getRouteMap } from '../../api/routeMap'
import { confirmLogbookDraft } from '../../api/logbook'
import { useAsync } from '../../hooks/useAsync'
import { useBack } from '../../hooks/useBack'
import { useBattery } from '../../hooks/useBattery'
import { useHikeSession } from '../../hooks/useHikeSession'
import { SAVER_INTERVAL_MS, useLiveLocation } from '../../hooks/useLiveLocation'
import { useMapDownload } from '../../hooks/useMapDownload'
import { useNow } from '../../hooks/useNow'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { supportsWakeLock, useWakeLock } from '../../hooks/useWakeLock'
import { formatBytes, formatDistance } from '../../utils/geo'
import { haptic } from '../../utils/haptic'
import { continuousAngle, cumulativeDistances, navigate as navigateRoute, routeHeading, timeOf, timeToday } from '../../utils/hike'
import { MAP_MAX_ZOOM, TILE_NATIVE_MAX_ZOOM, supportsOfflineMaps } from '../../utils/offlineMaps'
import { FREE_OFFLINE_MAPS, getSavedMaps, mapIdOf } from '../../utils/savedMaps'

const KEEP_AWAKE_KEY = 'sg:keepAwake'
const SAVER_KEY = 'sg:batterySaver'
// diingatkan sebelum jam putar balik
const TURNAROUND_WARN_MS = 30 * 60 * 1000
// pendakian yang berjalan selama ini kemungkinan lupa diselesaikan
const FORGOTTEN_MS = 18 * 60 * 60 * 1000
// langkah posisi palsu mode demo
const DEMO_STEPS = 12

const roundBtn =
  'flex items-center justify-center rounded-full bg-paper text-ink shadow-[0_4px_14px_rgba(0,0,0,.18)]'

function MapSkeleton() {
  return (
    <div className="h-dvh animate-pulse bg-line" aria-busy="true" aria-label="Memuat peta">
      <div className="absolute inset-x-3 bottom-3 h-[230px] rounded-[20px] bg-paper md:bottom-4 md:left-4 md:right-auto md:w-[380px]" />
    </div>
  )
}

function Chip({ tone = 'plain', icon: Icon, children }) {
  const tones = {
    plain: 'bg-white/90 text-pine-deep',
    ok: 'bg-[#E7F0E1] text-pine-deep',
    warn: 'bg-warnbg text-warn',
  }
  return (
    <span className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${tones[tone]}`}>
      <Icon size={12} />
      {children}
    </span>
  )
}

// pita singkat di bawah bar atas; hanya satu yang tampil (yang terpenting) supaya peta tidak tertutup
function Banner({ banner, onDismiss }) {
  const warn = banner.tone === 'warn'
  return (
    <motion.div
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      role={warn ? 'alert' : 'status'}
      className={`absolute left-3 right-[62px] top-[68px] z-20 flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-[0_6px_18px_rgba(0,0,0,.16)] md:left-1/2 md:right-auto md:w-[440px] md:-translate-x-1/2 ${
        warn ? 'bg-warn text-white' : 'bg-pine text-white'
      }`}
    >
      <banner.icon size={17} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[12.5px] leading-snug">
        <b className="block">{banner.title}</b>
        {banner.text && <span className="opacity-90">{banner.text}</span>}
      </div>
      {banner.action && (
        <button type="button" onClick={banner.action.onClick} className="shrink-0 self-center rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-pine-deep">
          {banner.action.label}
        </button>
      )}
      {banner.dismissible !== false && (
        <button type="button" onClick={() => onDismiss(banner.key)} aria-label="Tutup pemberitahuan" className="-mr-1 shrink-0 self-center p-1 opacity-80">
          <X size={15} />
        </button>
      )}
    </motion.div>
  )
}

// Kompas: jarum merah selalu menunjuk utara. Diketuk untuk berganti tampilan
// Atas (utara di atas, peta datar) ↔ Arah jalan (peta diputar searah jalan dan dimiringkan).
function CompassButton({ view, bearing, onToggle }) {
  const heading = view === 'heading'
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      whileTap={{ scale: 0.9 }}
      aria-label={heading ? 'Ganti ke tampilan atas (utara di atas)' : 'Ganti ke tampilan arah jalan'}
      aria-pressed={heading}
      className={`relative flex size-11 items-center justify-center rounded-full shadow-[0_4px_14px_rgba(0,0,0,.18)] ${
        heading ? 'bg-pine-deep' : 'bg-paper'
      }`}
    >
      <motion.svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        animate={{ rotate: heading ? -bearing : 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        aria-hidden="true"
      >
        <circle cx="13" cy="13" r="11.5" fill="none" stroke={heading ? '#ffffff44' : '#DCE4D8'} strokeWidth="1.5" />
        <path d="M13 3.5 L16.2 13 H9.8 Z" fill="#D9472B" />
        <path d="M13 22.5 L9.8 13 H16.2 Z" fill={heading ? '#ffffff' : '#9AA59E'} />
        <circle cx="13" cy="13" r="1.6" fill={heading ? '#142822' : '#ffffff'} />
      </motion.svg>
      <span
        className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[8.5px] font-bold leading-[14px] shadow-sm ${
          heading ? 'bg-leaf text-[#12210F]' : 'bg-pine text-white'
        }`}
      >
        {heading ? '3D' : 'U'}
      </span>
    </motion.button>
  )
}

function MapReady({ routeMap, goBack }) {
  const toast = useToast()
  const { isPro, isLoggedIn } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const mapRef = useRef(null)
  const online = useOnlineStatus()
  const battery = useBattery()
  const download = useMapDownload(routeMap)
  const mapId = mapIdOf(routeMap.mountain.id, routeMap.route)
  const cumulative = useMemo(() => cumulativeDistances(routeMap.path), [routeMap])
  // ?live=1 dan ?download=1 dikirim tombol di halaman detail gunung; dibaca sekali saat halaman dibuka
  // mode hemat baterai: GPS diambil berkala, layar boleh mati, tampilan 3D dimatikan
  const [saver, setSaverState] = useState(() => localStorage.getItem(SAVER_KEY) === '1')
  const live = useLiveLocation({ autoStart: searchParams.get('live') === '1', saver })
  const [follow, setFollow] = useState(false)
  // 'top' = utara di atas; 'heading' = searah jalan dan miring seperti navigasi
  const [view, setView] = useState('top')
  const [minimized, setMinimized] = useState(false)
  const [sheet, setSheet] = useState(null) // 'start' | 'sos' | 'finish-confirm' | { summary }
  const [dismissed, setDismissed] = useState(() => new Set())
  const [savingLogbook, setSavingLogbook] = useState(false)
  const [keepAwake, setKeepAwakeState] = useState(() => localStorage.getItem(KEEP_AWAKE_KEY) !== '0')
  const atMapLimit = () => !isPro && getSavedMaps().length >= FREE_OFFLINE_MAPS
  const [confirm, setConfirm] = useState(() => {
    if (searchParams.get('download') !== '1' || download.saved) return null
    return atMapLimit() ? 'limit' : 'download'
  })
  // posisi palsu untuk demo (hanya saat pengembangan, npm run dev): { step, at }
  const [sim, setSim] = useState(null)

  useEffect(() => {
    if (!searchParams.has('live') && !searchParams.has('download')) return
    const next = new URLSearchParams(searchParams)
    next.delete('live')
    next.delete('download')
    setSearchParams(next, { replace: true })
    // hanya saat halaman dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canDownload = supportsOfflineMaps()
  const simIndex = sim ? Math.round((sim.step / DEMO_STEPS) * (routeMap.path.length - 1)) : null
  const position = sim
    ? { lat: routeMap.path[simIndex][0], lng: routeMap.path[simIndex][1], accuracy: 12, altitude: null, timestamp: sim.at }
    : live.position
  const liveState = sim ? { ...live, status: 'active', weakSignal: false } : live

  // arah (naik/turun) bergantung pada puncak yang sudah tercatat, jadi navigasi dihitung dua kali bila perlu
  const firstNav = position ? navigateRoute(routeMap, cumulative, position) : null
  const session = useHikeSession({
    routeMap,
    mapId,
    position,
    nav: firstNav,
    online,
    isLoggedIn,
    onSummit: useCallback(() => {
      haptic(60)
      toast.success('Kamu sampai di puncak! Hati-hati saat turun.')
    }, [toast]),
  })
  const { hike } = session
  const nav = position && hike?.summitAt ? navigateRoute(routeMap, cumulative, position, { descending: true }) : firstNav

  // arah jalan: dari garis jalur (stabil) bila dekat jalur, selain itu dari GPS; dibuat bersambung untuk animasi putar
  const rawHeading =
    position && nav && !nav.isFar
      ? routeHeading(routeMap, cumulative, nav.index, Boolean(hike?.summitAt))
      : (position?.heading ?? null)
  // disimpan sebagai state yang disesuaikan saat render (pola "state turunan" React); arah terakhir tetap
  // dipakai bila arah baru belum diketahui, misalnya saat berhenti
  const [heading, setHeading] = useState(null)
  if (rawHeading != null) {
    const next = continuousAngle(heading, rawHeading)
    if (heading == null || Math.abs(next - heading) >= 1) setHeading(next)
  }

  // saat offline hanya tile hasil unduhan yang ada, jadi zoom di atasnya memakai tile itu yang diperbesar
  const nativeMaxZoom = online ? TILE_NATIVE_MAX_ZOOM : (download.saved?.zMax ?? MAP_MAX_ZOOM)

  const toggleView = () => {
    haptic(12)
    if (view === 'heading') {
      setView('top')
      return
    }
    if (saver) {
      toast.error('Tampilan 3D dimatikan selama mode hemat baterai')
      return
    }
    if (!position) {
      if (live.status === 'idle' || live.status === 'error') startLive()
      toast.success('Tampilan arah jalan aktif setelah posisimu ditemukan')
      return
    }
    setView('heading')
    setFollow(true)
    // seperti navigasi: peta diberi ruang sebanyak mungkin, panel tetap bisa dibuka dengan mengetuk bar
    setMinimized(true)
  }

  useWakeLock(Boolean(hike) && keepAwake && !saver)
  const setKeepAwake = (on) => {
    localStorage.setItem(KEEP_AWAKE_KEY, on ? '1' : '0')
    setKeepAwakeState(on)
  }
  const setSaver = (on) => {
    localStorage.setItem(SAVER_KEY, on ? '1' : '0')
    setSaverState(on)
    if (on) {
      setView('top')
      toast.success(`Hemat baterai aktif: posisi diperbarui tiap ${SAVER_INTERVAL_MS / 1000} detik`)
    } else {
      toast.success('Hemat baterai mati: posisi kembali diperbarui terus')
    }
  }

  const requestDownload = () => {
    if (!online) {
      toast.error('Kamu sedang offline. Sambungkan internet untuk mengunduh peta.')
      return
    }
    if (atMapLimit()) {
      setConfirm('limit')
      return
    }
    setConfirm('download')
  }

  const startLive = () => {
    setSim(null)
    live.start()
  }

  const locate = () => {
    if (!position) {
      if (live.status === 'idle' || live.status === 'error') startLive()
      mapRef.current?.fitRoute()
      return
    }
    if (view === 'heading') {
      setView('top')
      setFollow(false)
      mapRef.current?.fitRoute()
    } else if (follow) {
      setFollow(false)
      mapRef.current?.fitRoute()
    } else {
      setFollow(true)
      mapRef.current?.flyToUser()
    }
  }

  const startHike = ({ turnaroundAt }) => {
    session.start({ turnaroundAt })
    setSheet(null)
    haptic(20)
    if (live.status !== 'active' && live.status !== 'waiting' && !sim) live.start()
    setFollow(true)
    // peta diberi ruang: panel menjadi bar ringkas, bisa dibuka dengan mengetuknya
    setMinimized(true)
    toast.success('Pendakian dimulai. Hati-hati di jalan!')
  }

  const finishHike = () => {
    const summary = session.finish()
    setFollow(false)
    setView('top')
    setMinimized(false)
    // baru selesai: jangan langsung menawarkan mulai lagi
    setDismissed((d) => new Set(d).add('suggest-start'))
    setSheet(summary ? { summary } : null)
  }

  const saveLogbook = async (summary) => {
    setSavingLogbook(true)
    try {
      await confirmLogbookDraft(summary.draft.id)
      navigate(`/logbook/${summary.draft.id}`)
    } catch {
      toast.error('Gagal menyimpan. Draf tetap ada di halaman Logbook.')
      setSavingLogbook(false)
    }
  }

  // ---- pemberitahuan (diurutkan dari yang terpenting) ----
  const now = useNow(30000)
  const banners = []
  if (session.otherHike) {
    const o = session.otherHike
    banners.push({
      key: 'other',
      icon: Flag,
      title: `Pendakian ${o.mountainName} via ${o.route} masih berjalan`,
      text: `Dimulai ${new Date(o.startedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} pukul ${timeOf(o.startedAt)}.`,
      action: { label: 'Buka', onClick: () => navigate(`/mountain/${o.mountainId}/map?route=${encodeURIComponent(o.route)}`) },
    })
  }
  if (nav && !nav.isFar && nav.isOffRoute && (hike || liveState.status === 'active')) {
    banners.push({
      key: `off:${Math.round(nav.offRoute / 100)}`,
      tone: 'warn',
      icon: TriangleAlert,
      title: `Kamu ±${formatDistance(nav.offRoute)} dari jalur`,
      text: 'Periksa arahmu. Kembali ke garis jalur bila ragu.',
    })
  }
  if (hike?.turnaroundAt && !hike.summitAt && now >= hike.turnaroundAt - TURNAROUND_WARN_MS) {
    const passed = now >= hike.turnaroundAt
    banners.push({
      key: passed ? 'turn-passed' : 'turn-soon',
      tone: passed ? 'warn' : 'plain',
      icon: TriangleAlert,
      title: passed
        ? `Sudah lewat jam putar balik (${timeOf(hike.turnaroundAt)})`
        : `Jam putar balik ${timeOf(hike.turnaroundAt)}, ${Math.max(1, Math.round((hike.turnaroundAt - now) / 60000))} menit lagi`,
      text: passed ? 'Pertimbangkan untuk turun sekarang agar tidak kemalaman.' : 'Siapkan diri untuk turun bila belum dekat puncak.',
    })
  }
  if (hike && now - hike.startedAt > FORGOTTEN_MS) {
    banners.push({
      key: 'forgotten',
      icon: Flag,
      title: 'Pendakian ini sudah berjalan lama',
      text: `Dimulai ${new Date(hike.startedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}. Lupa menekan Selesai?`,
      action: { label: 'Selesai', onClick: () => setSheet('finish-confirm') },
    })
  }
  if (hike?.summitAt && nav?.atBasecamp) {
    banners.push({
      key: 'back',
      icon: Check,
      title: 'Sudah kembali di basecamp?',
      text: 'Selesaikan pendakian untuk melihat ringkasannya.',
      action: { label: 'Selesai', onClick: () => setSheet('finish-confirm') },
    })
  }
  if (!hike && !session.otherHike && liveState.status === 'active' && nav && !nav.isFar && nav.offRoute < 300) {
    banners.push({
      key: 'suggest-start',
      icon: Flag,
      title: 'Sudah di jalur?',
      text: 'Mulai catat waktu dan jejak pendakianmu.',
      action: { label: 'Mulai', onClick: () => setSheet('start') },
    })
  }
  if (hike && battery && !battery.charging && battery.level <= 20) {
    banners.push({
      key: 'battery',
      tone: 'warn',
      icon: BatteryLow,
      title: `Baterai ${battery.level}%`,
      text: saver
        ? 'Hemat baterai sudah aktif. Turunkan kecerahan layar dan tutup aplikasi lain.'
        : 'Nyalakan hemat baterai supaya HP bertahan sampai turun.',
      ...(saver ? {} : { action: { label: 'Hemat', onClick: () => setSaver(true) } }),
    })
  }
  if (!online && !download.saved) {
    banners.push({
      key: 'offline',
      tone: 'warn',
      icon: WifiOff,
      title: 'Offline dan peta belum diunduh',
      text: 'Area peta bisa kosong, tapi garis jalur dan posisimu tetap tampil.',
    })
  }
  const banner = banners.find((b) => !dismissed.has(b.key))

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-stone">
      <LeafletMap
        ref={mapRef}
        routeMap={routeMap}
        user={position ? { lat: position.lat, lng: position.lng, accuracy: position.accuracy } : null}
        heading={heading}
        track={hike?.track}
        follow={follow}
        onFollowChange={setFollow}
        view={view}
        nativeMaxZoom={nativeMaxZoom}
        className="absolute inset-0"
      />

      {/* bar atas: kembali, nama jalur, status sinyal/peta/baterai */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2.5 bg-gradient-to-b from-black/45 via-black/20 to-transparent px-3 pb-6 pt-3">
        <button type="button" onClick={goBack} aria-label="Kembali" className={`${roundBtn} size-10 shrink-0`}>
          <ArrowLeft size={17} />
        </button>
        <div className="min-w-0 flex-1 text-white [text-shadow:0_1px_3px_rgba(0,0,0,.4)]">
          <h1 className="truncate font-heading text-[15px] font-bold leading-tight">{routeMap.mountain.name}</h1>
          <p className="truncate text-[11px] opacity-90">Via {routeMap.route}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {!online && <Chip tone={download.saved ? 'plain' : 'warn'} icon={WifiOff}>Offline</Chip>}
          {download.saved && <Chip tone="ok" icon={Check}>Peta offline</Chip>}
          {saver && (
            <Chip tone="ok" icon={Leaf}>
              Hemat
            </Chip>
          )}
          {battery && (
            <Chip tone={battery.level <= 20 && !battery.charging ? 'warn' : 'plain'} icon={battery.level <= 20 ? BatteryLow : BatteryMedium}>
              {battery.level}%
            </Chip>
          )}
        </div>
      </div>

      {/* tombol bulat di kanan: darurat, ikuti posisi, kompas (ganti tampilan) */}
      <div className="absolute right-3 top-[68px] z-20 flex flex-col gap-3">
        <motion.button
          type="button"
          onClick={() => {
            haptic(15)
            setSheet('sos')
          }}
          whileTap={{ scale: 0.9 }}
          aria-label="Darurat"
          className="relative flex size-11 items-center justify-center rounded-full bg-gradient-to-b from-[#E0623A] to-warn text-white shadow-[0_4px_14px_rgba(196,99,43,.45)]"
        >
          <Siren size={19} />
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-paper px-1.5 text-[8.5px] font-bold leading-[14px] text-warn shadow-sm">
            SOS
          </span>
        </motion.button>
        <motion.button
          type="button"
          onClick={locate}
          whileTap={{ scale: 0.9 }}
          aria-label={follow ? 'Berhenti mengikuti posisi' : 'Ikuti posisiku'}
          aria-pressed={follow}
          className={`${roundBtn} size-11 transition-colors ${follow ? '!bg-[#2E6FE0] !text-white' : ''}`}
        >
          {follow ? <Navigation size={18} className="fill-current" /> : <LocateFixed size={18} />}
        </motion.button>
        <CompassButton view={view} bearing={heading ?? 0} onToggle={toggleView} />
      </div>

      <AnimatePresence>
        {banner && <Banner key={banner.key} banner={banner} onDismiss={(key) => setDismissed((s) => new Set(s).add(key))} />}
      </AnimatePresence>

      <HikePanel
        routeMap={routeMap}
        hike={hike}
        live={liveState}
        position={position}
        nav={nav}
        online={online}
        download={download}
        canDownload={canDownload}
        contact={routeMap.contact ?? null}
        keepAwake={keepAwake}
        wakeLockSupported={supportsWakeLock()}
        batterySaver={saver}
        onBatterySaver={setSaver}
        minimized={minimized}
        onMinimizedChange={setMinimized}
        demo={import.meta.env.DEV ? { steps: DEMO_STEPS, sim, onChange: setSim } : null}
        onDownload={requestDownload}
        onRemoveMap={() => setConfirm('remove')}
        onStartLive={startLive}
        onStopLive={() => {
          setSim(null)
          setFollow(false)
          live.stop()
        }}
        onStart={() => setSheet('start')}
        onFinish={() => setSheet('finish-confirm')}
        onSetStartedAt={session.setStartedAt}
        onSetTurnaround={(text) => session.setTurnaround(text ? timeToday(text, hike?.startedAt) : null)}
        onKeepAwake={setKeepAwake}
        onFocus={(c) => {
          setFollow(false)
          mapRef.current?.focusPoint(c.lat, c.lng)
        }}
      />

      {sheet === 'start' && (
        <StartSheet
          saved={Boolean(download.saved)}
          wakeLockSupported={supportsWakeLock()}
          keepAwake={keepAwake}
          onKeepAwake={setKeepAwake}
          batterySaver={saver}
          onBatterySaver={setSaver}
          onStart={startHike}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'sos' && (
        <SosSheet
          routeMap={routeMap}
          position={position}
          contact={routeMap.contact ?? null}
          live={liveState}
          onStartLive={startLive}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'finish-confirm' && (
        <ConfirmDialog
          icon={Flag}
          title="Selesaikan pendakian?"
          confirmLabel="Ya, Selesai"
          onConfirm={finishHike}
          onCancel={() => setSheet(null)}
        >
          {hike?.summitAt
            ? 'Waktu dan jejak berhenti dicatat. Pendakianmu sudah tercatat sampai puncak.'
            : 'Puncak belum tercatat oleh GPS. Bila diselesaikan sekarang, pendakian ini tidak masuk Logbook otomatis.'}
        </ConfirmDialog>
      )}
      {sheet?.summary && (
        <FinishSheet
          summary={sheet.summary}
          isLoggedIn={isLoggedIn}
          saving={savingLogbook}
          onSaveLogbook={() => saveLogbook(sheet.summary)}
          onClose={() => setSheet(null)}
        />
      )}

      {confirm === 'download' && (
        <ConfirmDialog
          icon={Download}
          title="Unduh peta jalur ini?"
          confirmLabel="Unduh"
          onConfirm={() => {
            setConfirm(null)
            download.start()
          }}
          onCancel={() => setConfirm(null)}
        >
          Peta <b>{routeMap.mountain.name} via {routeMap.route}</b> akan disimpan di perangkat ini supaya bisa dipakai
          tanpa internet. Ukurannya sekitar <b>{formatBytes(download.plan.estimatedBytes)}</b> (
          {download.plan.count} potongan peta). Sebaiknya unduh saat terhubung Wi-Fi.
        </ConfirmDialog>
      )}

      {confirm === 'limit' && (
        <ConfirmDialog
          icon={Download}
          title="Batas peta offline tercapai"
          confirmLabel="Buka Peta Tersimpan"
          onConfirm={() => navigate('/saved-maps')}
          onCancel={() => setConfirm(null)}
        >
          Paket Free bisa menyimpan <b>{FREE_OFFLINE_MAPS} peta offline</b>. Peta yang sudah ada tetap aman dan bisa
          dipakai. Hapus salah satu di Peta Tersimpan untuk mengunduh yang baru, atau{' '}
          <Link to="/pro" className="font-semibold text-leaf-deep">
            upgrade ke Pro
          </Link>{' '}
          untuk tanpa batas.
        </ConfirmDialog>
      )}

      {confirm === 'remove' && (
        <ConfirmDialog
          icon={Trash2}
          danger
          title="Hapus peta offline?"
          confirmLabel="Ya, Hapus"
          onConfirm={() => {
            setConfirm(null)
            download.remove()
          }}
          onCancel={() => setConfirm(null)}
        >
          Peta <b>{routeMap.mountain.name} via {routeMap.route}</b> dihapus dari perangkat ini.
          {hike ? ' Kamu sedang mendaki: tanpa sinyal, peta tidak bisa diunduh lagi.' : ' Kamu bisa mengunduhnya lagi saat online.'}
        </ConfirmDialog>
      )}
    </div>
  )
}

function MapContent({ id, route }) {
  const goBack = useBack(`/mountain/${id}`)
  const { data, error, loading, reload } = useAsync(
    () =>
      route
        ? getRouteMap(id, route)
        : Promise.reject(Object.assign(new Error('Jalur belum dipilih'), { status: 404 })),
    [id, route],
  )

  if (loading) return <MapSkeleton />
  if (error) {
    const notFound = error.status === 404
    return (
      <div className="min-h-dvh bg-stone">
        <div className="px-4 py-4">
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className="flex size-9 items-center justify-center rounded-full border border-line bg-paper"
          >
            <ArrowLeft size={16} />
          </button>
        </div>
        <StateScreen
          icon={notFound ? MapPinned : TriangleAlert}
          title={notFound ? 'Peta jalur belum tersedia' : 'Gagal memuat peta'}
          text={
            notFound
              ? 'Peta untuk jalur ini belum dipetakan. Kamu tetap bisa melihat info pos di halaman gunung.'
              : 'Periksa koneksi lalu coba lagi.'
          }
          action={
            notFound ? (
              <Link
                to={`/mountain/${id}`}
                className="rounded-full bg-pine px-5 py-2.5 text-[13px] font-semibold text-white"
              >
                Ke Detail Gunung
              </Link>
            ) : (
              <button
                type="button"
                onClick={reload}
                className="rounded-full bg-pine px-5 py-2.5 text-[13px] font-semibold text-white"
              >
                Coba Lagi
              </button>
            )
          }
        />
      </div>
    )
  }
  return <MapReady routeMap={data} goBack={goBack} />
}

// Halaman ini terbuka untuk guest (tanpa login) karena peta offline dan Live Location termasuk fitur inti.
// key membuat seluruh state (unduhan, Live Location) dibuang saat berpindah jalur.
export default function MapPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const route = searchParams.get('route')
  return <MapContent key={`${id}:${route}`} id={id} route={route} />
}

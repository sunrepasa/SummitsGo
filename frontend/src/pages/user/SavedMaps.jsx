import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { CloudOff, Crown, Flag, HardDrive, Map as MapIcon, MapPinned, Search, Trash2, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import BackTopBar from '../../components/layout/BackTopBar'
import LeafletMap from '../../components/map/LeafletMap'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useBack } from '../../hooks/useBack'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { dateToIso, formatDateRange } from '../../utils/date'
import { formatBytes } from '../../utils/geo'
import { readHike } from '../../utils/hike'
import { readRouteData, removeOfflineMap } from '../../utils/offlineMaps'
import { FREE_OFFLINE_MAPS, getSavedMaps } from '../../utils/savedMaps'

const mapUrl = (m) => `/mountain/${m.mountainId}/map?route=${encodeURIComponent(m.route)}`

// pratinjau garis jalur dari data yang tersimpan di perangkat, jadi tetap tampil tanpa internet
function Thumb({ map }) {
  const { data, loading } = useAsync(() => readRouteData(map.id), [map.id])
  return (
    <div className="relative h-[120px] overflow-hidden bg-[#DDE7D8] md:h-[140px]">
      {data ? (
        <LeafletMap routeMap={data} preview className="pointer-events-none absolute inset-0" />
      ) : (
        <span className={`absolute inset-0 flex items-center justify-center text-pine/60 ${loading ? 'animate-pulse' : ''}`}>
          <MapIcon size={28} />
        </span>
      )}
      <span className="absolute left-2.5 top-2.5 z-[500] flex items-center gap-1 rounded-full bg-paper/95 px-2 py-0.5 text-[10.5px] font-bold text-leaf-deep shadow-sm">
        <CloudOff size={11} /> Siap offline
      </span>
    </div>
  )
}

function SavedMapCard({ map, hiking, onDelete }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -2 }}
      className="overflow-hidden rounded-[18px] border border-line bg-paper shadow-[0_1px_2px_rgba(0,0,0,.04)]"
    >
      <Link to={mapUrl(map)} aria-label={`Buka peta ${map.mountainName} via ${map.route}`} className="block">
        <Thumb map={map} />
      </Link>
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <b className="block truncate font-heading text-[15px]">{map.mountainName}</b>
            <span className="block truncate text-[12px] text-mute">Via {map.route}</span>
          </div>
          {hiking && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#E7F0E1] px-2 py-0.5 text-[10.5px] font-bold text-pine-deep">
              <span className="size-1.5 animate-pulse rounded-full bg-leaf-deep" /> Sedang mendaki
            </span>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-mute">
          {formatBytes(map.bytes)} · {map.tileCount} potongan · diunduh {formatDateRange(dateToIso(new Date(map.savedAt)))}
        </p>
        <div className="mt-3 flex gap-2">
          <motion.div whileTap={{ scale: 0.97 }} className="flex-1">
            <Link
              to={mapUrl(map)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-pine py-2.5 text-[12.5px] font-semibold text-white"
            >
              {hiking ? <Flag size={14} /> : <MapPinned size={14} />}
              {hiking ? 'Lanjutkan Pendakian' : 'Buka Peta'}
            </Link>
          </motion.div>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => onDelete(map)}
            aria-label={`Hapus peta ${map.mountainName} via ${map.route}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line text-warn"
          >
            <Trash2 size={16} />
          </motion.button>
        </div>
      </div>
    </motion.li>
  )
}

function StorageSummary({ maps, isPro }) {
  const [estimate, setEstimate] = useState(null)
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((e) => setEstimate(e))
      .catch(() => {})
  }, [maps.length])

  const total = maps.reduce((sum, m) => sum + m.bytes, 0)
  const limitText = isPro ? 'Pro · tanpa batas' : `${maps.length}/${FREE_OFFLINE_MAPS} peta (Free)`
  const usedRatio = isPro ? null : Math.min(1, maps.length / FREE_OFFLINE_MAPS)

  return (
    <div className="mb-4 rounded-[18px] bg-gradient-to-br from-pine to-pine-deep p-4 text-white md:mb-5 md:p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-white/12">
          <HardDrive size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block font-heading text-[18px] leading-tight">{formatBytes(total)}</b>
          <span className="text-[11.5px] opacity-80">
            {maps.length} peta
            {estimate?.quota ? ` · browser memakai ${formatBytes(estimate.usage ?? 0)}` : ''}
          </span>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold">
          {isPro && <Crown size={12} />}
          {limitText}
        </span>
      </div>
      {usedRatio != null && (
        <>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <motion.div
              className={`h-full rounded-full ${usedRatio >= 1 ? 'bg-[#F2A66B]' : 'bg-leaf'}`}
              initial={{ width: 0 }}
              animate={{ width: `${usedRatio * 100}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          {usedRatio >= 1 && (
            <p className="mt-2 text-[11.5px] opacity-90">
              Batas tercapai. Hapus salah satu untuk mengunduh yang baru, atau{' '}
              <Link to="/pro" className="font-bold underline underline-offset-2">
                upgrade ke Pro
              </Link>
              .
            </p>
          )}
        </>
      )}
    </div>
  )
}

// Daftar peta offline di perangkat ini. Terbuka untuk guest karena unduh peta tidak butuh login;
// peta tersimpan di browser perangkat, jadi tidak ikut berpindah bersama akun.
export default function SavedMaps() {
  const toast = useToast()
  const { isPro } = useAuth()
  const goBack = useBack('/')
  const online = useOnlineStatus()
  const [maps, setMaps] = useState(getSavedMaps)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const hikingMapId = readHike()?.mapId ?? null

  const doDelete = async () => {
    setDeleting(true)
    try {
      await removeOfflineMap(toDelete)
      setMaps(getSavedMaps())
      toast.success('Peta offline dihapus')
    } catch {
      toast.error('Gagal menghapus peta offline. Coba lagi.')
    } finally {
      setDeleting(false)
      setToDelete(null)
    }
  }

  return (
    <>
      <BackTopBar onBack={goBack} title="Peta Tersimpan" />

      <div className="px-5 pb-8 md:px-0">
        <h1 className="hidden pt-8 font-heading text-2xl font-bold md:block">Peta Tersimpan</h1>
        <p className="mb-4 mt-3 text-xs leading-normal text-mute md:mb-5 md:mt-1.5 md:text-[13px]">
          Peta yang diunduh bisa dibuka tanpa sinyal, lengkap dengan garis jalur, pos, dan posisimu.
        </p>

        {!online && (
          <p className="mb-4 flex items-start gap-2 rounded-xl bg-warnbg px-3 py-2.5 text-[11.5px] leading-normal text-warn">
            <WifiOff size={14} className="mt-px shrink-0" />
            Kamu sedang offline. Semua peta di bawah tetap bisa dibuka.
          </p>
        )}

        {maps.length === 0 ? (
          <div className="px-[30px] py-[60px] text-center text-mute md:rounded-[18px] md:border md:border-dashed md:border-line md:bg-paper md:py-[80px]">
            <div className="relative mx-auto mb-4 size-20">
              <span className="absolute inset-0 rotate-[-8deg] rounded-2xl bg-[#E7F0E1]" />
              <span className="absolute inset-0 flex rotate-[6deg] items-center justify-center rounded-2xl border border-line bg-paper text-leaf-deep shadow-sm">
                <CloudOff size={30} strokeWidth={1.6} />
              </span>
            </div>
            <h2 className="mb-1.5 font-heading text-[16px] text-ink md:text-[17px]">Belum ada peta tersimpan</h2>
            <p className="mx-auto mb-5 max-w-[300px] text-xs leading-normal md:text-[13px]">
              Sinyal biasanya hilang setelah basecamp. Unduh peta jalur dari halaman gunung sebelum berangkat.
            </p>
            <Link to="/search" className="inline-flex items-center gap-1.5 rounded-full bg-pine px-5 py-2.5 text-[13px] font-semibold text-white">
              <Search size={14} /> Cari Gunung
            </Link>
          </div>
        ) : (
          <>
            <StorageSummary maps={maps} isPro={isPro} />
            <ul className="grid gap-3 sm:grid-cols-2">
              {maps.map((m) => (
                <SavedMapCard key={m.id} map={m} hiking={m.id === hikingMapId} onDelete={setToDelete} />
              ))}
            </ul>
          </>
        )}
      </div>

      {toDelete && (
        <ConfirmDialog
          icon={Trash2}
          danger
          title="Hapus peta offline?"
          confirmLabel="Ya, Hapus"
          busy={deleting}
          busyLabel="Menghapus..."
          onConfirm={doDelete}
          onCancel={() => setToDelete(null)}
        >
          Peta <b>{toDelete.mountainName} via {toDelete.route}</b> dihapus dari perangkat ini.
          {toDelete.id === hikingMapId
            ? ' Peta ini sedang dipakai untuk pendakian yang berjalan; tanpa sinyal, peta tidak bisa diunduh lagi.'
            : ' Kamu bisa mengunduhnya lagi kapan saja saat online.'}
        </ConfirmDialog>
      )}
    </>
  )
}

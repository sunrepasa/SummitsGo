import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import TodoCard from '../../components/admin/dashboard/TodoCard'
import KpiGrid from '../../components/admin/dashboard/KpiGrid'
import ActivityChart from '../../components/admin/dashboard/ActivityChart'
import MountainStatusCard from '../../components/admin/dashboard/MountainStatusCard'
import MountainReport from '../../components/admin/dashboard/MountainReport'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { getAdminStats } from '../../api/admin'
import { errorText } from '../../utils/errors'
import { shortDay } from '../../utils/adminStats'

const RANGES = [7, 30, 90]

const today = () =>
  new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })

// from/to dari backend berupa tanggal ISO; cukup bagian tanggalnya
const rangeOf = (stats) => (stats ? `${shortDay(stats.from.slice(0, 10))} – ${shortDay(stats.to.slice(0, 10))}` : '')

function RangeSwitch({ days, onChange, dark }) {
  return (
    <div role="tablist" aria-label="Rentang waktu" className={`inline-flex rounded-xl p-[3px] ${dark ? 'bg-white/10' : 'border border-line bg-paper'}`}>
      {RANGES.map((d) => {
        const on = d === days
        return (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(d)}
            className={`rounded-[9px] px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              on ? (dark ? 'bg-white text-pine-deep' : 'bg-pine text-white') : dark ? 'text-[#CFE0D5]' : 'text-mute'
            }`}
          >
            {d} hari
          </button>
        )
      })}
    </div>
  )
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat dashboard">
      {[120, 180, 260].map((h) => (
        <div key={h} className="animate-pulse rounded-2xl bg-line/60" style={{ height: h }} />
      ))}
    </div>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const [days, setDays] = useState(30)
  const { data: stats, error, loading, reload } = useAsync(() => getAdminStats(days), [days])
  const range = rangeOf(stats)
  const first = user?.name?.split(' ')[0] ?? 'Admin'

  return (
    <>
      <AdminTopBar />
      {/* hero mobile */}
      <div className="bg-gradient-to-br from-pine-deep to-pine px-5 pb-5 pt-4 text-white lg:hidden">
        <small className="text-[11.5px] capitalize text-[#B9CDC1]">{today()}</small>
        <h1 className="mt-0.5 font-heading text-[22px] font-bold">Halo, {first}</h1>
        <div className="mt-3">
          <RangeSwitch days={days} onChange={setDays} dark />
        </div>
        {range && <p className="mt-2 text-[11.5px] text-[#CFE0D5]">Menampilkan {range}</p>}
      </div>

      <div className="mx-auto max-w-[1240px] px-4 pt-4 lg:px-8 lg:pt-7">
        {/* kepala desktop */}
        <div className="mb-5 hidden items-end justify-between gap-4 lg:flex">
          <div>
            <small className="text-xs capitalize text-mute">{today()}</small>
            <h1 className="font-heading text-[26px] font-bold">Halo, {first}</h1>
            {range && <p className="text-[12.5px] text-mute">Menampilkan {range}</p>}
          </div>
          <RangeSwitch days={days} onChange={setDays} />
        </div>

        {loading && !stats && <Skeleton />}
        {error && (
          <div className="rounded-2xl border border-line bg-paper px-5 py-8 text-center">
            <b className="block font-heading text-[15px]">Gagal memuat dashboard</b>
            <p className="mt-1 text-[12.5px] text-mute">{errorText(error, 'Periksa koneksi lalu coba lagi.')}</p>
            <button
              type="button"
              onClick={reload}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[10px] bg-pine px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw size={13} />
              Coba Lagi
            </button>
          </div>
        )}
        {stats && (
          <div className={`space-y-5 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <div className="grid gap-5 lg:grid-cols-2">
              <TodoCard todo={stats.todo} />
              <KpiGrid summary={stats.summary} days={days} />
            </div>
            <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
              <ActivityChart chart={stats.chart} days={days} rangeText={range} />
              <MountainStatusCard mountains={stats.mountains} />
            </div>
            <MountainReport days={days} />
          </div>
        )}
      </div>
    </>
  )
}

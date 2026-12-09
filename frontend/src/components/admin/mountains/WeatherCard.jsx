import { useEffect, useState } from 'react'
import { CloudSun, MapPin, Pencil, RefreshCw, TriangleAlert } from 'lucide-react'
import { Card } from './MountainBits'
import { previewWeather } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import { TONE, WeatherIcon, dayLabel, updatedLabel } from '../../mountain/detail/weatherMeta'

function Forecast({ adm4 }) {
  const [state, setState] = useState({ key: null, data: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const key = `${adm4}#${attempt}`

  useEffect(() => {
    let cancelled = false
    previewWeather(adm4)
      .then((data) => !cancelled && setState({ key, data, error: null }))
      .catch((err) => !cancelled && setState({ key, data: null, error: errorText(err, 'Prakiraan BMKG belum bisa dimuat.') }))
    return () => {
      cancelled = true
    }
  }, [adm4, key])

  if (state.key !== key) {
    return (
      <div className="mt-3 animate-pulse space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 rounded-xl bg-line" />
        ))}
      </div>
    )
  }
  if (state.error) {
    return (
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-warnbg px-3 py-2.5 text-[11.5px] font-semibold text-warn">
        <span>{state.error}</span>
        <button type="button" onClick={() => setAttempt((a) => a + 1)} className="flex shrink-0 items-center gap-1 hover:underline">
          <RefreshCw size={13} /> Coba lagi
        </button>
      </div>
    )
  }

  const { days, alerts, updatedAt } = state.data
  return (
    <>
      {alerts?.length > 0 && (
        <p className="mt-3 flex gap-2 rounded-xl border border-[#F1C9B5] bg-warnbg px-3 py-2 text-[11.5px] text-warn">
          <TriangleAlert size={14} className="mt-px shrink-0" />
          <span>
            {alerts
              .slice(0, 2)
              .map((a) => `${a.desc ?? 'Cuaca buruk'} ${dayLabel(a.date).toLowerCase()} ${a.time}`)
              .join('; ')}
          </span>
        </p>
      )}
      <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
        {days.slice(0, 3).map((d) => (
          <li key={d.date} className="flex items-center gap-3 px-3 py-2.5">
            <WeatherIcon icon={d.icon} size={20} className={`shrink-0 ${TONE[d.icon] ?? 'text-mute'}`} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[12.5px] font-semibold">{dayLabel(d.date)}</p>
              <p className="truncate text-[11px] text-mute">
                {d.desc ?? '–'}
                {d.rainMm > 0 && ` · hujan ${d.rainMm} mm`}
              </p>
            </div>
            <p className="shrink-0 text-[12.5px]">
              <b>{d.max ?? '–'}°</b> <span className="text-mute">/ {d.min ?? '–'}°</span>
            </p>
          </li>
        ))}
      </ul>
      {updatedLabel(updatedAt) && <p className="mt-2 text-[10.5px] text-mute">Sumber BMKG · diperbarui {updatedLabel(updatedAt)}</p>}
    </>
  )
}

// Kartu cuaca di Detail Gunung (admin): lokasi BMKG yang dipakai + prakiraan 3 hari seperti yang dilihat pendaki
export default function WeatherCard({ weather, onEdit }) {
  return (
    <Card title="Prakiraan Cuaca" icon={CloudSun}>
      {weather?.adm4 ? (
        <>
          <div className="flex items-start gap-2 text-[12.5px]">
            <MapPin size={15} className="mt-0.5 shrink-0 text-leaf-deep" />
            <div className="min-w-0">
              <b className="block">{weather.place || 'Lokasi cuaca'}</b>
              <span className="text-[11px] text-mute">Kode desa BMKG {weather.adm4}</span>
            </div>
          </div>
          <Forecast adm4={weather.adm4} />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-line px-3.5 py-3 text-[12px] text-mute">
          <p>Lokasi cuaca belum diatur, jadi pendaki melihat "Prakiraan cuaca belum tersedia".</p>
          {onEdit && (
            <button type="button" onClick={onEdit} className="mt-2 flex items-center gap-1 font-semibold text-pine hover:underline">
              <Pencil size={13} /> Atur di Edit Gunung
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

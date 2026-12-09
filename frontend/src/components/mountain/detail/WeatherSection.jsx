import { createElement, useState } from 'react'
import { motion } from 'motion/react'
import {
  CloudLightning,
  Cloud,
  CloudFog,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSun,
  Droplets,
  Moon,
  Sun,
  TriangleAlert,
  Umbrella,
  Wind,
} from 'lucide-react'
import Section from './Section'

// ikon per jenis cuaca dari backend (kode BMKG sudah dipetakan di server); malam memakai bulan
const ICONS = {
  sun: [Sun, Moon],
  partly: [CloudSun, CloudMoon],
  cloud: [Cloud, Cloud],
  fog: [CloudFog, CloudFog],
  rain: [CloudRain, CloudRain],
  'heavy-rain': [CloudRainWind, CloudRainWind],
  storm: [CloudLightning, CloudLightning],
}
const iconFor = (icon, night = false) => (ICONS[icon] ?? ICONS.cloud)[night ? 1 : 0]
const WeatherIcon = ({ icon, night, ...props }) => createElement(iconFor(icon, night), props)

// warna ikon: cerah hangat, hujan biru, petir/lebat jingga peringatan
const TONE = {
  sun: 'text-[#E0A93B]',
  partly: 'text-[#D49A2A]',
  cloud: 'text-mute',
  fog: 'text-mute',
  rain: 'text-[#3C7BBF]',
  'heavy-rain': 'text-[#2F5F99]',
  storm: 'text-warn',
}

const WIND = { N: 'Utara', NE: 'Timur Laut', E: 'Timur', SE: 'Tenggara', S: 'Selatan', SW: 'Barat Daya', W: 'Barat', NW: 'Barat Laut' }

// "2026-12-09" → "Hari ini" / "Besok" / "Jum"; tanggal dibaca sebagai siang UTC supaya tidak bergeser hari
const todayStr = () => new Date().toLocaleDateString('en-CA')
function dayLabel(date, short = false) {
  const today = todayStr()
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA')
  if (date === today) return 'Hari ini'
  if (date === tomorrow) return 'Besok'
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('id-ID', { weekday: short ? 'short' : 'long', timeZone: 'UTC' })
}
const updatedLabel = (iso) =>
  iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2">
      <Icon size={15} className="shrink-0 text-[#A9C2B4]" />
      <div className="leading-tight">
        <p className="text-[10.5px] text-[#A9C2B4]">{label}</p>
        <p className="text-[12.5px] font-semibold">{value}</p>
      </div>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-[132px] rounded-2xl bg-line" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[74px] rounded-xl bg-line" />
        ))}
      </div>
    </div>
  )
}

export default function WeatherSection({ state }) {
  const { data, error, loading } = state
  const [picked, setPicked] = useState(0)

  if (loading) return <Section title="Prakiraan Cuaca"><Skeleton /></Section>
  if (error) {
    return (
      <Section title="Prakiraan Cuaca">
        <p className="text-xs text-warn">Prakiraan cuaca BMKG sedang tidak bisa dimuat. Cek lagi nanti atau lihat langsung di situs BMKG.</p>
      </Section>
    )
  }
  if (!data?.available || !data.days?.length) {
    return (
      <Section title="Prakiraan Cuaca">
        <p className="rounded-xl border border-dashed border-line px-4 py-3.5 text-[12px] text-mute">
          Prakiraan cuaca untuk gunung ini belum tersedia. Cek prakiraan BMKG untuk desa basecamp sebelum berangkat.
        </p>
      </Section>
    )
  }

  const days = data.days.slice(0, 3)
  const day = days[Math.min(picked, days.length - 1)]
  // jam terdekat yang ditampilkan di kartu utama: slot pertama hari terpilih (untuk hari ini = paling dekat sekarang)
  // hari ini: slot terdekat dengan sekarang; hari lain: slot siang (paling dekat jam 13) supaya mewakili jam pendakian
  const now =
    day.date === todayStr()
      ? day.hours[0]
      : day.hours.reduce((best, h) => (Math.abs(parseInt(h.time) - 13) < Math.abs(parseInt(best.time) - 13) ? h : best), day.hours[0])
  const where = data.place || [data.location?.desa && `Desa ${data.location.desa}`, data.location?.kecamatan && `Kec. ${data.location.kecamatan}`].filter(Boolean).join(', ')
  const alerts = (data.alerts ?? []).slice(0, 2)

  return (
    <Section title="Prakiraan Cuaca">
      {alerts.length > 0 && (
        <div role="alert" className="mb-3 flex gap-2.5 rounded-xl border border-[#F1C9B5] bg-warnbg px-3.5 py-2.5 text-[12px] text-warn">
          <TriangleAlert size={16} className="mt-px shrink-0" />
          <p>
            <b>Waspada:</b>{' '}
            {alerts.map((a) => `${a.desc?.toLowerCase() ?? 'cuaca buruk'} ${dayLabel(a.date).toLowerCase()} sekitar ${a.time}`).join('; ')}. Rencanakan turun sebelum cuaca memburuk.
          </p>
        </div>
      )}

      {/* kartu utama: kondisi pada jam terdekat */}
      <motion.div
        key={day.date}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-2xl bg-linear-to-br from-pine to-pine-deep p-4 text-white md:p-5"
      >
        <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full opacity-[.12]">
          <path d="M0 40L0 26L40 12L70 22L110 4L150 20L185 10L225 24L265 8L300 20L340 6L400 22L400 40Z" fill="#A6DC8A" />
        </svg>
        <div className="relative flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 md:size-16">
            <WeatherIcon icon={now.icon} night={now.night} size={32} className="text-[#F3D98B]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#A9C2B4]">
              {dayLabel(day.date)} · {day.date === todayStr() ? 'sekitar' : 'pukul'} {now.time}
            </p>
            <p className="font-heading text-[30px] font-bold leading-none md:text-[34px]">{now.temp ?? '–'}°</p>
            <p className="mt-0.5 truncate text-[12.5px] text-[#DCEBD3]">{now.desc ?? '–'}</p>
          </div>
          <div className="text-right text-[11.5px] text-[#A9C2B4]">
            <p>
              Maks <b className="text-white">{day.max ?? '–'}°</b>
            </p>
            <p>
              Min <b className="text-white">{day.min ?? '–'}°</b>
            </p>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
          <Stat icon={Droplets} label="Kelembapan" value={now.humidity != null ? `${now.humidity}%` : '–'} />
          <Stat icon={Wind} label={`Angin${now.windFrom ? ` dari ${WIND[now.windFrom] ?? now.windFrom}` : ''}`} value={now.windKmh != null ? `${now.windKmh} km/j` : '–'} />
          <Stat icon={Umbrella} label="Hujan hari itu" value={`${day.rainMm ?? 0} mm`} />
        </div>
      </motion.div>

      {/* per jam (setiap 3 jam) untuk hari terpilih */}
      <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-0.5 md:mx-0 md:px-0">
        {day.hours.map((h) => {
          return (
            <div key={h.time} className="flex w-[62px] shrink-0 flex-col items-center rounded-xl border border-line bg-paper py-2.5">
              <span className="text-[10.5px] text-mute">{h.time}</span>
              <WeatherIcon icon={h.icon} night={h.night} size={19} className={`my-1.5 ${TONE[h.icon] ?? 'text-mute'}`} />
              <span className="text-[12.5px] font-semibold">{h.temp ?? '–'}°</span>
              {h.rainMm > 0 && <span className="mt-0.5 text-[9.5px] font-semibold text-[#3C7BBF]">{h.rainMm} mm</span>}
            </div>
          )
        })}
      </div>

      {/* pilihan hari */}
      <div role="tablist" aria-label="Pilih hari" className="mt-3 grid grid-cols-3 gap-2">
        {days.map((d, i) => {
          const on = d.date === day.date
          return (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setPicked(i)}
              className={`relative flex items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left transition-colors ${
                on ? 'border-pine bg-[#EEF4EA]' : 'border-line bg-paper hover:bg-stone'
              }`}
            >
              <WeatherIcon icon={d.icon} size={20} className={`shrink-0 ${TONE[d.icon] ?? 'text-mute'}`} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[11px] font-semibold">{dayLabel(d.date, true)}</span>
                <span className="text-[11px] text-mute">
                  {d.max ?? '–'}° / {d.min ?? '–'}°
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <p className="mt-2.5 text-[10.5px] leading-relaxed text-mute md:text-[11px]">
        Sumber: <b>BMKG</b>
        {where && ` · ${where}`}
        {updatedLabel(data.updatedAt) && ` · diperbarui ${updatedLabel(data.updatedAt)}`}. Prakiraan untuk area basecamp; di puncak suhu
        bisa jauh lebih dingin dan cuaca berubah cepat.
      </p>
    </Section>
  )
}

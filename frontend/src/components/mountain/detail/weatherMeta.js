import { createElement } from 'react'
import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudRainWind, CloudSun, Moon, Sun } from 'lucide-react'

// Ikon, warna, dan label prakiraan BMKG; dipakai halaman detail gunung dan panel admin.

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
export const iconFor = (icon, night = false) => (ICONS[icon] ?? ICONS.cloud)[night ? 1 : 0]
export const WeatherIcon = ({ icon, night, ...props }) => createElement(iconFor(icon, night), props)

// warna ikon: cerah hangat, hujan biru, petir/lebat jingga peringatan
export const TONE = {
  sun: 'text-[#E0A93B]',
  partly: 'text-[#D49A2A]',
  cloud: 'text-mute',
  fog: 'text-mute',
  rain: 'text-[#3C7BBF]',
  'heavy-rain': 'text-[#2F5F99]',
  storm: 'text-warn',
}

export const WIND = { N: 'Utara', NE: 'Timur Laut', E: 'Timur', SE: 'Tenggara', S: 'Selatan', SW: 'Barat Daya', W: 'Barat', NW: 'Barat Laut' }

// "2026-12-09" → "Hari ini" / "Besok" / "Jum"; tanggal dibaca sebagai siang UTC supaya tidak bergeser hari
export const todayStr = () => new Date().toLocaleDateString('en-CA')
export function dayLabel(date, short = false) {
  const today = todayStr()
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA')
  if (date === today) return 'Hari ini'
  if (date === tomorrow) return 'Besok'
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('id-ID', { weekday: short ? 'short' : 'long', timeZone: 'UTC' })
}
export const updatedLabel = (iso) =>
  iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null

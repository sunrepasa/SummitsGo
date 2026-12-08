import { useState } from 'react'
import { Archive, ImageOff } from 'lucide-react'
import { Field, Input } from '../../ui/FormControls'
import { DIFF_LABEL, STATUS_CHIP, STATUS_LABEL } from './mountainFormat'

const chipBase = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-[9px] py-[3px] text-[10.5px] font-semibold'

export function DiffChip({ value }) {
  if (!value) return <span className={`${chipBase} border border-line bg-paper text-mute`}>Kesulitan -</span>
  return <span className={`${chipBase} ${value === 'hard' ? 'bg-warnbg text-warn' : 'bg-[#E7F0E1] text-pine'}`}>{DIFF_LABEL[value]}</span>
}

export function StatusChip({ mountain }) {
  if (mountain.archivedAt)
    return (
      <span className={`${chipBase} bg-stone text-mute`}>
        <Archive size={11} />
        Diarsipkan
      </span>
    )
  return <span className={`${chipBase} ${STATUS_CHIP[mountain.status]}`}>{STATUS_LABEL[mountain.status]}</span>
}

export function PlainChip({ children, warn }) {
  return <span className={`${chipBase} ${warn ? 'bg-[#FBEFCB] text-[#9A6A12]' : 'border border-line bg-paper text-[#4A5850]'}`}>{children}</span>
}

// foto sampul (URL https) atau kotak abu-abu bila belum ada / gagal dimuat
export function Cover({ url, className = '', iconSize = 22 }) {
  const [failed, setFailed] = useState(null)
  if (!url || failed === url)
    return (
      <div className={`flex items-center justify-center bg-[#E4E9E2] text-[#9AA79F] ${className}`}>
        <ImageOff size={iconSize} />
      </div>
    )
  return <img src={url} alt="" onError={() => setFailed(url)} className={`object-cover ${className}`} />
}

// pilihan tunggal berbentuk chip (mockup .opts); value null = belum dipilih
export function ChipPicker({ options, value, onChange, label, error, tone }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([key, text]) => {
        const on = value === key
        const warnTone = on && tone?.[key]
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(key)}
            className={`rounded-full border px-3.5 py-[7px] text-[12.5px] font-semibold ${
              warnTone ?? (on ? 'border-pine bg-pine text-white' : `${error ? 'border-warn' : 'border-line'} bg-paper text-[#4A5850]`)
            }`}
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}

export function KV({ label, children }) {
  return (
    <div className="flex gap-3 border-t border-line py-2.5 text-[12.5px] first:border-t-0">
      <span className="w-[38%] shrink-0 text-mute">{label}</span>
      <div className="min-w-0 flex-1 break-words font-medium">{children ?? <i className="font-normal text-mute">belum diisi</i>}</div>
    </div>
  )
}

export function Card({ title, icon: Icon, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-paper p-3.5 lg:p-[18px] ${className}`}>
      {title && (
        <h2 className="mb-2 flex items-center gap-2 font-heading text-[14.5px] font-bold">
          {Icon && <Icon size={16} className="text-pine" />}
          {title}
        </h2>
      )}
      {children}
    </section>
  )
}

// dua isian latitude/longitude berdampingan; value = { lat, lng } berupa teks
export function CoordFields({ idPrefix, labelSuffix = '', value, onChange, errors = {}, errPrefix = '' }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {[
        ['lat', 'Latitude', '-8.2421'],
        ['lng', 'Longitude', '115.3750'],
      ].map(([k, label, ph]) => {
        const err = errors[`${errPrefix}${k === 'lat' ? 'Lat' : 'Lng'}`]
        return (
          <Field key={k} label={`${label}${labelSuffix}`} htmlFor={`${idPrefix}-${k}`} error={err}>
            <Input
              id={`${idPrefix}-${k}`}
              inputMode="decimal"
              placeholder={ph}
              value={value[k]}
              aria-invalid={Boolean(err)}
              onChange={(e) => onChange({ ...value, [k]: e.target.value })}
            />
          </Field>
        )
      })}
    </div>
  )
}

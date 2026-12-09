import { useEffect, useState } from 'react'
import { CheckCircle2, CloudSun, LoaderCircle, MapPin, Pencil, X } from 'lucide-react'
import { Field, Input, Select } from '../../ui/FormControls'
import { getRegions, previewWeather } from '../../../api/admin'
import { errorText } from '../../../utils/errors'

const LEVELS = [
  { key: 'prov', label: 'Provinsi' },
  { key: 'kab', label: 'Kabupaten/Kota' },
  { key: 'kec', label: 'Kecamatan' },
  { key: 'desa', label: 'Desa/Kelurahan' },
]
const ADM4 = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/

// Ringkasan prakiraan dari BMKG untuk desa terpilih: bukti kodenya dikenal BMKG sebelum disimpan
function Preview({ adm4 }) {
  const [state, setState] = useState({ adm4: null, data: null, error: null })
  useEffect(() => {
    let cancelled = false
    previewWeather(adm4)
      .then((data) => !cancelled && setState({ adm4, data, error: null }))
      .catch((err) => !cancelled && setState({ adm4, data: null, error: errorText(err, 'Prakiraan BMKG belum bisa dicek.') }))
    return () => {
      cancelled = true
    }
  }, [adm4])

  if (state.adm4 !== adm4) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-mute">
        <LoaderCircle size={13} className="animate-spin" /> Mengecek prakiraan BMKG...
      </p>
    )
  }
  if (state.error) return <p className="mt-2 text-[11.5px] font-semibold text-warn">{state.error}</p>
  const today = state.data.days[0]
  const loc = state.data.location
  return (
    <div className="mt-2 flex items-start gap-2.5 rounded-xl bg-[#EEF4EA] px-3 py-2.5 text-[11.5px] text-[#2E4A3A]">
      <CheckCircle2 size={15} className="mt-px shrink-0 text-leaf-deep" />
      <p>
        BMKG mengenali <b>{loc.desa}</b>, Kec. {loc.kecamatan}, {loc.kotkab}.
        {today && (
          <>
            {' '}
            Hari ini: {today.desc?.toLowerCase()}, {today.min}°–{today.max}°C.
          </>
        )}
      </p>
    </div>
  )
}

// Pemilih lokasi cuaca BMKG untuk satu gunung. value = { adm4, place }; onChange dipanggil dengan bentuk sama.
// adm4 = kode desa/kelurahan (format Kemendagri yang dipakai BMKG), sebaiknya desa tempat basecamp utama.
export default function WeatherPicker({ adm4, place, onChange, error }) {
  const [picking, setPicking] = useState(!adm4)
  const [manual, setManual] = useState(false)
  const [code, setCode] = useState('')
  const [chosen, setChosen] = useState({ prov: null, kab: null, kec: null }) // { code, name }
  const [lists, setLists] = useState({ prov: null, kab: null, kec: null, desa: null })
  const [loadError, setLoadError] = useState('')

  // daftar tingkat berikutnya dimuat saat tingkat di atasnya dipilih
  const load = (level, parent) => {
    setLists((l) => ({ ...l, [level]: 'loading' }))
    getRegions(parent)
      .then((items) => setLists((l) => ({ ...l, [level]: items })))
      .catch((err) => {
        setLists((l) => ({ ...l, [level]: null }))
        setLoadError(errorText(err, 'Daftar wilayah belum bisa dimuat.'))
      })
  }
  // daftar provinsi dimuat sekali saat pemilih dibuka
  const needProvinces = picking && !manual && lists.prov === null
  useEffect(() => {
    if (!needProvinces) return
    let cancelled = false
    getRegions('')
      .then((items) => !cancelled && setLists((l) => ({ ...l, prov: items })))
      .catch((err) => !cancelled && setLoadError(errorText(err, 'Daftar wilayah belum bisa dimuat.')))
    return () => {
      cancelled = true
    }
  }, [needProvinces])

  const pick = (levelIndex, codeValue) => {
    const level = LEVELS[levelIndex].key
    const list = lists[level]
    const item = Array.isArray(list) ? list.find((x) => x.code === codeValue) : null
    setLoadError('')
    if (level === 'desa') {
      if (!item) return
      onChange({
        adm4: item.code,
        place: `Desa ${item.name}, Kec. ${chosen.kec?.name ?? ''}`.replace(/, Kec\. $/, ''),
      })
      setPicking(false)
      return
    }
    // ganti pilihan: kosongkan tingkat di bawahnya, lalu muat daftar tingkat berikutnya
    const below = LEVELS.slice(levelIndex + 1).map((l) => l.key)
    setChosen((c) => ({ ...c, [level]: item, ...Object.fromEntries(below.filter((k) => k !== 'desa').map((k) => [k, null])) }))
    setLists((l) => ({ ...l, ...Object.fromEntries(below.map((k) => [k, null])) }))
    if (item) load(LEVELS[levelIndex + 1].key, item.code)
  }

  if (!picking && adm4) {
    return (
      <div>
        <div className="flex items-start gap-3 rounded-xl border border-line bg-stone/60 px-3.5 py-3">
          <MapPin size={17} className="mt-0.5 shrink-0 text-leaf-deep" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold">{place || 'Lokasi cuaca'}</p>
            <p className="text-[11px] text-mute">Kode BMKG {adm4}</p>
          </div>
          <button type="button" onClick={() => setPicking(true)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-pine hover:bg-paper">
            <Pencil size={13} /> Ganti
          </button>
          <button
            type="button"
            onClick={() => {
              onChange({ adm4: '', place: '' })
              setPicking(true)
            }}
            aria-label="Hapus lokasi cuaca"
            className="rounded-lg p-1.5 text-mute hover:bg-paper hover:text-warn"
          >
            <X size={15} />
          </button>
        </div>
        <Preview adm4={adm4} />
        <div className="mt-3" />
        <Field label="Nama lokasi yang ditampilkan ke pendaki" htmlFor="mf-weatherPlace" hint="Contoh: Desa Sembalun Lawang (basecamp Sembalun)">
          <Input
            id="mf-weatherPlace"
            maxLength={160}
            value={place}
            onChange={(e) => onChange({ adm4, place: e.target.value })}
            className="mt-0"
          />
        </Field>
      </div>
    )
  }

  return (
    <div id="mf-weatherAdm4">
      {manual ? (
        <Field label="Kode desa BMKG" htmlFor="mf-weatherCode" error={error || (code && !ADM4.test(code) ? 'Format: 52.03.10.2001' : '')}>
          <div className="flex gap-2">
            <Input id="mf-weatherCode" value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="52.03.10.2001" inputMode="decimal" />
            <button
              type="button"
              disabled={!ADM4.test(code)}
              onClick={() => {
                onChange({ adm4: code, place })
                setPicking(false)
              }}
              className="shrink-0 rounded-[11px] bg-pine px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              Pakai
            </button>
          </div>
        </Field>
      ) : (
        <div className="grid gap-x-2.5 sm:grid-cols-2">
          {LEVELS.map((lv, i) => {
            const list = lists[lv.key]
            const parentChosen = i === 0 || chosen[LEVELS[i - 1].key]
            const value = lv.key === 'desa' ? '' : (chosen[lv.key]?.code ?? '')
            return (
              <Field key={lv.key} label={lv.label} htmlFor={`mf-wx-${lv.key}`} error={i === 3 ? error : undefined}>
                <Select
                  id={`mf-wx-${lv.key}`}
                  value={value}
                  disabled={!parentChosen || !Array.isArray(list)}
                  onChange={(e) => pick(i, e.target.value)}
                >
                  <option value="">{list === 'loading' || (i === 0 && list === null && !loadError) ? 'Memuat...' : parentChosen ? `Pilih ${lv.label.toLowerCase()}` : '—'}</option>
                  {Array.isArray(list) && list.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                </Select>
              </Field>
            )
          })}
        </div>
      )}
      {loadError && <p className="mb-2 text-[11.5px] font-semibold text-warn">{loadError}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
        <button type="button" onClick={() => setManual((m) => !m)} className="font-semibold text-pine hover:underline">
          {manual ? 'Pilih dari daftar wilayah' : 'Sudah tahu kodenya? Isi manual'}
        </button>
        {adm4 && (
          <button type="button" onClick={() => setPicking(false)} className="text-mute hover:text-ink">
            Batal ganti
          </button>
        )}
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#EEF1EC] px-3 py-2.5 text-[11.5px] leading-normal text-[#3A4640]">
        <CloudSun size={14} className="mt-px shrink-0" />
        <span>
          Pilih desa tempat basecamp utama. Prakiraan BMKG berlaku untuk area desa itu (3 hari, tiap 3 jam), bukan untuk puncak.
        </span>
      </p>
    </div>
  )
}

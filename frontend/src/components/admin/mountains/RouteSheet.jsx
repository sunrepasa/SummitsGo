import { useState } from 'react'
import BottomSheet from '../../ui/BottomSheet'
import { Field, Input, PrefixInput, Textarea } from '../../ui/FormControls'
import { btn } from '../buttonStyles'
import { ChipPicker, CoordFields } from './MountainBits'
import { DIFFICULTIES, routeFormBody, toRouteForm, validateRoute } from './mountainFormat'
import BusyLabel from '../../ui/BusyLabel'

const Sub = ({ children }) => <h3 className="mb-2 mt-1 border-t border-line pt-3 text-[12.5px] font-bold first:border-t-0 first:pt-0">{children}</h3>

// Sheet Tambah/Ubah Jalur. onSave(body) menyimpan ke server dan melempar error bila gagal.
export default function RouteSheet({ route, otherNames, onSave, onClose }) {
  const [f, setF] = useState(() => toRouteForm(route))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (key) => (value) => {
    setF((x) => ({ ...x, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const text = (key) => ({ value: f[key], onChange: (e) => set(key)(e.target.value), 'aria-invalid': Boolean(errors[key]) })
  const setCoord = (key, prefix) => (value) => {
    setF((x) => ({ ...x, [key]: value }))
    setErrors((e) => ({ ...e, [`${prefix}Lat`]: undefined, [`${prefix}Lng`]: undefined }))
  }

  const submit = async () => {
    const next = validateRoute(f, otherNames)
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      await onSave(routeFormBody(f, route))
    } catch (err) {
      if (/Nama jalur/.test(err?.message ?? '')) setErrors({ name: err.message })
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      open
      modal
      onClose={saving ? () => {} : onClose}
      title={route ? 'Ubah Jalur' : 'Tambah Jalur'}
      footer={
        <div className="flex gap-2.5 [&>*]:flex-1">
          <button type="button" onClick={onClose} disabled={saving} className={`${btn.base} ${btn.ghost}`}>
            Batal
          </button>
          <button type="button" onClick={submit} disabled={saving} className={`${btn.base} ${btn.primary}`}>
            <BusyLabel busy={saving}>Simpan Jalur</BusyLabel>
          </button>
        </div>
      }
    >
      <Field label="Nama jalur *" htmlFor="rt-name" error={errors.name}>
        <Input id="rt-name" maxLength={60} placeholder="Contoh: Via Pura Jati" {...text('name')} />
      </Field>

      <Sub>Info jalur</Sub>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Estimasi waktu naik" htmlFor="rt-dur">
          <Input id="rt-dur" maxLength={60} placeholder="3-4 jam" {...text('duration')} />
        </Field>
        <Field label="Harga tiket" htmlFor="rt-price" error={errors.price}>
          <PrefixInput
            id="rt-price"
            prefix="Rp"
            inputMode="numeric"
            placeholder="20000"
            value={f.price}
            invalid={Boolean(errors.price)}
            onChange={(e) => set('price')(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Tingkat kesulitan jalur" error={errors.difficulty}>
        <ChipPicker label="Tingkat kesulitan jalur" options={DIFFICULTIES} value={f.difficulty} onChange={set('difficulty')} error={errors.difficulty} />
      </Field>
      <Field label="Daya tarik" htmlFor="rt-desc">
        <Textarea id="rt-desc" maxLength={1000} placeholder="Pemandangan, karakter jalur, dan hal menarik lainnya" {...text('description')} />
      </Field>

      <Sub>Basecamp (titik awal jalur)</Sub>
      <Field label="Nama basecamp" htmlFor="rt-bc">
        <Input id="rt-bc" maxLength={80} {...text('bcName')} />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="WhatsApp" htmlFor="rt-wa">
          <Input id="rt-wa" inputMode="tel" maxLength={20} placeholder="08xx" {...text('bcWhatsapp')} />
        </Field>
        <Field label="Telepon" htmlFor="rt-tel">
          <Input id="rt-tel" inputMode="tel" maxLength={20} {...text('bcPhone')} />
        </Field>
      </div>
      <Field label="Akses ke basecamp (alamat & cara ke sana)" htmlFor="rt-addr">
        <Textarea id="rt-addr" maxLength={300} {...text('bcAddress')} />
      </Field>
      <Field label="Tautan peta lokasi" htmlFor="rt-maps" error={errors.bcMapsUrl}>
        <Input id="rt-maps" inputMode="url" placeholder="https://maps.app.goo.gl/..." {...text('bcMapsUrl')} />
      </Field>
      <CoordFields idPrefix="rt-bc" labelSuffix=" basecamp" value={f.bc} onChange={setCoord('bc', 'bc')} errors={errors} errPrefix="bc" />
      <p className="-mt-1.5 mb-3 text-[11px] leading-normal text-mute">
        Koordinat opsional. Bisa diisi otomatis dari waypoint saat mengunggah GPX, atau disalin dari Google Maps (klik kanan pada titik).
      </p>

      <Sub>Puncak</Sub>
      <Field label="Nama puncak *" htmlFor="rt-sum" error={errors.summitName}>
        <Input id="rt-sum" maxLength={60} {...text('summitName')} />
      </Field>
      <CoordFields idPrefix="rt-sum" labelSuffix=" puncak" value={f.summit} onChange={setCoord('summit', 'summit')} errors={errors} errPrefix="summit" />
    </BottomSheet>
  )
}

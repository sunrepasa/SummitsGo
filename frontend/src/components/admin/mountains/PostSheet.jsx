import { useState } from 'react'
import { Check } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import { Field, Input } from '../../ui/FormControls'
import { btn } from '../buttonStyles'
import { CoordFields } from './MountainBits'
import { FACILITIES, postFormOut, toPostForm, validatePost } from './mountainFormat'
import BusyLabel from '../../ui/BusyLabel'

// Sheet Tambah/Ubah Pos pada satu jalur. onSave(post) menyimpan seluruh jalur dan melempar error bila gagal.
export default function PostSheet({ post, routeName, otherNames, onSave, onClose }) {
  const [f, setF] = useState(() => toPostForm(post))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (key, value) => {
    setF((x) => ({ ...x, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const toggleTag = (key) => set('facilities', f.facilities.includes(key) ? f.facilities.filter((t) => t !== key) : [...f.facilities, key])

  const submit = async () => {
    const next = validatePost(f, otherNames)
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      await onSave(postFormOut(f))
    } catch {
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      open
      modal
      onClose={saving ? () => {} : onClose}
      title={post ? 'Ubah Pos' : 'Tambah Pos'}
      titleAddon={<small className="truncate text-[11.5px] text-mute">{routeName}</small>}
      footer={
        <div className="flex gap-2.5 [&>*]:flex-1">
          <button type="button" onClick={onClose} disabled={saving} className={`${btn.base} ${btn.ghost}`}>
            Batal
          </button>
          <button type="button" onClick={submit} disabled={saving} className={`${btn.base} ${btn.primary}`}>
            <BusyLabel busy={saving}>Simpan Pos</BusyLabel>
          </button>
        </div>
      }
    >
      <Field label="Nama pos *" htmlFor="ps-name" error={errors.name}>
        <Input
          id="ps-name"
          maxLength={60}
          placeholder="Contoh: Pos 1"
          value={f.name}
          aria-invalid={Boolean(errors.name)}
          onChange={(e) => set('name', e.target.value)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Jarak dari basecamp" htmlFor="ps-dist" hint="Angka saja otomatis jadi km">
          <Input id="ps-dist" maxLength={17} placeholder="2,1" value={f.distance} onChange={(e) => set('distance', e.target.value)} />
        </Field>
        <Field label="Estimasi waktu" htmlFor="ps-dur">
          <Input id="ps-dur" maxLength={30} placeholder="1 jam" value={f.duration} onChange={(e) => set('duration', e.target.value)} />
        </Field>
      </div>
      <CoordFields
        idPrefix="ps"
        value={{ lat: f.lat, lng: f.lng }}
        onChange={(c) => {
          setF((x) => ({ ...x, ...c }))
          setErrors((e) => ({ ...e, Lat: undefined, Lng: undefined }))
        }}
        errors={errors}
      />
      <p className="-mt-1.5 mb-3 text-[11px] leading-normal text-mute">
        Koordinat dipakai untuk penanda pos di Peta &amp; Live Location. Kosongkan bila belum ada data yang terverifikasi.
      </p>
      <Field label="Tag pos (boleh lebih dari satu)">
        <div className="flex flex-wrap gap-1.5">
          {FACILITIES.map(([key, label]) => {
            const on = f.facilities.includes(key)
            const danger = key === 'danger'
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(key)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-[7px] text-[12.5px] font-semibold ${
                  on ? (danger ? 'border-warn bg-warnbg text-warn' : 'border-pine bg-pine text-white') : 'border-line bg-paper text-[#4A5850]'
                }`}
              >
                {on && <Check size={13} />}
                {label}
              </button>
            )
          })}
        </div>
      </Field>
      {f.facilities.includes('danger') && (
        <Field label="Catatan titik bahaya" htmlFor="ps-danger" hint={`${f.dangerNote.length}/120`}>
          <Input
            id="ps-danger"
            maxLength={120}
            placeholder="Contoh: Tebing curam, hati-hati saat hujan"
            value={f.dangerNote}
            onChange={(e) => set('dangerNote', e.target.value)}
          />
        </Field>
      )}
    </BottomSheet>
  )
}

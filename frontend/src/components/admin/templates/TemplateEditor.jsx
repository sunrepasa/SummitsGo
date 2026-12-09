import { useEffect, useState } from 'react'
import { Info, ListChecks, Pencil, Plus } from 'lucide-react'
import PanelFrame from '../PanelFrame'
import { btn } from '../buttonStyles'
import ItemSheet from './ItemSheet'
import Toggle from '../../ui/Toggle'
import { Field, Input } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { createAdminTemplate, setTemplateVisibility, updateAdminTemplate } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import { ITEMS_MAX, NAME_MAX, countLabel, groupByCategory } from './templateLimits'
import { useFlag } from '../../../hooks/useFlag'
import BusyLabel from '../../ui/BusyLabel'

const snapshot = (name, visible, items) => JSON.stringify([name.trim(), visible, items])

// Editor template bawaan. template = null untuk template baru. dirtyRef diisi true selama ada
// perubahan yang belum disimpan, supaya halaman bisa bertanya dulu sebelum editor ditutup.
export default function TemplateEditor({ template, variant, dirtyRef, onSaved, onClose }) {
  const toast = useToast()
  const isNew = !template
  const [name, setName] = useState(template?.name ?? '')
  const [visible, setVisible] = useState(template?.isVisible ?? true)
  const [items, setItems] = useState(() => (template?.items ?? []).map((it) => ({ name: it.name, category: it.category })))
  const [sheet, setSheet] = useState(null) // { editing, defaultCategory }
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, flashSaved] = useFlag()
  const [initial, setInitial] = useState(() => snapshot(name, visible, items))
  const dirty = snapshot(name, visible, items) !== initial

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty, dirtyRef])
  useEffect(() => () => void (dirtyRef.current = false), [dirtyRef])

  const groups = groupByCategory(items)

  const saveItem = (item) => {
    setItems((list) => (sheet.editing ? list.map((it, i) => (i === sheet.editing.index ? item : it)) : [...list, item]))
    setErrors((e) => ({ ...e, items: undefined }))
    setSheet(null)
  }
  const deleteItem = () => {
    setItems((list) => list.filter((_, i) => i !== sheet.editing.index))
    setSheet(null)
  }
  const addItem = (category) => {
    if (items.length >= ITEMS_MAX) {
      toast.error(`Template maksimal berisi ${ITEMS_MAX} barang`)
      return
    }
    setSheet({ editing: null, defaultCategory: category })
  }

  const save = async () => {
    const next = {}
    if (!name.trim()) next.name = 'Nama template wajib diisi'
    if (!items.length) next.items = 'Template minimal berisi 1 barang'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      const body = { name: name.trim(), items }
      let saved = isNew ? await createAdminTemplate(body) : await updateAdminTemplate(template.id, body)
      // backend selalu menampilkan template baru dan tidak mengubah status tampil lewat PUT
      if (saved.isVisible !== visible) saved = await setTemplateVisibility(saved.id, visible)
      // editor tetap terbuka di desktop: keadaan tersimpan menjadi patokan perubahan berikutnya
      setName(saved.name)
      setInitial(snapshot(saved.name, saved.isVisible, items))
      setSaving(false)
      flashSaved()
      dirtyRef.current = false
      toast.success(isNew ? `Template ${saved.name} dibuat` : `Perubahan ${saved.name} disimpan`)
      onSaved(saved, isNew)
    } catch (err) {
      if (err?.code === 'TEMPLATE_NAME_TAKEN') setErrors({ name: 'Sudah ada template bawaan dengan nama ini' })
      else toast.error(errorText(err, 'Gagal menyimpan template'))
      setSaving(false)
    }
  }

  const page = variant === 'page'
  const actions = (
    <>
      <button type="button" onClick={onClose} disabled={saving} className={`${btn.base} ${btn.ghost}`}>
        {page ? 'Batal' : 'Tutup'}
      </button>
      <button type="button" onClick={save} disabled={saving} className={`${btn.base} ${btn.primary}`}>
        <BusyLabel busy={saving} done={saved}>{isNew ? 'Buat Template' : 'Simpan'}</BusyLabel>
      </button>
    </>
  )

  return (
    <PanelFrame variant={variant} title={isNew ? 'Template Baru' : 'Ubah Template'} onBack={onClose} actions={actions}>
      <section className="rounded-2xl border border-line bg-paper p-3.5">
        <Field label="Nama template" htmlFor="tpl-name" error={errors.name} hint={`${name.length}/${NAME_MAX}`}>
          <Input
            id="tpl-name"
            value={name}
            maxLength={NAME_MAX}
            placeholder="Contoh: Pendakian 2 Hari"
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => {
              setName(e.target.value)
              setErrors((x) => ({ ...x, name: undefined }))
            }}
          />
        </Field>
        <div className="flex items-start gap-3 border-t border-line pt-3">
          <div className="flex-1">
            <b className="block text-[13px]">Tampilkan ke pengguna</b>
            <span className="text-[11.5px] leading-normal text-mute">
              Kalau dimatikan, template disimpan tapi tidak muncul di pilihan pengguna.
            </span>
          </div>
          <Toggle checked={visible} onChange={setVisible} label="Tampilkan ke pengguna" />
        </div>
      </section>

      <p className="flex items-start gap-2 rounded-[14px] border border-line bg-[#EEF1EC] px-3.5 py-3 text-[12px] leading-normal text-[#3A4640]">
        <Info size={15} className="mt-0.5 shrink-0" />
        {isNew ? (
          <span>Klaim dan centang tidak ikut template. Pengguna mendapat salinan daftar barang saat membuat checklist.</span>
        ) : (
          <span>
            Dipakai di <b>{template.usage} checklist</b>. Perubahan hanya berlaku untuk checklist yang dibuat setelah ini;
            checklist yang sudah ada tidak berubah.
          </span>
        )}
      </p>

      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <h3 className="font-heading text-[15px] font-bold">Daftar barang</h3>
          <span className="text-[11.5px] text-mute">{countLabel(items.length, groups.length)}</span>
        </div>
        <button
          type="button"
          onClick={() => addItem(groups.at(-1)?.category)}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-2 text-[12.5px] font-semibold"
        >
          <Plus size={15} />
          Tambah barang
        </button>
      </div>
      {errors.items && <p className="text-[11.5px] font-semibold text-warn">{errors.items}</p>}

      {!items.length ? (
        <div className={`flex flex-col items-center gap-1.5 rounded-2xl border border-dashed px-5 py-8 text-center ${errors.items ? 'border-warn' : 'border-[#C9D3C4]'}`}>
          <ListChecks size={24} className="text-pine" />
          <b className="font-heading text-[14px]">Belum ada barang</b>
          <span className="text-[12px] text-mute">Tekan Tambah barang untuk mengisi daftar perlengkapan template ini.</span>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.category} className="rounded-2xl border border-line bg-paper px-3.5 pb-2 pt-3">
            <h4 className="mb-1 flex justify-between text-[12.5px] font-bold">
              {g.category}
              <span className="font-medium text-mute">{g.rows.length}</span>
            </h4>
            {g.rows.map(({ item, index }) => (
              <div key={index} className="flex items-center gap-2 border-t border-line py-2 text-[13px] first-of-type:border-t-0">
                <span className="min-w-0 flex-1 break-words">{item.name}</span>
                <button
                  type="button"
                  aria-label={`Ubah ${item.name}`}
                  onClick={() => setSheet({ editing: { index, ...item } })}
                  className="flex size-8 items-center justify-center rounded-lg text-mute hover:bg-stone"
                >
                  <Pencil size={15} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => addItem(g.category)}
              className="mt-1 flex w-full items-center gap-1.5 border-t border-line py-2.5 text-[12.5px] font-semibold text-pine"
            >
              <Plus size={14} />
              Tambah di {g.category}
            </button>
          </section>
        ))
      )}

      {sheet && (
        <ItemSheet
          editing={sheet.editing}
          defaultCategory={sheet.defaultCategory}
          items={items}
          onSave={saveItem}
          onDelete={deleteItem}
          onClose={() => setSheet(null)}
        />
      )}
    </PanelFrame>
  )
}

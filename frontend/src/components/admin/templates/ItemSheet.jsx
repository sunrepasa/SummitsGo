import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import { Field, Input } from '../../ui/FormControls'
import { BASE_CATEGORIES, CATEGORY_MAX, ITEM_NAME_MAX } from './templateLimits'

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Lembar tambah/ubah satu barang template. editing = { index, name, category } | null;
// defaultCategory dipakai saat menambah lewat tombol "Tambah di {kategori}".
export default function ItemSheet({ editing, defaultCategory, items, onSave, onDelete, onClose }) {
  const [name, setName] = useState(editing?.name ?? '')
  const [category, setCategory] = useState(editing?.category ?? defaultCategory ?? '')
  const [custom, setCustom] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [error, setError] = useState({})

  const categories = [...BASE_CATEGORIES]
  for (const it of items) if (!categories.includes(it.category)) categories.push(it.category)

  const save = () => {
    const finalName = name.trim()
    const finalCategory = (custom ? newCategory : category).trim()
    const next = {}
    if (!finalName) next.name = 'Nama barang wajib diisi'
    if (!finalCategory) next.category = custom ? 'Nama kategori wajib diisi' : 'Pilih kategori'
    if (!next.name && !next.category) {
      const dup = items.some((it, i) => i !== editing?.index && same(it.name, finalName) && same(it.category, finalCategory))
      if (dup) next.name = `${finalName} sudah ada di kategori ${finalCategory}`
    }
    setError(next)
    if (Object.keys(next).length) return
    // kategori yang sama ejaannya dengan kategori lain (beda huruf besar/kecil) disatukan
    const existing = categories.find((c) => same(c, finalCategory))
    onSave({ name: finalName, category: existing ?? finalCategory })
  }

  const chip = (on) =>
    `inline-flex items-center gap-1 rounded-full border px-3 py-[7px] text-[12px] font-semibold ${
      on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'
    }`

  return (
    <BottomSheet
      open
      modal
      onClose={onClose}
      title={editing ? 'Ubah Barang' : 'Tambah Barang'}
      footer={
        <div className="flex gap-2.5">
          {editing && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Hapus barang"
              className="flex items-center justify-center gap-1.5 rounded-full border border-warn px-4 py-3 text-[13px] font-semibold text-warn"
            >
              <Trash2 size={15} />
              Hapus
            </button>
          )}
          <button type="button" onClick={save} className="flex-1 rounded-full bg-pine py-3 text-[13.5px] font-semibold text-white">
            {editing ? 'Simpan Barang' : 'Tambah Barang'}
          </button>
        </div>
      }
    >
      <Field
        label="Nama barang"
        htmlFor="tpl-item-name"
        error={error.name}
        hint={`${name.length}/${ITEM_NAME_MAX}`}
      >
        <Input
          id="tpl-item-name"
          value={name}
          maxLength={ITEM_NAME_MAX}
          aria-invalid={Boolean(error.name)}
          placeholder="Contoh: Sleeping bag"
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </Field>
      <div className="mb-3.5">
        <p className="mb-1.5 text-[11.5px] font-semibold md:text-xs">Kategori</p>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={chip(!custom && category === c)}
              onClick={() => {
                setCustom(false)
                setCategory(c)
              }}
            >
              {c}
            </button>
          ))}
          <button type="button" className={chip(custom)} onClick={() => setCustom(true)}>
            <Plus size={13} />
            Kategori baru
          </button>
        </div>
        {custom && (
          <Input
            className="mt-2"
            value={newCategory}
            maxLength={CATEGORY_MAX}
            placeholder="Nama kategori baru"
            aria-label="Nama kategori baru"
            aria-invalid={Boolean(error.category)}
            onChange={(e) => setNewCategory(e.target.value)}
          />
        )}
        {error.category && <p className="mt-1.5 text-[11px] font-semibold text-warn">{error.category}</p>}
      </div>
    </BottomSheet>
  )
}

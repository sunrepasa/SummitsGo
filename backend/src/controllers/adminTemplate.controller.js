import mongoose from 'mongoose'
import Checklist from '../models/Checklist.js'
import ChecklistTemplate from '../models/ChecklistTemplate.js'
import { AppError } from '../utils/AppError.js'

// H5. Template Checklist bawaan. Hanya template sistem (user_id null) yang dikelola Admin;
// template pribadi milik pengguna tidak terlihat di sini dan dianggap tidak ada (404).

const SYSTEM = { user_id: null }
const COLLATION = { locale: 'id', strength: 2 }
const NAME_MAX = 40
const iso = (date) => (date ? new Date(date).toISOString() : null)
const notFound = () => new AppError('Template tidak ditemukan', 'NOT_FOUND', 404)
const nameTaken = () => new AppError('Nama template sudah dipakai', 'TEMPLATE_NAME_TAKEN', 409)

async function findSystemTemplate(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound()
  const template = await ChecklistTemplate.findOne({ _id: id, ...SYSTEM })
  if (!template) throw notFound()
  return template
}

// Nama unik di antara template bawaan, tanpa membedakan huruf besar/kecil
async function assertNameFree(name, exceptId = null) {
  const filter = { ...SYSTEM, name }
  if (exceptId) filter._id = { $ne: exceptId }
  if (await ChecklistTemplate.exists(filter).collation(COLLATION)) throw nameTaken()
}

// Kategori disusun menurut urutan kemunculan pertama di daftar barang
const categoriesOf = (items) => [...new Set(items.map((item) => item.category))]

function toAdminTemplate(t, usage = 0) {
  return {
    id: String(t._id),
    name: t.name,
    isVisible: t.isVisible !== false,
    itemCount: t.items.length,
    categories: categoriesOf(t.items),
    items: t.items.map(({ name, category }) => ({ name, category })),
    usage,
    createdAt: iso(t.createdAt),
    updatedAt: iso(t.updatedAt),
  }
}

const usageOf = (id) => Checklist.countDocuments({ template_id: id })

// GET /admin/checklist-templates — semua template bawaan (tampil dan tersembunyi) + jumlah pemakaian
export async function listAdminTemplates(req, res) {
  const templates = await ChecklistTemplate.find(SYSTEM).sort({ createdAt: 1, _id: 1 }).lean()
  const counts = await Checklist.aggregate([
    { $match: { template_id: { $in: templates.map((t) => t._id) } } },
    { $group: { _id: '$template_id', n: { $sum: 1 } } },
  ])
  const usage = new Map(counts.map((c) => [String(c._id), c.n]))
  const items = templates.map((t) => toAdminTemplate(t, usage.get(String(t._id)) ?? 0))
  res.json({ items, total: items.length })
}

// POST /admin/checklist-templates — template baru langsung tampil ke pengguna
export async function createAdminTemplate(req, res) {
  const { name, items } = req.valid.body
  await assertNameFree(name)
  const template = await ChecklistTemplate.create({ ...SYSTEM, name, items, isVisible: true })
  res.status(201).json(toAdminTemplate(template.toObject()))
}

// PUT /admin/checklist-templates/:id — ganti nama dan seluruh daftar barang.
// Checklist yang sudah dibuat dari template ini tidak ikut berubah (barangnya sudah disalin).
export async function updateAdminTemplate(req, res) {
  const template = await findSystemTemplate(req.params.id)
  const { name, items } = req.valid.body
  await assertNameFree(name, template._id)
  template.name = name
  template.items = items
  await template.save()
  res.json(toAdminTemplate(template.toObject(), await usageOf(template._id)))
}

// PATCH /admin/checklist-templates/:id/visibility
export async function setTemplateVisibility(req, res) {
  const template = await findSystemTemplate(req.params.id)
  template.isVisible = req.valid.body.isVisible
  await template.save()
  res.json(toAdminTemplate(template.toObject(), await usageOf(template._id)))
}

// "Pendakian Singkat" → "Pendakian Singkat (salinan)", lalu "(salinan 2)", dst. bila sudah ada.
// Nama dasar dipotong supaya hasilnya tetap muat 40 karakter.
async function copyName(name) {
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? ' (salinan)' : ` (salinan ${n})`
    const candidate = name.slice(0, NAME_MAX - suffix.length).trimEnd() + suffix
    if (!(await ChecklistTemplate.exists({ ...SYSTEM, name: candidate }).collation(COLLATION))) return candidate
  }
}

// POST /admin/checklist-templates/:id/duplicate — salinan disembunyikan dulu supaya bisa disunting
export async function duplicateAdminTemplate(req, res) {
  const source = await findSystemTemplate(req.params.id)
  const template = await ChecklistTemplate.create({
    ...SYSTEM,
    name: await copyName(source.name),
    items: source.items.map(({ name, category }) => ({ name, category })),
    isVisible: false,
  })
  res.status(201).json(toAdminTemplate(template.toObject()))
}

// DELETE /admin/checklist-templates/:id — checklist lama tetap utuh; template_id-nya dibiarkan
// supaya riwayat asal checklist tidak hilang
export async function deleteAdminTemplate(req, res) {
  const template = await findSystemTemplate(req.params.id)
  await ChecklistTemplate.deleteOne({ _id: template._id })
  res.json({ message: 'Template dihapus' })
}

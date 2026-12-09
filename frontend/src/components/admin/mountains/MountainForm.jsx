import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, CircleAlert, Info, Lock, Map as MapIcon, Plus, Trash2 } from 'lucide-react'
import AdminTopBar from '../AdminTopBar'
import { btn } from '../buttonStyles'
import RouteCard from './RouteCard'
import WeatherPicker from './WeatherPicker'
import RouteSheet from './RouteSheet'
import PostSheet from './PostSheet'
import GpxSheet from './GpxSheet'
import { ChipPicker, Cover } from './MountainBits'
import ConfirmDialog from '../../ui/ConfirmDialog'
import Toggle from '../../ui/Toggle'
import { Field, Input, Textarea } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { createMountain, createRoute, deleteRoute, updateMountain, updateRoute } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import {
  BASE,
  DIFFICULTIES,
  GUIDE_CHOICES,
  STATUSES,
  STATUS_TONE,
  VOLCANO_LEVELS,
  routeBody,
  toMountainBody,
  toMountainForm,
  validateMountain,
  verifiedLocal,
  withRoutes,
} from './mountainFormat'
import { useFlag } from '../../../hooks/useFlag'
import BusyLabel from '../../ui/BusyLabel'

const SECTIONS = [
  ['info', 'Info Dasar', ['name', 'province', 'location', 'elevation', 'difficulty', 'cover', 'description']],
  ['status', 'Status Gunung', ['status']],
  ['volcano', 'Gunung Api', ['volcanoLevel', 'sourceUrl']],
  ['hiking', 'Info Pendakian', ['linkUrl']],
  ['weather', 'Cuaca (BMKG)', ['weatherAdm4']],
  ['routes', 'Jalur & Pos', []],
]
const SECTION_TITLE = { volcano: 'Status Aktivitas Gunung Api' }
const sectionOf = (field) => SECTIONS.find(([, , fields]) => fields.includes(field))?.[0]

function Section({ id, title, open, onToggle, children, desktop }) {
  return (
    <section id={`sec-${id}`} className="scroll-mt-20 rounded-2xl border border-line bg-paper lg:scroll-mt-6">
      <button
        type="button"
        onClick={onToggle}
        disabled={desktop}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3.5 text-left lg:cursor-default lg:px-[18px] lg:pb-1 lg:pt-[18px]"
      >
        <h2 className="font-heading text-[15px] font-bold">{title}</h2>
        <ChevronDown size={18} className={`text-mute transition-transform duration-300 lg:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="animate-expand px-3.5 pb-3.5 lg:animate-none lg:px-[18px] lg:pb-[18px]">{children}</div>}
    </section>
  )
}

const Hint = ({ children }) => (
  <p className="mb-3.5 flex items-start gap-2 rounded-xl bg-[#EEF1EC] px-3 py-2.5 text-[11.5px] leading-normal text-[#3A4640]">
    <Info size={14} className="mt-px shrink-0" />
    <span>{children}</span>
  </p>
)

// Form Tambah/Edit Gunung. Data gunung disimpan lewat tombol Simpan; jalur, pos, dan peta langsung
// tersimpan satu per satu (butuh gunung yang sudah tersimpan). created = baru saja dibuat dari form ini.
// go(path) = pindah halaman lewat konfirmasi "Buang perubahan?" milik halaman.
export default function MountainForm({ mountain, created, desktop, dirtyRef, go, onSaved, onRoutesChange, onClose }) {
  const toast = useToast()
  const isNew = !mountain
  const [f, setF] = useState(() => toMountainForm(mountain))
  const [initial, setInitial] = useState(() => JSON.stringify(f))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, flashSaved] = useFlag()
  const [open, setOpen] = useState(() => new Set(created ? ['routes'] : ['info']))
  const [sheet, setSheet] = useState(null) // { kind: 'route'|'post'|'gpx', routeId?, postIndex? }
  const [confirm, setConfirm] = useState(null) // { kind: 'route'|'post'|'map', route, postIndex? }
  const [busy, setBusy] = useState(false)
  const dirty = JSON.stringify(f) !== initial
  const legacyVerified = mountain?.volcano?.verifiedAt && !verifiedLocal(mountain.volcano.verifiedAt) ? mountain.volcano.verifiedAt : null

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty, dirtyRef])
  useEffect(() => () => void (dirtyRef.current = false), [dirtyRef])

  // baru dibuat: buka bagian Jalur & Pos
  const scrolled = useRef(false)
  useEffect(() => {
    if (created && !scrolled.current) {
      scrolled.current = true
      setTimeout(() => document.getElementById('sec-routes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    }
  }, [created])

  const set = (key) => (value) => {
    setF((x) => ({ ...x, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const text = (key) => ({ id: `mf-${key}`, value: f[key], onChange: (e) => set(key)(e.target.value), 'aria-invalid': Boolean(errors[key]) })
  const isOpen = (id) => desktop || open.has(id)
  const toggle = (id) => setOpen((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]))

  const showErrors = (next) => {
    setErrors(next)
    const first = Object.keys(next)[0]
    const sec = sectionOf(first) ?? 'hiking'
    setOpen((s) => new Set([...s, ...Object.keys(next).map((k) => sectionOf(k) ?? 'hiking')]))
    setTimeout(() => {
      const el = document.getElementById(`mf-${first}`) ?? document.getElementById(`sec-${sec}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)
  }

  const save = async () => {
    const next = validateMountain(f)
    if (Object.keys(next).length) return showErrors(next)
    setSaving(true)
    try {
      const body = toMountainBody(f, mountain)
      const saved = isNew ? await createMountain(body) : await updateMountain(mountain.id, body)
      const snap = JSON.stringify(f)
      setInitial(snap)
      dirtyRef.current = false
      setSaving(false)
      flashSaved()
      if (isNew) toast.success('Gunung tersimpan. Sekarang tambahkan jalur dan pos.')
      else toast.success('Perubahan tersimpan')
      onSaved(saved, isNew)
    } catch (err) {
      setSaving(false)
      if (err?.code === 'MOUNTAIN_NAME_TAKEN') showErrors({ name: 'Gunung dengan nama ini sudah ada' })
      else toast.error(errorText(err, 'Gagal menyimpan gunung'))
    }
  }

  // ---- jalur, pos, peta: langsung tersimpan ----
  const routes = mountain?.routes ?? []
  const routeOf = (id) => routes.find((r) => r.id === id)
  const replaceRoute = (saved) => onRoutesChange(withRoutes(mountain, routes.some((r) => r.id === saved.id) ? routes.map((r) => (r.id === saved.id ? saved : r)) : [...routes, saved]))

  const run = async (fn, fallback) => {
    try {
      return await fn()
    } catch (err) {
      toast.error(errorText(err, fallback))
      throw err
    }
  }

  const saveRoute = (body) =>
    run(async () => {
      const editing = sheet.routeId && routeOf(sheet.routeId)
      const saved = editing ? await updateRoute(editing.id, body) : await createRoute(mountain.id, body)
      replaceRoute(saved)
      setSheet(null)
      toast.success(editing ? 'Jalur diperbarui' : 'Jalur ditambahkan')
    }, 'Gagal menyimpan jalur')

  const savePost = (post) =>
    run(async () => {
      const route = routeOf(sheet.routeId)
      const posts = sheet.postIndex == null ? [...route.posts, post] : route.posts.map((p, i) => (i === sheet.postIndex ? post : p))
      replaceRoute(await updateRoute(route.id, routeBody({ ...route, posts })))
      setSheet(null)
      toast.success(sheet.postIndex == null ? 'Pos ditambahkan' : 'Pos diperbarui')
    }, 'Gagal menyimpan pos')

  const saveGpx = (body, filled) =>
    run(async () => {
      replaceRoute(await updateRoute(sheet.routeId, body))
      setSheet(null)
      toast.success(filled ? `Data peta disimpan, ${filled} koordinat terisi dari waypoint` : 'Data peta jalur disimpan')
    }, 'Gagal menyimpan data peta')

  const confirmDelete = async () => {
    const { kind, route, postIndex } = confirm
    setBusy(true)
    try {
      if (kind === 'route') {
        await deleteRoute(route.id)
        onRoutesChange(withRoutes(mountain, routes.filter((r) => r.id !== route.id)))
        toast.success(`Jalur ${route.name} dihapus`)
      } else if (kind === 'post') {
        const body = routeBody(route)
        body.posts = body.posts.filter((_, i) => i !== postIndex)
        replaceRoute(await updateRoute(route.id, body))
        toast.success(`${route.posts[postIndex].name} dihapus`)
      } else {
        replaceRoute(await updateRoute(route.id, routeBody(route, { path: [] })))
        toast.success('Data peta jalur dihapus')
      }
      setConfirm(null)
    } catch (err) {
      toast.error(errorText(err, 'Gagal menghapus'))
    } finally {
      setBusy(false)
    }
  }

  const title = isNew ? 'Tambah Gunung' : 'Edit Gunung'
  const sheetRoute = sheet?.routeId ? routeOf(sheet.routeId) : null

  const actions = (
    <>
      <button type="button" onClick={onClose} disabled={saving} className={`${btn.base} ${btn.ghost}`}>
        {created && !dirty ? 'Selesai' : 'Batal'}
      </button>
      <button type="button" onClick={save} disabled={saving} className={`${btn.base} ${btn.primary}`}>
        <BusyLabel busy={saving} done={saved}>{isNew ? 'Simpan Gunung' : 'Simpan'}</BusyLabel>
      </button>
    </>
  )

  return (
    <>
      <AdminTopBar title={title} onBack={onClose} />
      <div className="mx-auto max-w-[1400px] px-5 pb-32 pt-4 lg:px-8 lg:pb-10 lg:pt-[26px]">
        <div className="mb-4 hidden items-end justify-between gap-4 lg:flex">
          <div>
            <nav className="mb-1 flex items-center gap-1.5 text-[12.5px] text-mute">
              <button type="button" onClick={() => go(BASE)} className="hover:text-pine">
                Kelola Gunung
              </button>
              <ChevronRight size={13} />
              <span className="font-semibold text-ink">{mountain?.name ?? 'Gunung baru'}</span>
            </nav>
            <h1 className="font-heading text-2xl font-bold">{title}</h1>
          </div>
          <div className="flex gap-2">{actions}</div>
        </div>

        <div className="lg:grid lg:grid-cols-[200px_minmax(0,760px)] lg:items-start lg:gap-8">
          <nav className="hidden lg:sticky lg:top-6 lg:block" aria-label="Bagian form">
            {SECTIONS.map(([id, label]) => (
              <a
                key={id}
                href={`#sec-${id}`}
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-[#4A5850] hover:bg-paper"
              >
                {label}
                {SECTIONS.find(([s]) => s === id)[2].some((k) => errors[k]) && <CircleAlert size={14} className="text-warn" />}
              </a>
            ))}
          </nav>

          <div className="space-y-3">
            <Section id="info" title="Info Dasar" desktop={desktop} open={isOpen('info')} onToggle={() => toggle('info')}>
              <Field label="Nama gunung *" htmlFor="mf-name" error={errors.name}>
                <Input maxLength={60} placeholder="Contoh: Gunung Batur" {...text('name')} />
              </Field>
              <div className="grid gap-x-2.5 sm:grid-cols-2">
                <Field label="Provinsi *" htmlFor="mf-province" error={errors.province}>
                  <Input maxLength={60} placeholder="Bali" {...text('province')} />
                </Field>
                <Field label="Lokasi / kabupaten *" htmlFor="mf-location" error={errors.location}>
                  <Input maxLength={60} placeholder="Bangli" {...text('location')} />
                </Field>
              </div>
              <Field label="Ketinggian (mdpl) *" htmlFor="mf-elevation" error={errors.elevation}>
                <Input inputMode="numeric" maxLength={4} placeholder="1717" {...text('elevation')} />
              </Field>
              <Field label="Tingkat kesulitan" error={errors.difficulty}>
                <div id="mf-difficulty">
                  <ChipPicker label="Tingkat kesulitan" options={DIFFICULTIES} value={f.difficulty} onChange={set('difficulty')} error={errors.difficulty} />
                </div>
              </Field>
              <Field label="Foto sampul" htmlFor="mf-cover" error={errors.cover} hint="Tempel tautan foto yang diawali https://. Kosongkan bila belum ada foto.">
                <div className="flex gap-2.5">
                  <Cover url={/^https:\/\//.test(f.cover.trim()) ? f.cover.trim() : null} className="size-[46px] shrink-0 rounded-[11px]" iconSize={18} />
                  <Input inputMode="url" placeholder="https://..." {...text('cover')} />
                </div>
              </Field>
              <Field label="Deskripsi umum" htmlFor="mf-description" hint={`${f.description.length}/2000`}>
                <Textarea maxLength={2000} className="min-h-[96px]" {...text('description')} />
              </Field>
              <Hint>Estimasi waktu gunung ditampilkan otomatis dari rentang waktu jalur-jalurnya.</Hint>
            </Section>

            <Section id="status" title="Status Gunung" desktop={desktop} open={isOpen('status')} onToggle={() => toggle('status')}>
              <div className="mb-3">
                <ChipPicker label="Status gunung" options={STATUSES} value={f.status} onChange={set('status')} tone={STATUS_TONE} />
              </div>
              <Hint>Kuota Penuh: kuota pendakian sedang habis, jalur belum ditutup.</Hint>
            </Section>

            <Section id="volcano" title={SECTION_TITLE.volcano} desktop={desktop} open={isOpen('volcano')} onToggle={() => toggle('volcano')}>
              <div className="mb-3 flex items-center gap-3">
                <span className="flex-1 text-[12.5px] font-semibold">Gunung ini adalah gunung api</span>
                <Toggle checked={f.isVolcano} onChange={set('isVolcano')} label="Gunung ini adalah gunung api" />
              </div>
              {f.isVolcano && (
                <>
                  <Field label="Level aktivitas" error={errors.volcanoLevel}>
                    <div id="mf-volcanoLevel">
                      <ChipPicker
                        label="Level aktivitas"
                        options={VOLCANO_LEVELS.map(([n, label]) => [n, label])}
                        value={f.volcanoLevel}
                        onChange={set('volcanoLevel')}
                        error={errors.volcanoLevel}
                      />
                    </div>
                  </Field>
                  <div className="grid gap-x-2.5 sm:grid-cols-2">
                    <Field label="Nama sumber" htmlFor="mf-sourceLabel">
                      <Input maxLength={80} placeholder="MAGMA Indonesia" {...text('sourceLabel')} />
                    </Field>
                    <Field label="Tautan sumber" htmlFor="mf-sourceUrl" error={errors.sourceUrl}>
                      <Input inputMode="url" placeholder="https://magma.esdm.go.id" {...text('sourceUrl')} />
                    </Field>
                  </div>
                  <Field
                    label="Terakhir diverifikasi"
                    htmlFor="mf-verifiedAt"
                    hint={legacyVerified && !f.verifiedAt ? `Tersimpan: ${legacyVerified}. Pilih tanggal untuk menggantinya.` : 'Waktu WIB'}
                  >
                    <Input type="datetime-local" {...text('verifiedAt')} />
                  </Field>
                  <Hint>Diisi manual oleh admin. Cek ke sumber resmi sebelum memperbarui.</Hint>
                </>
              )}
            </Section>

            <Section id="weather" title="Lokasi Prakiraan Cuaca" desktop={desktop} open={isOpen('weather')} onToggle={() => toggle('weather')}>
              <WeatherPicker
                adm4={f.weatherAdm4}
                place={f.weatherPlace}
                error={errors.weatherAdm4}
                onChange={({ adm4, place }) => {
                  setF((x) => ({ ...x, weatherAdm4: adm4, weatherPlace: place }))
                  setErrors((e) => ({ ...e, weatherAdm4: undefined }))
                }}
              />
            </Section>

            <Section id="hiking" title="Info Pendakian" desktop={desktop} open={isOpen('hiking')} onToggle={() => toggle('hiking')}>
              <Field label="Cara daftar" htmlFor="mf-registration">
                <Textarea maxLength={500} placeholder="Contoh: Daftar online lewat situs resmi taman nasional" {...text('registration')} />
              </Field>
              <div className="grid gap-x-2.5 sm:grid-cols-2">
                <Field label="Nama tautan resmi" htmlFor="mf-linkLabel">
                  <Input maxLength={80} placeholder="Situs resmi TN" {...text('linkLabel')} />
                </Field>
                <Field label="URL tautan resmi" htmlFor="mf-linkUrl" error={errors.linkUrl}>
                  <Input inputMode="url" placeholder="https://..." {...text('linkUrl')} />
                </Field>
              </div>
              <Field label="Pemandu">
                <ChipPicker
                  label="Pemandu"
                  options={GUIDE_CHOICES.map((c) => [c, c])}
                  value={f.guideChoice}
                  onChange={(v) => set('guideChoice')(f.guideChoice === v ? '' : v)}
                />
              </Field>
              <Field label="Keterangan pemandu (opsional)" htmlFor="mf-guideNote">
                <Input maxLength={180} placeholder="Contoh: Wajib untuk pendaki pemula" {...text('guideNote')} />
              </Field>
              <Field label="Aturan & persyaratan" htmlFor="mf-rules">
                <Textarea maxLength={1000} {...text('rules')} />
              </Field>
              <Field label="Waktu terbaik" htmlFor="mf-bestTime">
                <Input maxLength={200} placeholder="Contoh: April–Oktober (musim kemarau)" {...text('bestTime')} />
              </Field>
              <h3 className="mb-2 border-t border-line pt-3 text-[12.5px] font-bold">Kontak darurat</h3>
              <div className="grid grid-cols-2 gap-x-2.5">
                <Field label="SAR setempat" htmlFor="mf-sarName">
                  <Input maxLength={80} placeholder="Basarnas Bali" {...text('sarName')} />
                </Field>
                <Field label="Telepon SAR" htmlFor="mf-sarPhone">
                  <Input inputMode="tel" maxLength={30} {...text('sarPhone')} />
                </Field>
                <Field label="Klinik / puskesmas" htmlFor="mf-clinicName">
                  <Input maxLength={80} {...text('clinicName')} />
                </Field>
                <Field label="Telepon klinik" htmlFor="mf-clinicPhone">
                  <Input inputMode="tel" maxLength={30} {...text('clinicPhone')} />
                </Field>
              </div>
            </Section>

            <Section id="routes" title="Jalur & Pos" desktop={desktop} open={isOpen('routes')} onToggle={() => toggle('routes')}>
              {isNew ? (
                <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[#C9D3C4] px-5 py-7 text-center">
                  <Lock size={22} className="text-mute" />
                  <p className="text-[12px] leading-normal text-mute">
                    Simpan data gunung dulu. Setelah tersimpan, jalur dan pos bisa ditambahkan di sini dan langsung tersimpan satu per satu.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {!routes.length && (
                    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[#C9D3C4] px-5 py-6 text-center">
                      <MapIcon size={22} className="text-pine" />
                      <p className="text-[12px] text-mute">Belum ada jalur. Tambahkan jalur pendakian gunung ini.</p>
                    </div>
                  )}
                  {routes.map((r) => (
                    <RouteCard
                      key={r.id}
                      route={r}
                      actions={{
                        onEdit: () => setSheet({ kind: 'route', routeId: r.id }),
                        onDelete: () => setConfirm({ kind: 'route', route: r }),
                        onAddPost: () => setSheet({ kind: 'post', routeId: r.id, postIndex: null }),
                        onEditPost: (i) => setSheet({ kind: 'post', routeId: r.id, postIndex: i }),
                        onDeletePost: (i) => setConfirm({ kind: 'post', route: r, postIndex: i }),
                        onUploadGpx: () => setSheet({ kind: 'gpx', routeId: r.id }),
                        onDeleteMap: () => setConfirm({ kind: 'map', route: r }),
                      }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'route' })}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-pine py-3 text-[13px] font-semibold text-pine"
                  >
                    <Plus size={16} />
                    Tambah Jalur
                  </button>
                </div>
              )}
            </Section>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-line bg-stone px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3.5 lg:hidden [&>*]:flex-1">
        {actions}
      </div>

      {sheet?.kind === 'route' && (
        <RouteSheet
          route={sheetRoute}
          otherNames={routes.filter((r) => r.id !== sheet.routeId).map((r) => r.name)}
          onSave={saveRoute}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'post' && sheetRoute && (
        <PostSheet
          post={sheet.postIndex == null ? null : sheetRoute.posts[sheet.postIndex]}
          routeName={`Jalur ${sheetRoute.name}`}
          otherNames={sheetRoute.posts.filter((_, i) => i !== sheet.postIndex).map((p) => p.name)}
          onSave={savePost}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'gpx' && sheetRoute && <GpxSheet route={sheetRoute} onSave={saveGpx} onClose={() => setSheet(null)} />}

      {confirm && (
        <ConfirmDialog
          icon={Trash2}
          danger
          busy={busy}
          busyLabel="Menghapus..."
          title={confirm.kind === 'route' ? `Hapus jalur ${confirm.route.name}?` : confirm.kind === 'post' ? `Hapus ${confirm.route.posts[confirm.postIndex].name}?` : 'Hapus data peta jalur?'}
          confirmLabel="Hapus"
          onCancel={() => setConfirm(null)}
          onConfirm={confirmDelete}
        >
          {confirm.kind === 'route'
            ? `Jalur ${confirm.route.name} beserta ${confirm.route.posts.length} pos dan data peta GPX-nya akan dihapus permanen. Logbook, checklist, dan ulasan pengguna yang menyebut jalur ini tidak ikut terhapus.`
            : confirm.kind === 'post'
              ? `Pos ${confirm.route.posts[confirm.postIndex].name} pada jalur ${confirm.route.name} akan dihapus beserta koordinat dan tag-nya.`
              : `Jalur ${confirm.route.name} akan berstatus Peta belum tersedia. Pengguna tidak bisa lagi melihat garis jalur atau mengunduh peta offline-nya sampai GPX baru diunggah.`}
        </ConfirmDialog>
      )}
    </>
  )
}

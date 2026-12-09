import { useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Image, Monitor, Smartphone, TriangleAlert, Upload, X } from 'lucide-react'
import PanelFrame from '../PanelFrame'
import { btn } from '../buttonStyles'
import SlidePreview from './SlidePreview'
import Toggle from '../../ui/Toggle'
import { Input } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { createPromotion, updatePromotion } from '../../../api/admin'
import { dayLabel } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'
import { SLIDE_PALETTE, mobileTitleSize } from '../../../utils/heroSlides'
import { IMAGE_LIMITS, MAX_ACTIVE, PAGES, TYPES, slideStatus, todayWib } from './promoFormat'
import { useFlag } from '../../../hooks/useFlag'
import BusyLabel from '../../ui/BusyLabel'

const SPONSOR_URL = /^https:\/\/[^\s/]+\.[^\s]+$/
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// tujuan slide dipecah untuk formulir: page = rute tetap | 'mountain' | 'other' (rute lain yang sudah ada)
function parseTarget(slide) {
  if (!slide) return { page: '', mountain: null, url: '' }
  if (slide.external) return { page: '', mountain: null, url: slide.to }
  const m = slide.to.match(/^\/mountain\/([^/?#]+)$/)
  if (m) return { page: 'mountain', mountain: m[1], url: '' }
  return { page: PAGES.some((p) => p.id === slide.to) ? slide.to : 'other', mountain: null, url: '' }
}

const Card = ({ title, sub, children, aside }) => (
  <section className="space-y-3 rounded-2xl border border-line bg-paper p-3.5">
    {title && (
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-heading text-[14px] font-bold">
          {title}
          {sub && <small className="mt-0.5 block font-body text-[11.5px] font-normal text-mute">{sub}</small>}
        </h3>
        {aside}
      </div>
    )}
    {children}
  </section>
)

function Label({ children, count, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex justify-between text-[11.5px] font-semibold md:text-xs">
      <span>{children}</span>
      {count && <span className="font-normal text-mute">{count}</span>}
    </label>
  )
}

const Err = ({ children }) => (children ? <p className="mt-1.5 text-[11px] font-semibold text-warn">{children}</p> : null)
const Hint = ({ children }) => <p className="mt-1.5 text-[11px] leading-normal text-mute">{children}</p>

const chip = (on) =>
  `rounded-full border px-3 py-[7px] text-[12px] font-semibold disabled:opacity-50 ${on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'}`

// satu slot gambar: thumbnail, tombol Unggah/Ganti/Hapus, peringatan rasio
function ImageSlot({ slot, value, icon: Icon, invalid, onPick, onRemove, onMeasure, children }) {
  const inputRef = useRef(null)
  const limit = IMAGE_LIMITS[slot]
  const ratio = value?.w && value?.h ? value.w / value.h : null
  const ratioOff = limit.ratio && ratio && Math.abs(ratio - limit.ratio) / limit.ratio > 0.25
  return (
    <div className="flex gap-3">
      <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-stone text-mute h-[52px] w-[80px]`}>
        {value ? <img src={value.url} alt="" className="size-full object-cover" onLoad={(e) => onMeasure(e.currentTarget)} /> : <Icon size={20} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current.click()}
            className={`inline-flex items-center gap-1 rounded-full border bg-paper px-3 py-1.5 text-[12px] font-semibold ${invalid ? 'border-warn text-warn' : 'border-line'}`}
          >
            <Upload size={13} />
            {value ? 'Ganti' : 'Unggah'}
          </button>
          {value && (
            <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-semibold text-warn">
              <X size={13} />
              Hapus
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] leading-normal text-mute">{children}</p>
        {ratioOff && (
          <p className="mt-1 text-[11px] font-semibold text-amber">
            Rasio gambar {ratio.toFixed(1).replace('.', ',')} : 1, jauh dari saran {limit.ratioLabel}. Sebagian gambar akan terpotong.
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          hidden
          onChange={(e) => {
            const file = e.target.files[0]
            e.target.value = ''
            if (file) onPick(file)
          }}
        />
      </div>
    </div>
  )
}

// Editor slide Promosi Beranda. slide = null untuk slide baru; slides = semua slide (untuk hitung slot);
// dirtyRef diisi true selama ada perubahan yang belum disimpan.
export default function PromotionEditor({ slide, slides, mountains, variant, dirtyRef, onSaved, onClose }) {
  const toast = useToast()
  const isNew = !slide
  const [f, setF] = useState(() => ({
    mode: slide?.mode ?? 'text',
    type: slide?.type ?? 'info',
    eyebrow: slide?.eyebrow ?? '',
    title: slide?.title ?? '',
    cta: slide?.cta ?? '',
    bg: slide?.bg ?? 0,
    focus: slide?.focus ?? 'center',
    alt: slide?.alt ?? '',
    published: slide?.published ?? true,
    startAt: slide?.startAt ?? '',
    endAt: slide?.endAt ?? '',
    ...parseTarget(slide),
  }))
  // gambar: { url, file?, w?, h? } | null. url berkas baru adalah object URL lokal.
  const [images, setImages] = useState(() => ({
    image: slide?.image ? { url: slide.image } : null,
    imageDesktop: slide?.imageDesktop ? { url: slide.imageDesktop } : null,
    imageMobile: slide?.imageMobile ? { url: slide.imageMobile } : null,
  }))
  const [device, setDevice] = useState('m')
  const [fits, setFits] = useState(true)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, flashSaved] = useFlag()
  const objectUrls = useRef([])

  const snapshot = (form, imgs) => JSON.stringify([form, Object.values(imgs).map((x) => x?.url ?? null)])
  const [initial, setInitial] = useState(() => snapshot(f, images))
  const dirty = snapshot(f, images) !== initial

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty, dirtyRef])
  useEffect(() => {
    const urls = objectUrls.current
    return () => {
      dirtyRef.current = false
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [dirtyRef])

  const set = (patch) => {
    setF((x) => ({ ...x, ...patch }))
    setErrors((e) => {
      const next = { ...e }
      for (const k of Object.keys(patch)) delete next[k]
      if ('page' in patch || 'mountain' in patch || 'url' in patch || 'type' in patch) delete next.target
      if ('title' in patch || 'eyebrow' in patch || 'cta' in patch || 'type' in patch) delete next.fit
      if ('startAt' in patch || 'endAt' in patch || 'published' in patch) delete next.published
      return next
    })
  }

  const sponsor = f.type === 'sponsor'
  const text = f.mode === 'text'
  const to = sponsor ? f.url.trim() : f.page === 'mountain' ? (f.mountain ? `/mountain/${f.mountain}` : '') : f.page === 'other' ? slide.to : f.page
  const preview = {
    id: slide?.id ?? 'new',
    mode: f.mode,
    type: f.type,
    eyebrow: f.eyebrow.trim(),
    title: f.title.trim(),
    cta: f.cta.trim(),
    bg: f.bg,
    focus: f.focus,
    image: images.image?.url ?? null,
    imageDesktop: images.imageDesktop?.url ?? null,
    imageMobile: images.imageMobile?.url ?? null,
    alt: f.alt,
    to,
    external: sponsor,
  }
  const today = todayWib()
  const status = slideStatus(f, today)
  const othersActive = slides.filter((s) => s.id !== slide?.id && s.published && s.status !== 'ended').length

  const pickImage = (slot, file) => {
    const limit = IMAGE_LIMITS[slot]
    if (!IMAGE_TYPES.includes(file.type)) return toast.error('Gambar harus JPG, PNG, atau WebP')
    if (file.size > limit.bytes) return toast.error(`Ukuran ${(file.size / 1e6).toFixed(1).replace('.', ',')} MB melebihi batas ${limit.label}`)
    const url = URL.createObjectURL(file)
    objectUrls.current.push(url)
    setImages((x) => ({ ...x, [slot]: { url, file } }))
    setErrors((e) => ({ ...e, [slot]: undefined }))
    if (slot !== 'image') setDevice(slot === 'imageDesktop' ? 'd' : 'm')
  }
  // ukuran asli gambar dibaca saat thumbnail selesai dimuat, untuk peringatan rasio
  const measure = (slot) => (img) =>
    setImages((x) => (x[slot] ? { ...x, [slot]: { ...x[slot], w: img.naturalWidth, h: img.naturalHeight } } : x))

  const save = async () => {
    const e = {}
    if (text) {
      if (!f.title.trim()) e.title = 'Judul wajib diisi'
      if (!f.cta.trim()) e.cta = 'Teks tombol wajib diisi'
      if (!fits) e.fit = true
    } else {
      if (!images.imageDesktop) e.imageDesktop = 'Gambar desktop wajib diunggah'
      if (!images.imageMobile) e.imageMobile = 'Gambar HP wajib diunggah'
      if (!f.alt.trim()) e.alt = 'Teks alternatif wajib diisi'
    }
    if (sponsor) {
      if (!SPONSOR_URL.test(to)) e.target = 'Alamat harus diawali https:// dan lengkap, contoh https://contoh-toko.id'
    } else if (!f.page) e.target = 'Pilih tujuan'
    else if (f.page === 'mountain' && !f.mountain) e.target = 'Pilih gunungnya'
    if (f.startAt && f.endAt && f.endAt < f.startAt) e.endAt = 'Tanggal selesai tidak boleh sebelum tanggal mulai'
    if (f.published && status !== 'ended' && othersActive >= MAX_ACTIVE)
      e.published = `Slot tayang penuh (${MAX_ACTIVE} slide). Simpan sebagai draf, atau jadikan draf slide lain dulu.`
    setErrors(e)
    if (Object.keys(e).length) {
      toast.error('Periksa lagi isian yang ditandai')
      return
    }

    const body = new FormData()
    const put = (k, v) => body.append(k, String(v))
    put('mode', f.mode)
    put('type', f.type)
    put('to', to)
    put('published', f.published)
    put('startAt', f.startAt)
    put('endAt', f.endAt)
    put('focus', f.focus)
    if (text) {
      put('eyebrow', f.eyebrow.trim())
      put('title', f.title.trim())
      put('cta', f.cta.trim())
      put('bg', f.bg)
      if (images.image?.file) body.append('image', images.image.file)
      if (!images.image && slide?.image && slide.mode === 'text') put('removeImage', true)
    } else {
      put('alt', f.alt.trim())
      if (images.imageDesktop.file) body.append('imageDesktop', images.imageDesktop.file)
      if (images.imageMobile.file) body.append('imageMobile', images.imageMobile.file)
    }

    setSaving(true)
    try {
      const saved = isNew ? await createPromotion(body) : await updatePromotion(slide.id, body)
      setInitial(snapshot(f, images))
      dirtyRef.current = false
      flashSaved()
      toast.success(isNew ? `Slide ditambahkan${saved.published ? '' : ' sebagai draf'}` : 'Slide diperbarui')
      onSaved(saved, isNew)
    } catch (err) {
      if (err?.code === 'PROMOTION_SLOTS_FULL') setErrors({ published: errorText(err) })
      toast.error(errorText(err, 'Gagal menyimpan slide'))
    } finally {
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
        <BusyLabel busy={saving} done={saved}>{isNew ? 'Tambah Slide' : 'Simpan'}</BusyLabel>
      </button>
    </>
  )

  const fitNote =
    text && !fits ? (
      <p className={`mt-2 flex items-start gap-1.5 text-[11.5px] font-semibold ${errors.fit ? 'text-warn' : 'text-amber'}`}>
        <TriangleAlert size={14} className="mt-px shrink-0" />
        Di HP teksnya tidak muat sehingga judul atau tombol terpotong. Persingkat judul atau teks kecilnya.
      </p>
    ) : !text && (!images.imageDesktop || !images.imageMobile) ? (
      <Hint>Unggah gambar desktop dan HP; pratinjau menampilkan sesuai ukurannya.</Hint>
    ) : (
      <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-pine">
        <Check size={14} />
        Muat di bingkai HP (350 × 172){page ? '' : ' dan desktop (1100 × 250)'}
      </p>
    )

  const previewCard = page ? (
    <Card
      title="Pratinjau"
      aside={
        <div className="flex rounded-full border border-line bg-stone p-0.5">
          {[
            ['m', 'HP', Smartphone],
            ['d', 'Desktop', Monitor],
          ].map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setDevice(k)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${device === k ? 'bg-paper text-ink shadow-sm' : 'text-mute'}`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      }
    >
      <SlidePreview slide={preview} device={device} onFit={device === 'm' ? setFits : undefined} />
      {/* ukuran HP selalu diukur supaya peringatan "terpotong" tetap benar saat tab Desktop dipilih */}
      {device === 'd' && (
        <div className="pointer-events-none invisible absolute h-0 w-[350px] overflow-hidden">
          <SlidePreview slide={preview} device="m" onFit={setFits} />
        </div>
      )}
      {fitNote}
    </Card>
  ) : (
    <Card title="Pratinjau" sub="Sama dengan tampilan di beranda. Banner berganti otomatis tiap 3,5 detik.">
      <div>
        <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-mute">
          <Monitor size={13} />
          Desktop (1100 × 250)
        </p>
        <SlidePreview slide={preview} device="d" />
      </div>
      <div className="max-w-[350px]">
        <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-mute">
          <Smartphone size={13} />
          HP (350 × 172)
        </p>
        <SlidePreview slide={preview} device="m" onFit={setFits} />
      </div>
      {fitNote}
    </Card>
  )

  const size = mobileTitleSize(f.title)

  return (
    <PanelFrame variant={variant} title={isNew ? 'Slide Baru' : 'Ubah Slide'} onBack={onClose} actions={actions}>
      <Card>
        <div>
          <Label>Cara membuat slide</Label>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['text', 'Isi teks', 'Judul + tombol'],
              ['image', 'Gambar sendiri', 'Desain Canva, dll.'],
            ].map(([k, label, sub]) => (
              <button
                key={k}
                type="button"
                onClick={() => set({ mode: k })}
                className={`rounded-xl border px-3 py-2.5 text-left text-[13px] font-semibold ${f.mode === k ? 'border-pine bg-[#E7F0E1] text-pine-deep' : 'border-line bg-paper'}`}
              >
                {label}
                <small className="block text-[11px] font-normal text-mute">{sub}</small>
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Jenis</Label>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(TYPES).map(([k, t]) => (
              <button key={k} type="button" className={chip(f.type === k)} onClick={() => set({ type: k })}>
                {t.label}
              </button>
            ))}
          </div>
          <Hint>{TYPES[f.type].hint}</Hint>
        </div>
      </Card>

      {previewCard}

      {text ? (
        <Card title="Isi slide">
          <div>
            <Label htmlFor="pr-eyebrow" count={`${f.eyebrow.length}/40`}>
              Teks kecil di atas judul
            </Label>
            <Input id="pr-eyebrow" value={f.eyebrow} maxLength={40} placeholder="Contoh: Sebelum berangkat" onChange={(e) => set({ eyebrow: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="pr-title" count={`${f.title.length}/70`}>
              Judul <em className="not-italic text-warn">*</em>
            </Label>
            <Input
              id="pr-title"
              value={f.title}
              maxLength={70}
              aria-invalid={Boolean(errors.title)}
              placeholder="Contoh: Cek aturan adat sebelum mendaki"
              onChange={(e) => set({ title: e.target.value })}
            />
            <Hint>
              Ukuran judul di HP: {size.label}
              {f.title.trim().length > 30 ? '. Makin panjang judul, makin kecil hurufnya.' : ''}
            </Hint>
            <Err>{errors.title}</Err>
          </div>
          <div>
            <Label htmlFor="pr-cta" count={`${f.cta.length}/20`}>
              Teks tombol <em className="not-italic text-warn">*</em>
            </Label>
            <Input id="pr-cta" value={f.cta} maxLength={20} aria-invalid={Boolean(errors.cta)} placeholder="Contoh: Cari Gunung" onChange={(e) => set({ cta: e.target.value })} />
            <Err>{errors.cta}</Err>
          </div>
          <div>
            <Label>Warna latar</Label>
            <div className="flex gap-2">
              {SLIDE_PALETTE.map(([from, end], i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Warna ${i + 1}`}
                  aria-pressed={f.bg === i}
                  onClick={() => set({ bg: i })}
                  className={`size-9 rounded-full ${f.bg === i ? 'ring-2 ring-pine ring-offset-2' : ''}`}
                  style={{ background: `linear-gradient(160deg, ${from}, ${end} 78%)` }}
                />
              ))}
            </div>
            <Hint>Dipakai bila tidak ada gambar latar.</Hint>
          </div>
          <div>
            <Label>Gambar latar (opsional)</Label>
            <ImageSlot
              slot="image"
              value={images.image}
              icon={Image}
              onPick={(file) => pickImage('image', file)}
              onRemove={() => setImages((x) => ({ ...x, image: null }))}
              onMeasure={measure('image')}
            >
              Foto atau desain <b>tanpa tulisan</b>, maks. {IMAGE_LIMITS.image.label}. Otomatis dipotong pas di HP dan desktop, dengan lapisan
              gelap supaya teks terbaca.
            </ImageSlot>
          </div>
          {images.image && (
            <div>
              <Label>Bagian gambar yang diutamakan</Label>
              <div className="flex gap-1.5">
                {[
                  ['left', 'Kiri'],
                  ['center', 'Tengah'],
                  ['right', 'Kanan'],
                ].map(([k, label]) => (
                  <button key={k} type="button" className={chip(f.focus === k)} onClick={() => set({ focus: k })}>
                    {label}
                  </button>
                ))}
              </div>
              <Hint>Di HP gambar lebih banyak terpotong; bagian ini yang dijaga tetap terlihat.</Hint>
            </div>
          )}
        </Card>
      ) : (
        <Card title="Gambar banner" sub="Seluruh banner bisa diklik dan membuka tujuan di bawah. Tidak ada tombol.">
          <div>
            <Label>
              Gambar desktop <em className="not-italic text-warn">*</em>
            </Label>
            <ImageSlot
              slot="imageDesktop"
              value={images.imageDesktop}
              icon={Monitor}
              invalid={Boolean(errors.imageDesktop)}
              onPick={(file) => pickImage('imageDesktop', file)}
              onRemove={() => setImages((x) => ({ ...x, imageDesktop: null }))}
              onMeasure={measure('imageDesktop')}
            >
              Saran 2400 × 520 px (± 4,6 : 1), JPG/PNG/WebP, maks. 1 MB.
            </ImageSlot>
            <Err>{errors.imageDesktop}</Err>
          </div>
          <div>
            <Label>
              Gambar HP <em className="not-italic text-warn">*</em>
            </Label>
            <ImageSlot
              slot="imageMobile"
              value={images.imageMobile}
              icon={Smartphone}
              invalid={Boolean(errors.imageMobile)}
              onPick={(file) => pickImage('imageMobile', file)}
              onRemove={() => setImages((x) => ({ ...x, imageMobile: null }))}
              onMeasure={measure('imageMobile')}
            >
              Saran 720 × 360 px (2 : 1), maks. 500 KB. Taruh tulisan penting di tengah, jauh dari tepi.
            </ImageSlot>
            <Err>{errors.imageMobile}</Err>
          </div>
          <div>
            <Label htmlFor="pr-alt" count={`${f.alt.length}/100`}>
              Teks alternatif <em className="not-italic text-warn">*</em>
            </Label>
            <Input
              id="pr-alt"
              value={f.alt}
              maxLength={100}
              aria-invalid={Boolean(errors.alt)}
              placeholder="Tuliskan isi banner, contoh: Peta offline kini tersedia untuk Gunung Agung"
              onChange={(e) => set({ alt: e.target.value })}
            />
            <Err>{errors.alt}</Err>
            <Hint>Dibacakan pembaca layar dan tampil bila gambar gagal dimuat.</Hint>
          </div>
        </Card>
      )}

      <Card title={text ? 'Tujuan tombol' : 'Tujuan saat banner diklik'}>
        <div className={`overflow-hidden rounded-xl border ${errors.target ? 'border-warn' : 'border-line'}`}>
          {PAGES.map((p) => (
            <div key={p.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                disabled={sponsor}
                onClick={() => set({ page: p.id })}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] disabled:opacity-50"
              >
                <span className={`size-4 shrink-0 rounded-full border-2 ${!sponsor && f.page === p.id ? 'border-[5px] border-pine' : 'border-line'}`} />
                <span className="flex-1 font-medium">{p.label}</span>
                <code className="text-[11px] text-mute">{p.path ?? p.id}</code>
              </button>
              {!sponsor && p.id === 'mountain' && f.page === 'mountain' && (
                <div className="flex max-h-[148px] flex-wrap gap-1.5 overflow-y-auto px-3 pb-3 pl-9">
                  {!mountains ? (
                    <span className="text-[11.5px] text-mute">Memuat daftar gunung...</span>
                  ) : (
                    mountains.map((m) => (
                      <button key={m.id} type="button" className={chip(f.mountain === m.id)} onClick={() => set({ mountain: m.id })}>
                        {m.name}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
          {f.page === 'other' && !sponsor && (
            <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5 text-[13px]">
              <span className="size-4 shrink-0 rounded-full border-[5px] border-pine" />
              <span className="flex-1 font-medium">Rute saat ini</span>
              <code className="text-[11px] text-mute">{slide.to}</code>
            </div>
          )}
          <div>
            <button
              type="button"
              disabled={!sponsor}
              onClick={() => set({ type: 'sponsor' })}
              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] disabled:opacity-60"
            >
              <span className={`size-4 shrink-0 rounded-full border-2 ${sponsor ? 'border-[5px] border-pine' : 'border-line'}`} />
              <span className="flex-1 font-medium">
                Situs luar {!sponsor && <small className="text-[11px] font-normal text-mute">(khusus Sponsor)</small>}
              </span>
              <ExternalLink size={14} className="text-mute" />
            </button>
            {sponsor && (
              <div className="px-3 pb-3 pl-9">
                <Input value={f.url} placeholder="https://contoh-toko.id/promo" aria-label="Alamat situs sponsor" onChange={(e) => set({ url: e.target.value })} />
                <Hint>Wajib https://. Dibuka di tab baru dengan rel="sponsored noopener".</Hint>
              </div>
            )}
          </div>
        </div>
        <Err>{errors.target}</Err>
        {sponsor && <Hint>Slide Sponsor selalu mengarah ke situs luar; jenis lain hanya ke halaman di dalam aplikasi.</Hint>}
      </Card>

      <Card title="Jadwal tayang">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <b className="block text-[13px]">Tayangkan</b>
            <span className="text-[11.5px] leading-normal text-mute">
              {!f.published
                ? 'Kalau dimatikan, slide disimpan sebagai draf.'
                : status === 'scheduled'
                  ? `Mulai tayang ${dayLabel(f.startAt)}.`
                  : status === 'ended'
                    ? 'Tanggal selesai sudah lewat, jadi slide tidak tampil.'
                    : 'Tampil di beranda sesuai jadwal di bawah.'}
            </span>
          </div>
          <Toggle checked={f.published} onChange={(v) => set({ published: v })} label="Tayangkan" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <Label htmlFor="pr-start">Mulai</Label>
            <Input id="pr-start" type="date" value={f.startAt} onChange={(e) => set({ startAt: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="pr-end">Selesai</Label>
            <Input id="pr-end" type="date" value={f.endAt} aria-invalid={Boolean(errors.endAt)} onChange={(e) => set({ endAt: e.target.value })} />
          </div>
        </div>
        <Err>{errors.endAt}</Err>
        <Hint>Opsional. Kosongkan untuk tayang terus sampai diubah. Cocok untuk kabar sementara, misal penutupan jalur.</Hint>
        <Err>{errors.published}</Err>
      </Card>
    </PanelFrame>
  )
}

import { useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Plus, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PLAN_PAGE } from '../../../utils/errors'
import Section from '../../mountain/detail/Section'
import PhotoViewer from '../../ui/PhotoViewer'

// foto dikecilkan otomatis sebelum diunggah (utils/compressImage), jadi foto HP besar tetap diterima
const MAX_BYTES = 20 * 1024 * 1024
const tile = 'h-24 w-24 shrink-0 rounded-xl md:h-auto md:w-auto md:aspect-[4/3] md:rounded-[14px]'

// planLimited: batas berasal dari paket Free, jadi ditawarkan tautan ke paket Pro
export default function PhotoSection({ photos, max, planLimited = false, uploading, onAdd, onError }) {
  const inputRef = useRef(null)
  const full = photos.length >= max
  const [viewing, setViewing] = useState(null)
  const viewable = photos.filter((p) => p.url).map((p, i) => ({ id: p.id, url: p.url, alt: `Foto pendakian ${i + 1}` }))

  const pick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return onError('File harus berupa gambar')
    if (file.size > MAX_BYTES) return onError('Ukuran foto maksimal 20 MB')
    onAdd(file)
  }

  return (
    <Section title="Foto">
      <input ref={inputRef} type="file" accept="image/*" onChange={pick} tabIndex={-1} className="sr-only" />

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:px-0">
        {photos.map((p, i) =>
          p.url ? (
            <button
              key={p.id}
              type="button"
              onClick={() => setViewing(i)}
              aria-label={`Perbesar foto pendakian ${i + 1}`}
              className={`${tile} overflow-hidden transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf-deep`}
            >
              <img src={p.url} alt={`Foto pendakian ${i + 1}`} loading="lazy" className="size-full object-cover" />
            </button>
          ) : (
            <div
              key={p.id}
              role="img"
              aria-label={`Foto pendakian ${i + 1}`}
              className={tile}
              style={{ background: `linear-gradient(160deg, ${p.gradient[0]}, ${p.gradient[1]})` }}
            />
          ),
        )}

        {uploading && (
          <div
            className={`${tile} flex animate-pulse items-center justify-center bg-line text-[11px] text-mute`}
            aria-live="polite"
          >
            Mengunggah...
          </div>
        )}

        {!full && !uploading && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Tambah foto"
            className={`${tile} flex flex-col items-center justify-center gap-1 border-[1.5px] border-dashed border-line text-xs text-mute hover:bg-[#EEF2EA]`}
          >
            <Plus size={20} />
            <span className="hidden md:inline">Tambah Foto</span>
          </button>
        )}
      </div>

      {full &&
        (planLimited ? (
          <p className="mt-2.5 text-[11px] text-mute">
            Paket Free maksimal {max} foto per entri.
            {photos.length > max && ` Foto yang sudah ada tetap aman; hapus sampai kurang dari ${max} untuk menambah.`}{' '}
            <Link to={PLAN_PAGE} className="inline-flex items-center gap-0.5 font-semibold text-leaf-deep">
              <Sparkles size={11} />
              Lihat paket Pro
            </Link>
          </p>
        ) : (
          <p className="mt-2.5 text-[11px] text-mute">Batas {max} foto per entri sudah tercapai.</p>
        ))}
      <AnimatePresence>
        {viewing !== null && (
          <PhotoViewer photos={viewable} index={viewable.findIndex((p) => p.id === photos[viewing]?.id)} onClose={() => setViewing(null)} />
        )}
      </AnimatePresence>
    </Section>
  )
}

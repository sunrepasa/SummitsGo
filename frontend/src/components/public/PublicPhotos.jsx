import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import Section from '../mountain/detail/Section'
import PhotoViewer from '../ui/PhotoViewer'

// foto entri publik, hanya untuk dilihat; bagian disembunyikan bila tidak ada foto
export default function PublicPhotos({ photos }) {
  const [viewing, setViewing] = useState(null)
  if (photos.length === 0) return null
  const viewable = photos.filter((p) => p.url).map((p, i) => ({ id: p.id, url: p.url, alt: `Foto pendakian ${i + 1}` }))

  return (
    <Section title="Foto">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:px-0">
        {photos.map((p, i) => {
          const tile = 'h-24 w-24 shrink-0 rounded-xl md:h-auto md:w-auto md:aspect-[4/3] md:rounded-[14px]'
          return p.url ? (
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
          )
        })}
      </div>
      <AnimatePresence>
        {viewing !== null && (
          <PhotoViewer photos={viewable} index={viewable.findIndex((p) => p.id === photos[viewing]?.id)} onClose={() => setViewing(null)} />
        )}
      </AnimatePresence>
    </Section>
  )
}

import { Check, Download, Map as MapIcon, MapPinned } from 'lucide-react'
import RoutePreview from './RoutePreview'
import Section from './Section'
import { getSavedMap, mapIdOf } from '../../../utils/savedMaps'

const btn = 'flex w-full items-center justify-center gap-1.5 rounded-xl font-semibold'
const off = 'pointer-events-none bg-[#E3E7E0] text-[#9AA59E]'

// dirender dua kali oleh halaman (mobile di tengah alur, desktop di sidebar); state-nya dipegang halaman
export default function MapCard({ mountainId, routes, activeRoute, onSelectRoute, onDownload, onOpen, className = '' }) {
  const available = Boolean(activeRoute?.mapAvailable)
  const saved = available && Boolean(getSavedMap(mapIdOf(mountainId, activeRoute.name)))

  return (
    <Section title="Peta & Live Location" className={className}>
      {routes.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2 md:mb-3">
          {routes.map((r) => {
            const active = r.name === activeRoute?.name
            return (
              <button
                key={r.name}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectRoute(r.name)}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] md:px-3.5 md:py-[7px] md:text-xs ${
                  active ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-ink'
                }`}
              >
                Via {r.name}
              </button>
            )
          })}
        </div>
      )}

      {available ? (
        <RoutePreview mountainId={mountainId} route={activeRoute.name} onOpen={onOpen} className="mb-2.5 h-[150px] md:mb-3 md:h-[170px]" />
      ) : (
        <div className="mb-2.5 flex h-[120px] flex-col items-center justify-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-line bg-[#E9ECE6] text-center text-mute md:mb-3 md:h-[150px]">
          <MapIcon size={28} />
          <small className="px-3 text-[11.5px] font-medium md:text-xs">
            {routes.length === 0 ? 'Peta belum tersedia untuk gunung ini' : 'Peta jalur ini belum tersedia'}
          </small>
        </div>
      )}

      <button
        type="button"
        disabled={!available}
        onClick={onOpen}
        className={`${btn} py-[11px] text-[13px] md:py-3 md:text-[13.5px] ${available ? 'bg-pine text-white' : off}`}
      >
        <MapPinned size={15} />
        Buka Peta Pendakian
      </button>
      {saved ? (
        <p className={`${btn} mt-2 py-[9px] text-[12.5px] text-leaf-deep md:mt-[9px]`}>
          <Check size={15} />
          Peta jalur {activeRoute.name} tersimpan offline
        </p>
      ) : (
        <button
          type="button"
          disabled={!available}
          onClick={onDownload}
          className={`${btn} mt-2 py-[9px] text-[12.5px] md:mt-[9px] md:py-[11px] md:text-[13px] ${available ? 'bg-[#E7F0E1] text-pine-deep' : off}`}
        >
          <Download size={15} />
          Unduh Peta Offline{activeRoute ? ` — ${activeRoute.name}` : ''}
        </button>
      )}
    </Section>
  )
}

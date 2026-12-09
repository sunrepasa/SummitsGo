import { Map as MapIcon } from 'lucide-react'
import LeafletMap from '../../map/LeafletMap'
import { getRouteMap } from '../../../api/routeMap'
import { useAsync } from '../../../hooks/useAsync'

// Pratinjau kecil garis jalur dan posnya di kartu peta. Tidak bisa digeser; mengetuknya membuka halaman peta.
export default function RoutePreview({ mountainId, route, onOpen, className = '' }) {
  const { data, loading, error } = useAsync(() => getRouteMap(mountainId, route), [mountainId, route])

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Buka peta jalur ${route}`}
      className={`relative block w-full overflow-hidden rounded-[14px] bg-[#DDE7D8] ${className}`}
    >
      {data && <LeafletMap key={`${mountainId}:${route}`} routeMap={data} preview className="pointer-events-none absolute inset-0" />}
      {(loading || error) && (
        <span className={`absolute inset-0 flex items-center justify-center text-pine ${loading ? 'animate-pulse' : ''}`}>
          <MapIcon size={26} />
        </span>
      )}
      <span className="absolute bottom-2 right-2 z-[500] rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-semibold text-pine-deep shadow-sm">
        Lihat peta
      </span>
    </button>
  )
}

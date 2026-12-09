import { useEffect, useImperativeHandle, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { facilityIcon } from '../mountain/detail/facilityMeta'
import { createCachedTileLayer } from '../../utils/cachedTileLayer'
import { MAP_MIN_ZOOM, MAP_VIEW_MAX_ZOOM, TILE_ATTRIBUTION, TILE_NATIVE_MAX_ZOOM, TILE_URL } from '../../utils/offlineMaps'
import { facilityLabel } from '../../utils/mountainDetail'

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// ruang yang tertutup tampilan di atas peta: bar atas, tombol di kanan, dan kartu di bawah
const fitOptions = (preview) =>
  preview ? { padding: [18, 18] } : { paddingTopLeft: [24, 90], paddingBottomRight: [70, 200] }

// Mode "Arah jalan": peta diputar searah jalan lalu dimiringkan seperti navigasi mobil.
// Leaflet tidak punya kemiringan, jadi elemen peta dibuat jauh lebih besar dari layar lalu diputar dan
// dimiringkan dengan CSS 3D. Posisi pendaki selalu di tengah elemen = sedikit di bawah tengah layar.
const TILT_DEG = 50
const HEADING_SCALE = 2.4

const userIconHtml = '<div class="sg-me"><span class="sg-me-pulse"></span><span class="sg-me-arrow"></span></div>'

function facilityMarkup(type) {
  const Icon = facilityIcon[type]
  const warn = type === 'blankspot' || type === 'danger'
  return `<span class="sg-fac${warn ? ' warn' : ''}">${renderToStaticMarkup(<Icon size={11} />)}</span>`
}

function checkpointIcon(c) {
  const icons = (c.facilities ?? []).map(facilityMarkup).join('')
  return L.divIcon({
    className: 'sg-marker',
    iconSize: [0, 0],
    html: `<div class="sg-pin ${c.type}"></div><div class="sg-label">${escapeHtml(c.name)}${icons}</div>`,
  })
}

function popupHtml(c) {
  const facilities = (c.facilities ?? []).map((f) => facilityLabel[f]).join(', ')
  const lines = [
    `<b>${escapeHtml(c.name)}</b>`,
    c.distance ? `${escapeHtml(c.distance)} dari basecamp · ${escapeHtml(c.duration ?? '')}` : null,
    facilities ? escapeHtml(facilities) : null,
    c.dangerNote ? `Waspada: ${escapeHtml(c.dangerNote)}` : null,
  ]
  return lines.filter(Boolean).join('<br>')
}

// Peta Leaflet: lapisan tile (cache dulu), garis jalur, titik pos, jejak yang sudah dilalui, dan posisi pengguna.
// Dikendalikan lewat ref: fitRoute(), flyToUser(), focusPoint(lat, lng). flyToUser mengembalikan false bila belum ada posisi.
// - follow: peta ikut bergeser mengikuti posisi; menggeser peta dengan jari mematikannya (onFollowChange(false))
// - view: 'top' (utara di atas) atau 'heading' (searah jalan dan miring; geser dengan jari dimatikan)
// - heading: arah jalan dalam derajat dari utara (panah di titik posisi); null = belum diketahui
// - nativeMaxZoom: zoom tile tertinggi yang tersedia (saat offline = zoom peta yang diunduh), di atasnya tile diperbesar
// - preview: peta kecil tanpa interaksi untuk kartu di halaman gunung
export default function LeafletMap({
  routeMap,
  user,
  heading = null,
  track,
  follow = false,
  onFollowChange,
  view = 'top',
  nativeMaxZoom = TILE_NATIVE_MAX_ZOOM,
  preview = false,
  className = '',
  ref,
}) {
  const outerRef = useRef(null)
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const tileLayerRef = useRef(null)
  const routeLayerRef = useRef(null)
  const userLayerRef = useRef(null)
  const trackLayerRef = useRef(null)
  const followChangeRef = useRef(onFollowChange)
  useEffect(() => {
    followChangeRef.current = onFollowChange
  })
  const tilted = view === 'heading'

  useImperativeHandle(ref, () => ({
    fitRoute() {
      const map = mapRef.current
      if (map) map.fitBounds(L.latLngBounds(routeMap.path), fitOptions(preview))
    },
    flyToUser() {
      const layer = userLayerRef.current
      if (!mapRef.current || !layer) return false
      mapRef.current.flyTo(layer.marker.getLatLng(), Math.max(mapRef.current.getZoom(), 16))
      return true
    },
    focusPoint(lat, lng) {
      mapRef.current?.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 16))
    },
  }))

  // peta dibuat sekali
  useEffect(() => {
    const map = L.map(containerRef.current, {
      zoomControl: false,
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_VIEW_MAX_ZOOM,
      zoomSnap: preview ? 0.25 : 0.5,
      ...(preview
        ? { dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, attributionControl: false }
        : {}),
    })
    map.attributionControl?.setPrefix(false)
    if (!preview) {
      L.control.zoom({ position: 'bottomright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(map)
      // geser dengan jari = pengguna ingin melihat tempat lain, jadi berhenti mengikuti posisi
      map.on('dragstart', () => followChangeRef.current?.(false))
    }

    mapRef.current = map
    routeLayerRef.current = L.layerGroup().addTo(map)

    return () => {
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      routeLayerRef.current = null
      userLayerRef.current = null
      trackLayerRef.current = null
    }
    // dibuat sekali; preview tidak berubah selama komponen hidup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // lapisan tile; dibuat ulang bila batas zoom aslinya berubah (online ↔ offline)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    tileLayerRef.current?.remove()
    tileLayerRef.current = createCachedTileLayer(TILE_URL, {
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_VIEW_MAX_ZOOM,
      maxNativeZoom: nativeMaxZoom,
      attribution: TILE_ATTRIBUTION,
      // tile di sekitar layar ikut dimuat supaya tepi peta yang dimiringkan tidak kosong
      keepBuffer: tilted ? 4 : 2,
    }).addTo(map)
    tileLayerRef.current.bringToBack()
  }, [nativeMaxZoom, tilted])

  // garis jalur dan titik-titiknya digambar ulang saat data jalur berganti
  useEffect(() => {
    const map = mapRef.current
    const group = routeLayerRef.current
    if (!map || !group) return
    group.clearLayers()

    // garis putih tipis di bawah garis jalur supaya tetap terbaca di atas peta yang ramai
    L.polyline(routeMap.path, { color: '#fff', weight: 8, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }).addTo(group)
    L.polyline(routeMap.path, { color: '#1F3A2E', weight: 4, opacity: 0.9, dashArray: '2 8', lineCap: 'round', lineJoin: 'round' }).addTo(group)

    routeMap.checkpoints.forEach((c) => {
      const marker = L.marker([c.lat, c.lng], { icon: checkpointIcon(c), title: c.name, keyboard: false, interactive: !preview })
      if (!preview) marker.bindPopup(popupHtml(c))
      marker.addTo(group)
    })

    map.fitBounds(L.latLngBounds(routeMap.path), fitOptions(preview))
  }, [routeMap, preview])

  // jejak yang sudah dilalui pada pendakian ini (garis biru utuh). Dibuat setelah peta punya tampilan
  // (efek jalur di atas memanggil fitBounds); garis kosong yang ditambahkan lebih awal membuat Leaflet error.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const points = track ?? []
    if (!trackLayerRef.current) {
      if (points.length < 2) return
      trackLayerRef.current = L.polyline(points, {
        color: '#2E6FE0',
        weight: 5,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(map)
      return
    }
    trackLayerRef.current.setLatLngs(points)
  }, [track])

  // titik posisi pengguna: lingkaran akurasi, denyut, dan panah arah jalan
  const lat = user?.lat
  const lng = user?.lng
  const accuracy = user?.accuracy
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const layer = userLayerRef.current

    if (lat === undefined) {
      layer?.group.remove()
      userLayerRef.current = null
      return
    }
    if (layer) {
      layer.marker.setLatLng([lat, lng])
      layer.circle.setLatLng([lat, lng])
      layer.circle.setRadius(accuracy ?? 0)
    } else {
      const group = L.layerGroup().addTo(map)
      const circle = L.circle([lat, lng], {
        radius: accuracy ?? 0,
        color: '#2E6FE0',
        weight: 1,
        fillColor: '#2E6FE0',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(group)
      const marker = L.marker([lat, lng], {
        icon: L.divIcon({ className: 'sg-marker', iconSize: [0, 0], html: userIconHtml }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1000,
      }).addTo(group)
      userLayerRef.current = { group, circle, marker }
    }
    if (follow || tilted) {
      if (layer) map.panTo([lat, lng], { animate: true, duration: 0.6 })
      else map.setView([lat, lng], Math.max(map.getZoom(), 16))
    }
  }, [lat, lng, accuracy, follow, tilted])

  // mode miring: ukuran elemen berubah, jadi Leaflet diberi tahu lalu dipusatkan ke posisi
  useEffect(() => {
    const map = mapRef.current
    if (!map || preview) return
    map.invalidateSize({ pan: false })
    if (tilted) {
      map.dragging.disable()
      map.options.scrollWheelZoom = 'center'
      map.options.touchZoom = 'center'
      const layer = userLayerRef.current
      if (layer) map.setView(layer.marker.getLatLng(), Math.max(map.getZoom(), 17), { animate: false })
    } else {
      map.dragging.enable()
      map.options.scrollWheelZoom = true
      map.options.touchZoom = true
    }
  }, [tilted, preview])

  const bearing = heading ?? 0
  return (
    <div
      ref={outerRef}
      className={`isolate overflow-hidden ${tilted ? 'sg-tilted' : ''} ${className}`}
      style={{
        '--sg-bearing': `${bearing}deg`,
        '--sg-arrow': heading == null ? 0 : 1,
        perspective: tilted ? '1100px' : undefined,
        perspectiveOrigin: '50% 58%',
      }}
    >
      <div
        ref={containerRef}
        // className tetap (tidak berganti) karena Leaflet menambahkan class-nya sendiri ke elemen ini;
        // bila className diubah React, class Leaflet hilang dan tile tidak tampil
        className="sg-map absolute inset-0 bg-[#E8EDE5]"
        style={
          tilted
            ? {
                inset: 'auto',
                width: `${HEADING_SCALE * 100}vmax`,
                height: `${HEADING_SCALE * 100}vmax`,
                left: '50%',
                top: '58%',
                transform: `translate(-50%, -50%) rotateX(${TILT_DEG}deg) rotateZ(${-bearing}deg)`,
              }
            : undefined
        }
        aria-label={preview ? `Pratinjau peta jalur ${routeMap.route}` : 'Peta jalur pendakian'}
        role={preview ? 'img' : undefined}
      />
      {/* kontrol Leaflet ikut miring, jadi disembunyikan; atribusi peta tetap wajib tampil */}
      {tilted && (
        <span className="pointer-events-none absolute bottom-1 right-2 text-[10px] text-ink/70">© OpenStreetMap</span>
      )}
    </div>
  )
}

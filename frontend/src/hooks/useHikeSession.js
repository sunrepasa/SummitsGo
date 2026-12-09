import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { createTripDraft } from '../api/logbook'
import { dateToIso } from '../utils/date'
import { addTrackPoint, newHike, readDraftQueue, readHike, subscribeHike, writeDraftQueue, writeHike } from '../utils/hike'

const tripOf = (hike) => ({
  mountainId: hike.mountainId,
  route: hike.route,
  startDate: dateToIso(new Date(hike.startedAt)),
  endDate: dateToIso(new Date(hike.summitAt)),
})

// Sesi pendakian di halaman peta: Mulai, jejak GPS, deteksi puncak, dan Selesai.
// - hike: pendakian aktif di jalur ini (null bila belum mulai)
// - otherHike: pendakian aktif di jalur lain (halaman menawarkan untuk membukanya)
// Saat posisi sampai di puncak, draf logbook dikirim otomatis (bila login) supaya pendakian tetap tercatat
// walau pendaki lupa menekan Selesai. Gagal karena offline → dicoba lagi saat online.
export function useHikeSession({ routeMap, mapId, position, nav, online, isLoggedIn, onSummit }) {
  const stored = useSyncExternalStore(subscribeHike, readHike)
  const hike = stored?.mapId === mapId ? stored : null
  const otherHike = stored && stored.mapId !== mapId ? stored : null

  const save = writeHike
  const update = useCallback((fn) => {
    const current = readHike()
    const next = fn(current)
    if (next !== current) writeHike(next)
  }, [])

  const start = useCallback(
    ({ turnaroundAt } = {}) => save(newHike(routeMap, { mapId, turnaroundAt })),
    [routeMap, mapId, save],
  )

  const setStartedAt = useCallback(
    (startedAt) => update((h) => (h && h.mapId === mapId ? { ...h, startedAt } : h)),
    [mapId, update],
  )

  const setTurnaround = useCallback(
    (turnaroundAt) => update((h) => (h && h.mapId === mapId ? { ...h, turnaroundAt } : h)),
    [mapId, update],
  )

  // mengakhiri sesi; mengembalikan ringkasannya untuk dialog Selesai
  const finish = useCallback(() => {
    const current = readHike()
    save(null)
    if (!current) return null
    // draf yang belum sempat terkirim diantre, supaya tidak hilang bersama sesi
    if (current.draft?.status === 'pending') writeDraftQueue([...readDraftQueue(), tripOf(current)])
    return { ...current, finishedAt: Date.now() }
  }, [save])

  const discardOther = useCallback(() => save(null), [save])

  // catat jejak dan tandai puncak
  const lat = position?.lat
  const lng = position?.lng
  const timestamp = position?.timestamp
  const reachedSummit = Boolean(hike && nav?.atSummit && !nav.isOffRoute)
  useEffect(() => {
    if (lat === undefined) return
    // dibaca langsung (sinkron) supaya keputusan "baru sampai puncak" tidak bergantung pada urutan render
    const current = readHike()
    if (!current || current.mapId !== mapId) return
    let next = addTrackPoint(current, position)
    const summitNow = reachedSummit && !next.summitAt
    if (summitNow) {
      next = { ...next, summitAt: timestamp ?? Date.now(), draft: isLoggedIn ? { status: 'pending', id: null } : null }
    }
    if (next !== current) save(next)
    if (summitNow) onSummit?.()
    // position dibaca lewat lat/lng/timestamp
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, timestamp, reachedSummit, mapId])

  // kirim draf logbook yang tertunda
  const pending = hike?.draft?.status === 'pending' && isLoggedIn && online
  useEffect(() => {
    if (!pending || !hike) return
    let cancelled = false
    createTripDraft(tripOf(hike))
      .then((res) => {
        if (cancelled) return
        update((h) => (h && h.mapId === mapId ? { ...h, draft: { status: res.status, id: res.id } } : h))
      })
      .catch(() => {
        // tetap 'pending'; dicoba lagi saat koneksi berubah atau halaman dibuka lagi
      })
    return () => {
      cancelled = true
    }
    // hike dibaca saat pending berubah menjadi true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, mapId])

  // antrean draf dari pendakian yang selesai tanpa sinyal
  useEffect(() => {
    if (!online || !isLoggedIn) return
    const queue = readDraftQueue()
    if (!queue.length) return
    Promise.allSettled(queue.map((trip) => createTripDraft(trip))).then((results) => {
      writeDraftQueue(queue.filter((_, i) => results[i].status === 'rejected' && !results[i].reason?.status))
    })
  }, [online, isLoggedIn])

  return { hike, otherHike, start, finish, setStartedAt, setTurnaround, discardOther }
}

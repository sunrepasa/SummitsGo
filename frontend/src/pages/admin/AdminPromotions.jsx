import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CircleAlert, Eye, EyeOff, GripVertical, Megaphone, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import ActionMenu from '../../components/admin/ActionMenu'
import StateCard, { RetryButton } from '../../components/admin/StateCard'
import PromotionCard from '../../components/admin/promotions/PromotionCard'
import PromotionEditor from '../../components/admin/promotions/PromotionEditor'
import { MAX_ACTIVE, slideName } from '../../components/admin/promotions/promoFormat'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { deletePromotion, getAdminMountainOptions, getAdminPromotions, reorderPromotions, setPromotionPublished } from '../../api/admin'
import { dayLabel } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'

const BASE = '/admin/promotions'
const usesSlot = (s) => s.published && s.status !== 'ended'

// Promosi Beranda: slide carousel beranda. Rute /admin/promotions/* — sisa path "new" atau id slide membuka editor
// (mobile: halaman sendiri, desktop: panel kanan). Urutan daftar = urutan tayang, diubah dengan menyeret pegangan.
export default function AdminPromotions() {
  const toast = useToast()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const selected = useParams()['*'] || null
  const { data, error, loading, reload } = useAsync(getAdminPromotions, [])
  const mountains = useAsync(getAdminMountainOptions, [])
  // salinan lokal supaya hasil simpan/tayang/urutan/hapus langsung terlihat
  const [local, setLocal] = useState(null)
  const items = local ?? data?.items ?? []
  const ready = Boolean(local || data)
  const dirtyRef = useRef(false)
  const [leaveTo, setLeaveTo] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const cardRefs = useRef(new Map())
  // seretan aktif: { id, from, to, dy, tops, heights, gap, y0 }. Ref dipakai penangan pointer (event bisa datang
  // lebih cepat dari render ulang), state dipakai untuk menggambar posisi kartu.
  const dragRef = useRef(null)
  const [drag, setDragState] = useState(null)
  const setDrag = (d) => {
    dragRef.current = d
    setDragState(d)
  }

  const isNew = selected === 'new'
  const current = selected && !isNew ? items.find((s) => s.id === selected) : null
  const editorOpen = Boolean(selected)
  const live = items.filter((s) => s.status === 'live').length
  const active = items.filter(usesSlot).length

  const go = (path) => {
    if (dirtyRef.current) setLeaveTo(path)
    else navigate(path)
  }

  const upsert = (saved) =>
    setLocal(items.some((s) => s.id === saved.id) ? items.map((s) => (s.id === saved.id ? saved : s)) : [...items, saved])

  const onSaved = (saved, created) => {
    upsert(saved)
    if (desktop) navigate(`${BASE}/${saved.id}`, { replace: created })
    else navigate(BASE)
  }

  const togglePublish = async (s, published) => {
    try {
      const updated = await setPromotionPublished(s.id, published)
      upsert(updated)
      toast.success(
        !published
          ? 'Slide dijadikan draf'
          : updated.status === 'scheduled'
            ? `Slide terjadwal mulai ${dayLabel(updated.startAt)}`
            : updated.status === 'ended'
              ? 'Ditayangkan, tapi tanggal selesainya sudah lewat'
              : 'Slide tayang di beranda',
      )
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengubah status slide'))
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await deletePromotion(removing.id)
      setLocal(items.filter((s) => s.id !== removing.id))
      toast.success('Slide dihapus')
      if (selected === removing.id) {
        dirtyRef.current = false
        navigate(BASE, { replace: true })
      }
      setRemoving(null)
    } catch (err) {
      toast.error(errorText(err, 'Gagal menghapus slide'))
    } finally {
      setBusy(false)
    }
  }

  // ---- ubah urutan ----
  const move = async (from, to) => {
    if (to < 0 || to >= items.length || from === to) return
    const before = items
    const next = [...items]
    const [slide] = next.splice(from, 1)
    next.splice(to, 0, slide)
    setLocal(next)
    try {
      const res = await reorderPromotions(next.map((s) => s.id))
      setLocal(res.items)
      toast.success(`Urutan diubah: slide ini sekarang ke-${to + 1}`)
    } catch (err) {
      setLocal(before)
      toast.error(errorText(err, 'Gagal mengubah urutan'))
    }
  }

  const gripFor = (s, i) => ({
    onKeyDown: (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault()
      move(i, e.key === 'ArrowUp' ? i - 1 : i + 1)
    },
    onPointerDown: (e) => {
      if (e.button > 0 || items.length < 2) return
      e.preventDefault()
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      const rects = items.map((x) => cardRefs.current.get(x.id).getBoundingClientRect())
      setDrag({
        id: s.id,
        from: i,
        to: i,
        dy: 0,
        y0: e.clientY,
        tops: rects.map((r) => r.top),
        heights: rects.map((r) => r.height),
        gap: rects.length > 1 ? rects[1].top - rects[0].bottom : 12,
      })
    },
    onPointerMove: (e) => {
      const d = dragRef.current
      if (!d || d.id !== s.id) return
      const dy = e.clientY - d.y0
      const mid = d.tops[d.from] + d.heights[d.from] / 2 + dy
      const to = d.tops.filter((top, j) => j !== d.from && top + d.heights[j] / 2 < mid).length
      setDrag({ ...d, dy, to })
    },
    onPointerUp: () => {
      const d = dragRef.current
      if (!d || d.id !== s.id) return
      setDrag(null)
      move(d.from, d.to)
    },
    onPointerCancel: () => setDrag(null),
  })

  // geser kartu lain untuk memberi tempat kartu yang sedang diseret
  const shiftOf = (j) => {
    if (!drag) return undefined
    if (j === drag.from) return { transform: `translateY(${drag.dy}px) scale(1.02)` }
    const step = drag.heights[drag.from] + drag.gap
    if (drag.from < drag.to && j > drag.from && j <= drag.to) return { transform: `translateY(${-step}px)` }
    if (drag.from > drag.to && j >= drag.to && j < drag.from) return { transform: `translateY(${step}px)` }
    return undefined
  }

  const menuFor = (s) => {
    const full = !usesSlot(s) && active >= MAX_ACTIVE
    return (
      <ActionMenu
        vertical
        label="Aksi slide"
        items={[
          { icon: Pencil, label: 'Ubah', onClick: () => go(`${BASE}/${s.id}`) },
          s.published
            ? { icon: EyeOff, label: 'Jadikan draf', sub: 'Berhenti tayang tanpa dihapus', onClick: () => togglePublish(s, false) }
            : {
                icon: Eye,
                label: 'Tayangkan',
                sub: full ? `Slot penuh (${MAX_ACTIVE} slide). Jadikan draf slide lain dulu.` : 'Muncul di beranda sesuai jadwalnya',
                disabled: full,
                onClick: () => togglePublish(s, true),
              },
          { icon: Trash2, label: 'Hapus', tone: 'warn', onClick: () => setRemoving(s) },
        ]}
      />
    )
  }

  const editor = (variant) =>
    isNew || current ? (
      <PromotionEditor
        key={selected}
        slide={isNew ? null : current}
        slides={items}
        mountains={mountains.data}
        variant={variant}
        dirtyRef={dirtyRef}
        onSaved={onSaved}
        onClose={() => go(BASE)}
      />
    ) : loading ? (
      <div className="h-[320px] animate-pulse rounded-2xl border border-line bg-paper" />
    ) : (
      <StateCard icon={CircleAlert} warn title="Slide tidak ditemukan">
        Slide ini mungkin sudah dihapus.
      </StateCard>
    )

  const dialogs = (
    <>
      {leaveTo && (
        <ConfirmDialog
          icon={CircleAlert}
          danger
          title="Buang perubahan?"
          confirmLabel="Buang"
          cancelLabel="Lanjut mengubah"
          onCancel={() => setLeaveTo(null)}
          onConfirm={() => {
            dirtyRef.current = false
            navigate(leaveTo)
            setLeaveTo(null)
          }}
        >
          Perubahan pada slide ini belum disimpan dan akan hilang.
        </ConfirmDialog>
      )}
      {removing && (
        <ConfirmDialog
          icon={Trash2}
          danger
          title="Hapus slide ini?"
          confirmLabel="Hapus"
          busyLabel="Menghapus..."
          busy={busy}
          onCancel={() => setRemoving(null)}
          onConfirm={remove}
        >
          Slide <b>{slideName(removing)}</b> dihapus permanen beserta gambarnya. Kalau hanya ingin berhenti tayang, pilih <b>Jadikan draf</b>.
        </ConfirmDialog>
      )}
    </>
  )

  if (editorOpen && !desktop) {
    return (
      <>
        {editor('page')}
        {dialogs}
      </>
    )
  }

  const list = (
    <div className="flex flex-col gap-3 px-5 pb-6 lg:px-0">
      {loading && !ready && [1, 2].map((i) => <div key={i} className="h-[250px] animate-pulse rounded-2xl border border-line bg-paper" />)}
      {error && !ready && (
        <StateCard icon={CircleAlert} warn title="Gagal memuat slide" action={<RetryButton onClick={reload} />}>
          Periksa koneksi internet, lalu coba lagi.
        </StateCard>
      )}
      {ready && !items.length && (
        <StateCard
          icon={Megaphone}
          title="Belum ada slide beranda"
          action={
            <button
              type="button"
              onClick={() => go(`${BASE}/new`)}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-[9px] text-[12.5px] font-semibold text-white"
            >
              <Plus size={15} />
              Tambah Slide
            </button>
          }
        >
          Banner di bagian atas beranda tidak tampil sampai ada slide yang ditayangkan.
        </StateCard>
      )}
      {items.length > 1 && (
        <p className="flex items-center gap-1.5 text-[11.5px] text-mute">
          <GripVertical size={14} />
          Tahan pegangan lalu seret untuk mengubah urutan tayang.
        </p>
      )}
      {items.map((s, i) => (
        <PromotionCard
          key={s.id}
          slide={s}
          index={i}
          mountains={mountains.data ?? []}
          active={selected === s.id}
          dragging={drag?.id === s.id}
          style={shiftOf(i)}
          cardRef={(el) => (el ? cardRefs.current.set(s.id, el) : cardRefs.current.delete(s.id))}
          onOpen={() => !drag && go(`${BASE}/${s.id}`)}
          grip={gripFor(s, i)}
          menu={menuFor(s)}
        />
      ))}
    </div>
  )

  return (
    <>
      <AdminTopBar title="Promosi Beranda" back="/admin/account" />
      <div className="mx-auto max-w-[1400px]">
        <div className="flex items-end justify-between gap-3 px-5 pb-3 pt-[18px] lg:px-8 lg:pb-4 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:text-2xl">
              <span className="lg:hidden">Slide Beranda</span>
              <span className="hidden lg:inline">Promosi Beranda</span>
            </h1>
            <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">
              {!ready ? (
                'Memuat...'
              ) : !items.length ? (
                'Belum ada slide.'
              ) : (
                <>
                  <b className="text-ink">{live}</b> tayang hari ini · {active} dari maks. {MAX_ACTIVE} slot terpakai
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => go(`${BASE}/new`)}
            className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <Plus size={16} />
            <span className="lg:hidden">Tambah</span>
            <span className="hidden lg:inline">Tambah Slide</span>
          </button>
        </div>
        {ready && !live && (
          <p className="mx-5 mb-3 flex items-start gap-2 rounded-[14px] border border-[#EEDB9F] bg-amberbg px-3.5 py-3 text-[12px] leading-normal text-amber lg:mx-8">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" />
            <span>
              <b>Carousel tidak tampil di beranda.</b> Belum ada slide yang sedang tayang hari ini.
            </span>
          </p>
        )}
        <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8">
          <div>{list}</div>
          <div className="hidden pb-8 lg:block">
            {editorOpen ? (
              editor('panel')
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#C9D3C4] px-8 py-16 text-center">
                <span className="mb-1 flex size-[52px] items-center justify-center rounded-full bg-[#E7F0E1] text-pine">
                  <Megaphone size={24} />
                </span>
                <b className="font-heading text-[15px]">Pilih slide untuk diubah</b>
                <span className="text-[12.5px] leading-normal text-mute">
                  Klik salah satu slide di kiri, atau tambah slide baru.
                  <br />
                  Urutan di kiri = urutan tayang di beranda.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      {dialogs}
    </>
  )
}

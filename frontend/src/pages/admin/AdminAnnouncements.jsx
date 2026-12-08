import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Ban, CircleAlert, Eye, Info, Megaphone, Send } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import ActionMenu from '../../components/admin/ActionMenu'
import LoadMore from '../../components/admin/LoadMore'
import StateCard, { RetryButton } from '../../components/admin/StateCard'
import AnnouncementDetail from '../../components/admin/announcements/AnnouncementDetail'
import AnnouncementForm from '../../components/admin/announcements/AnnouncementForm'
import ReadBar from '../../components/admin/announcements/ReadBar'
import { dayHeading, wibDay, wibTime } from '../../components/admin/announcements/announcementFormat'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { useNow } from '../../hooks/useNow'
import { getAdminMountainOptions, getAnnouncements } from '../../api/admin'
import { formatNumber } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'

const BASE = '/admin/announcements'
const LIMIT = 20

function AnnouncementCard({ item, active, onOpen, menu }) {
  const withdrawn = item.status === 'withdrawn'
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className={`flex cursor-pointer gap-3 rounded-2xl border bg-paper p-3.5 text-left ${active ? 'border-pine ring-1 ring-pine' : 'border-line'}`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${withdrawn ? 'bg-stone text-mute' : 'bg-[#E7F0E1] text-pine'}`}>
        {withdrawn ? <Ban size={18} /> : <Megaphone size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`line-clamp-3 break-words text-[13px] leading-normal ${withdrawn ? 'text-mute line-through decoration-1' : ''}`}>{item.message}</p>
        {item.mountain && (
          <span className="mt-1 inline-block rounded-full border border-line bg-stone px-2 py-0.5 text-[10.5px] font-medium text-[#4A5850]">
            {item.mountain.name}
          </span>
        )}
        {withdrawn ? (
          <p className="mt-1.5 text-[11.5px] text-mute">
            Dikirim {wibTime(item.sentAt)} ke {formatNumber(item.total)} pengguna · ditarik {wibTime(item.withdrawnAt)}
          </p>
        ) : (
          <div className="mt-2">
            <ReadBar read={item.read} total={item.total} />
            <div className="mt-1 flex justify-between text-[11.5px] text-mute">
              <span>
                Dibaca {formatNumber(item.read)} dari {formatNumber(item.total)}
              </span>
              <span>{wibTime(item.sentAt)}</span>
            </div>
          </div>
        )}
      </div>
      {menu}
    </div>
  )
}

// Pengumuman ke lonceng notifikasi. Rute /admin/announcements/* — sisa path "new" membuka formulir,
// id membuka detail (mobile: halaman sendiri, desktop: panel kanan).
export default function AdminAnnouncements() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const desktop = useIsDesktop()
  const now = useNow(60_000)
  const selected = useParams()['*'] || null
  const isNew = selected === 'new'
  const mountains = useAsync(getAdminMountainOptions, [])

  const [result, setResult] = useState({ key: null, items: [], total: 0, page: 1, error: false })
  const [reloadKey, setReloadKey] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const status = result.key !== reloadKey ? 'loading' : result.error ? 'error' : 'ready'
  const dirtyRef = useRef(false)
  const [leaveTo, setLeaveTo] = useState(null)

  useEffect(() => {
    let cancelled = false
    getAnnouncements({ page: 1, limit: LIMIT })
      .then((d) => !cancelled && setResult({ key: reloadKey, items: d.items, total: d.total, page: 1, error: false }))
      .catch(() => !cancelled && setResult({ key: reloadKey, items: [], total: 0, page: 1, error: true }))
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const d = await getAnnouncements({ page: result.page + 1, limit: LIMIT })
      setResult((r) => ({ ...r, items: [...r.items, ...d.items.filter((x) => !r.items.some((y) => y.id === x.id))], total: d.total, page: r.page + 1 }))
    } catch (err) {
      toast.error(errorText(err, 'Gagal memuat berikutnya'))
    } finally {
      setLoadingMore(false)
    }
  }

  // state.withdraw = langsung buka konfirmasi tarik (dari menu ⋯ di daftar)
  const go = (path, state) => {
    if (dirtyRef.current) setLeaveTo(path)
    else navigate(path, { state })
  }

  const replaceItem = (item) => setResult((r) => ({ ...r, items: r.items.map((x) => (x.id === item.id ? { ...x, ...item } : x)) }))
  const onSent = (item) => {
    setResult((r) => ({ ...r, items: [item, ...r.items], total: r.total + 1 }))
    navigate(desktop ? `${BASE}/${item.id}` : BASE, { replace: true })
  }

  const items = result.items
  const today = wibDay(now)
  // daftar terbaru di atas, jadi pengumuman hari ini pasti ada di halaman pertama
  const todayCount = items.filter((a) => wibDay(a.sentAt) === today).length
  const allLoaded = items.length >= result.total
  const activeCount = items.filter((a) => a.status === 'sent').length

  const groups = []
  for (const a of items) {
    const day = wibDay(a.sentAt)
    const last = groups.at(-1)
    if (last?.day === day) last.items.push(a)
    else groups.push({ day, items: [a] })
  }

  const panel = (variant) =>
    isNew ? (
      <AnnouncementForm
        variant={variant}
        mountains={mountains.data}
        todayCount={todayCount}
        dirtyRef={dirtyRef}
        onSent={onSent}
        onClose={() => go(BASE)}
      />
    ) : (
      <AnnouncementDetail
        key={`${selected}|${location.key}`}
        id={selected}
        askWithdraw={Boolean(location.state?.withdraw)}
        variant={variant}
        mountains={mountains.data ?? []}
        onChanged={replaceItem}
        onClose={() => go(BASE)}
      />
    )

  const leaveDialog = leaveTo && (
    <ConfirmDialog
      icon={CircleAlert}
      danger
      title="Buang pengumuman ini?"
      confirmLabel="Buang"
      cancelLabel="Lanjut menulis"
      onCancel={() => setLeaveTo(null)}
      onConfirm={() => {
        dirtyRef.current = false
        navigate(leaveTo)
        setLeaveTo(null)
      }}
    >
      Pesan yang sedang ditulis belum dikirim dan akan hilang.
    </ConfirmDialog>
  )

  if (selected && !desktop) {
    return (
      <>
        {panel('page')}
        {leaveDialog}
      </>
    )
  }

  const list = (
    <div className="flex flex-col gap-2.5 px-5 pb-6 lg:px-0">
      <p className="flex items-start gap-2 rounded-[14px] border border-line bg-[#EEF1EC] px-3.5 py-3 text-[12px] leading-normal text-[#3A4640]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          Pengumuman masuk ke <b>lonceng notifikasi</b> pengguna dan terkirim seketika. Tidak dikirim lewat email atau push notification.
        </span>
      </p>
      {status === 'loading' && [1, 2, 3].map((i) => <div key={i} className="h-[96px] animate-pulse rounded-2xl border border-line bg-paper" />)}
      {status === 'error' && (
        <StateCard icon={CircleAlert} warn title="Gagal memuat pengumuman" action={<RetryButton onClick={() => setReloadKey((k) => k + 1)} />}>
          Periksa koneksi internet, lalu coba lagi.
        </StateCard>
      )}
      {status === 'ready' && !items.length && (
        <StateCard
          icon={Megaphone}
          title="Belum ada pengumuman"
          action={
            <button type="button" onClick={() => go(`${BASE}/new`)} className="mt-1.5 rounded-full bg-pine px-4 py-[9px] text-[12.5px] font-semibold text-white">
              Kirim Pengumuman
            </button>
          }
        >
          Kirim kabar penting seperti penutupan jalur atau info cuaca ke lonceng notifikasi pengguna.
        </StateCard>
      )}
      {status === 'ready' &&
        groups.map((g) => (
          <div key={g.day} className="stagger flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 pt-1 text-[11.5px] font-semibold text-mute">
              {dayHeading(g.day, now)}
              <span className="h-px flex-1 bg-line" />
            </div>
            {g.items.map((a) => (
              <AnnouncementCard
                key={a.id}
                item={a}
                active={selected === a.id}
                onOpen={() => go(`${BASE}/${a.id}`)}
                menu={
                  <ActionMenu
                    vertical
                    label="Aksi pengumuman"
                    items={[
                      { icon: Eye, label: 'Lihat detail', onClick: () => go(`${BASE}/${a.id}`) },
                      ...(a.status === 'sent' ? [{ icon: Ban, label: 'Tarik pengumuman', tone: 'warn', onClick: () => go(`${BASE}/${a.id}`, { withdraw: true }) }] : []),
                    ]}
                  />
                }
              />
            ))}
          </div>
        ))}
      {status === 'ready' && <LoadMore shown={items.length} total={result.total} step={LIMIT} loading={loadingMore} onMore={loadMore} noun="pengumuman" />}
    </div>
  )

  return (
    <>
      <AdminTopBar title="Pengumuman" back="/admin/account" />
      <div className="mx-auto max-w-[1400px]">
        <div className="flex items-end justify-between gap-3 px-5 pb-3 pt-[18px] lg:px-8 lg:pb-4 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:text-2xl">Riwayat Pengumuman</h1>
            <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">
              {status !== 'ready'
                ? 'Memuat...'
                : `${formatNumber(result.total)} pengumuman${allLoaded ? ` · ${formatNumber(activeCount)} aktif di lonceng pengguna` : ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => go(`${BASE}/new`)}
            className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <Send size={15} />
            Kirim
          </button>
        </div>
        <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8">
          <div>{list}</div>
          <div className="hidden pb-8 lg:block">
            {selected ? (
              panel('panel')
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#C9D3C4] px-8 py-16 text-center">
                <span className="mb-1 flex size-[52px] items-center justify-center rounded-full bg-[#E7F0E1] text-pine">
                  <Megaphone size={24} />
                </span>
                <b className="font-heading text-[15px]">Pilih pengumuman</b>
                <span className="text-[12.5px] leading-normal text-mute">
                  Klik salah satu di kiri untuk melihat berapa yang sudah membaca, atau tekan <b>Kirim</b> untuk menulis pengumuman baru.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      {leaveDialog}
    </>
  )
}

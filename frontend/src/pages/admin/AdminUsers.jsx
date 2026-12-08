import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUpDown, Ban, Check, ChevronLeft, ChevronRight, CircleAlert, Eye, MoreHorizontal, RotateCcw, Search, TriangleAlert, Users } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import StateCard, { ResetButton, RetryButton } from '../../components/admin/StateCard'
import LoadMore from '../../components/admin/LoadMore'
import BottomSheet from '../../components/ui/BottomSheet'
import UserActionSheets from '../../components/admin/users/UserActionSheets'
import { StatusChip, UserAvatar, WarningChip } from '../../components/admin/users/userBits'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { useDismiss } from '../../hooks/useDismiss'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { getAdminUser, getAdminUsers } from '../../api/admin'
import { dayLabel } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'

const LIMIT = 20
const FILTERS = [
  ['all', 'Semua'],
  ['active', 'Aktif'],
  ['warned', 'Ada peringatan'],
  ['disabled', 'Nonaktif'],
]
const SORTS = { new: 'Terbaru bergabung', warnings: 'Peringatan terbanyak', name: 'Nama A–Z' }
const activity = (u) => `${u.logbookCount} logbook · ${u.reviewCount} ulasan`

// menu aksi per baris tabel (desktop)
function RowMenu({ user, onPick }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useDismiss(ref, open, () => setOpen(false))
  const item = 'flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-stone'
  const pick = (a) => {
    setOpen(false)
    onPick(a)
  }
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Aksi untuk @${user.username}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex size-8 items-center justify-center rounded-lg text-mute hover:bg-stone ${open ? 'bg-stone text-ink' : ''}`}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-[210px] origin-top-right animate-pop-in overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-lg">
          <button type="button" className={item} onClick={() => pick('view')}>
            <Eye size={16} className="text-mute" />
            Lihat detail
          </button>
          <hr className="my-1 border-line" />
          {user.status === 'active' ? (
            <>
              <button type="button" className={`${item} text-amber`} onClick={() => pick('warn')}>
                <TriangleAlert size={16} />
                Beri peringatan
              </button>
              <button type="button" className={`${item} text-warn`} onClick={() => pick('disable')}>
                <Ban size={16} />
                Nonaktifkan
              </button>
            </>
          ) : (
            <button type="button" className={item} onClick={() => pick('enable')}>
              <RotateCcw size={16} className="text-mute" />
              Aktifkan kembali
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Pager({ page, total, onPage }) {
  const pages = Math.ceil(total / LIMIT)
  const from = (page - 1) * LIMIT + 1
  const btn = 'flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-line bg-paper px-2.5 text-xs font-semibold disabled:opacity-40'
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-xs text-mute">
      <span>
        Menampilkan {from}–{Math.min(page * LIMIT, total)} dari {total}
      </span>
      {pages > 1 && (
        <div className="flex gap-1">
          <button type="button" className={btn} disabled={page === 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={14} />
            Sebelumnya
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2)
            .map((p, i, arr) => (
              <span key={p} className="flex gap-1">
                {i > 0 && p - arr[i - 1] > 1 && <span className="px-1 leading-8">…</span>}
                <button
                  type="button"
                  className={`${btn} ${p === page ? 'border-pine bg-pine text-white' : 'text-ink'}`}
                  onClick={() => onPage(p)}
                  aria-current={p === page ? 'page' : undefined}
                >
                  {p}
                </button>
              </span>
            ))}
          <button type="button" className={btn} disabled={page === pages} onClick={() => onPage(page + 1)}>
            Berikutnya
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

export default function AdminUsers() {
  const toast = useToast()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const [search, setSearch] = useSearchParams()
  const filter = FILTERS.some(([k]) => k === search.get('filter')) ? search.get('filter') : 'all'
  const sort = SORTS[search.get('sort')] ? search.get('sort') : 'new'
  const page = Math.max(1, Number(search.get('page')) || 1)
  const [q, setQ] = useState(search.get('q') ?? '')
  const query = useDebounce(q.trim(), 350)

  const [result, setResult] = useState({ key: null, items: [], total: 0, error: false })
  const [extra, setExtra] = useState(0) // halaman tambahan yang dimuat lewat "Muat lagi" (mobile)
  const [loadingMore, setLoadingMore] = useState(false)
  const [counts, setCounts] = useState(null) // { all, disabled }
  const [reloadKey, setReloadKey] = useState(0)
  const [sortOpen, setSortOpen] = useState(false)
  const [action, setAction] = useState(null) // { type, user }

  // ubah parameter URL; selain pindah halaman, kembali ke halaman 1
  const setParam = useCallback(
    (key, value) =>
      setSearch(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value && !(key === 'filter' && value === 'all') && !(key === 'sort' && value === 'new') && !(key === 'page' && value === 1)) next.set(key, value)
          else next.delete(key)
          if (key !== 'page') next.delete('page')
          return next
        },
        { replace: true },
      ),
    [setSearch],
  )

  useEffect(() => {
    if (query !== (search.get('q') ?? '')) setParam('q', query)
  }, [query, search, setParam])

  // di mobile daftar selalu mulai dari halaman 1 lalu ditambah lewat "Muat lagi"
  const basePage = desktop ? page : 1
  const key = `${filter}|${sort}|${search.get('q') ?? ''}|${basePage}|${reloadKey}`
  const status = result.key !== key ? 'loading' : result.error ? 'error' : 'ready'

  useEffect(() => {
    let cancelled = false
    getAdminUsers({ q: search.get('q') || undefined, filter, sort, page: basePage, limit: LIMIT })
      .then((d) => !cancelled && (setResult({ key, items: d.items, total: d.total, error: false }), setExtra(0)))
      .catch(() => !cancelled && setResult({ key, items: [], total: 0, error: true }))
    return () => {
      cancelled = true
    }
  }, [key, filter, sort, search, basePage])

  useEffect(() => {
    Promise.all([getAdminUsers({ limit: 1 }), getAdminUsers({ filter: 'disabled', limit: 1 })])
      .then(([a, d]) => setCounts({ all: a.total, disabled: d.total }))
      .catch(() => setCounts(null))
  }, [reloadKey])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const d = await getAdminUsers({ q: search.get('q') || undefined, filter, sort, page: extra + 2, limit: LIMIT })
      setResult((r) => (r.key !== key ? r : { ...r, items: [...r.items, ...d.items.filter((x) => !r.items.some((y) => y.id === x.id))], total: d.total }))
      setExtra((n) => n + 1)
    } catch (err) {
      toast.error(errorText(err, 'Gagal memuat pengguna berikutnya'))
    } finally {
      setLoadingMore(false)
    }
  }

  const open = (u) => navigate(`/admin/users/${u.id}`, { state: { back: `/admin/users${window.location.search}` } })

  const pickAction = async (u, type) => {
    if (type === 'view') return open(u)
    try {
      setAction({ type, user: await getAdminUser(u.id) })
    } catch (err) {
      toast.error(errorText(err, 'Gagal membuka data pengguna'))
    }
  }

  const reset = () => {
    setQ('')
    setSearch({}, { replace: true })
  }
  const filtered = Boolean(search.get('q') || filter !== 'all')
  const chip = (on) =>
    `whitespace-nowrap rounded-full border px-[13px] py-[7px] text-xs font-semibold ${on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'}`

  const sortHead = (k, label) => (
    <button type="button" onClick={() => setParam('sort', k)} className={`inline-flex items-center gap-1 uppercase ${sort === k ? 'text-pine-deep' : 'hover:text-pine-deep'}`}>
      {label}
      {sort === k && <ArrowDown size={12} />}
    </button>
  )

  const states =
    status === 'error' ? (
      <StateCard icon={CircleAlert} warn title="Gagal memuat pengguna" action={<RetryButton onClick={() => setReloadKey((k) => k + 1)} />}>
        Periksa koneksi internet, lalu coba lagi.
      </StateCard>
    ) : status === 'ready' && !result.items.length ? (
      filtered ? (
        <StateCard icon={Search} title="Tidak ada pengguna yang cocok" action={<ResetButton onClick={reset} />}>
          Coba kata kunci atau filter lain.
        </StateCard>
      ) : (
        <StateCard icon={Users} title="Belum ada pengguna">
          Pengguna yang mendaftar di SummitsGo akan muncul di sini.
        </StateCard>
      )
    ) : null

  return (
    <>
      <AdminTopBar title="Kelola User" back="/admin/account" />
      <div className="mx-auto max-w-[1240px]">
        <div className="px-5 pb-3 pt-[18px] lg:px-8 lg:pb-2 lg:pt-[30px]">
          <h1 className="font-heading text-xl font-bold lg:text-2xl">
            <span className="lg:hidden">Pengguna Terdaftar</span>
            <span className="hidden lg:inline">Kelola User</span>
          </h1>
          {counts && (
            <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">
              <b className="font-semibold text-ink">{counts.all}</b> pengguna terdaftar · {counts.disabled} nonaktif
              <span className="hidden lg:inline">. Akun admin tidak ditampilkan.</span>
            </p>
          )}
        </div>

        <div className="lg:flex lg:items-center lg:gap-3.5 lg:px-8 lg:pt-3">
          <label className="mx-5 mb-2.5 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 text-mute lg:m-0 lg:w-[320px]">
            <Search size={17} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama, username, atau email"
              aria-label="Cari pengguna"
              className="min-w-0 flex-1 bg-transparent py-[11px] text-[13px] text-ink outline-none"
            />
          </label>
          <div className="flex gap-1.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:p-0">
            {FILTERS.map(([k, label]) => (
              <button key={k} type="button" className={chip(filter === k)} onClick={() => setParam('filter', k)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-1 text-[11.5px] text-mute lg:px-8 lg:pb-3 lg:pt-3">
          <span>{status === 'ready' && result.items.length > 0 ? `${result.total} pengguna` : ''}</span>
          <button type="button" onClick={() => setSortOpen(true)} className="flex items-center gap-1 font-semibold text-leaf-deep lg:hidden">
            <ArrowUpDown size={13} />
            {SORTS[sort]}
          </button>
          <span className="hidden lg:inline">Urut: {SORTS[sort]}</span>
        </div>

        {/* mobile: kartu */}
        <div className="stagger flex flex-col gap-2.5 px-5 pb-6 lg:hidden">
          {status === 'loading' &&
            [1, 2, 3, 4].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-2xl border border-line bg-paper" />)}
          {states}
          {status === 'ready' &&
            result.items.map((u) => {
              const off = u.status === 'disabled'
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => open(u)}
                  className={`flex items-start gap-3 rounded-2xl border border-line p-3 text-left ${off ? 'bg-[#F8F9F6]' : 'bg-paper'}`}
                >
                  <UserAvatar name={u.name} dim={off} />
                  <div className="min-w-0 flex-1">
                    <b className={`block truncate text-[13.5px] font-semibold ${off ? 'opacity-55' : ''}`}>{u.name}</b>
                    <span className="block text-[11.5px] font-medium text-leaf-deep">@{u.username}</span>
                    <span className="block truncate text-[11.5px] text-mute">{u.email}</span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusChip status={u.status} />
                      <WarningChip count={u.warningCount} />
                      <small className="text-[11px] text-mute">{activity(u)}</small>
                    </div>
                    <small className="mt-1 block text-[11px] text-mute">Bergabung {dayLabel(u.createdAt)}</small>
                  </div>
                  <ChevronRight size={18} className="mt-2.5 shrink-0 text-mute" />
                </button>
              )
            })}
          {status === 'ready' && (
            <LoadMore shown={result.items.length} total={result.total} step={LIMIT} loading={loadingMore} onMore={loadMore} noun="pengguna" />
          )}
        </div>

        {/* desktop: tabel */}
        <div className="hidden px-8 pb-8 lg:block">
          {states ? (
            states
          ) : (
            <>
              <div className="overflow-visible rounded-2xl border border-line bg-paper">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F9F5] text-left text-[11px] font-semibold uppercase tracking-[.04em] text-mute">
                      <th className="w-[30%] rounded-tl-2xl xl:w-[25%] border-b border-line px-3.5 py-[11px]">{sortHead('name', 'Pengguna')}</th>
                      <th className="hidden border-b border-line px-3.5 py-[11px] xl:table-cell">Email</th>
                      <th className="border-b border-line px-3.5 py-[11px]">{sortHead('new', 'Bergabung')}</th>
                      <th className="border-b border-line px-3.5 py-[11px]">Aktivitas</th>
                      <th className="border-b border-line px-3.5 py-[11px]">{sortHead('warnings', 'Peringatan')}</th>
                      <th className="border-b border-line px-3.5 py-[11px]">Status</th>
                      <th className="rounded-tr-2xl border-b border-line px-3.5 py-[11px]" />
                    </tr>
                  </thead>
                  <tbody className="stagger">
                    {status === 'loading' &&
                      [1, 2, 3, 4, 5].map((i) => (
                        <tr key={i}>
                          <td colSpan={7} className="border-t border-line px-3.5 py-3">
                            <div className="h-8 animate-pulse rounded bg-line/50" />
                          </td>
                        </tr>
                      ))}
                    {status === 'ready' &&
                      result.items.map((u) => {
                        const off = u.status === 'disabled'
                        return (
                          <tr key={u.id} onClick={() => open(u)} className={`cursor-pointer hover:bg-[#F7F9F5] ${off ? 'bg-[#F8F9F6]' : ''}`}>
                            <td className="border-t border-line px-3.5 py-2.5 first:border-t-0">
                              <div className="flex items-center gap-2.5">
                                <UserAvatar name={u.name} size={34} dim={off} />
                                <div className="min-w-0">
                                  <Link to={`/admin/users/${u.id}`} onClick={(e) => e.stopPropagation()} className={`block truncate font-semibold hover:underline ${off ? 'opacity-55' : ''}`}>
                                    {u.name}
                                  </Link>
                                  <span className="text-[11.5px] font-medium text-leaf-deep">@{u.username}</span>
                                  <span className="block truncate text-[11px] text-mute xl:hidden">{u.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className="hidden border-t border-line px-3.5 py-2.5 text-mute xl:table-cell">{u.email}</td>
                            <td className="whitespace-nowrap border-t border-line px-3.5 py-2.5 text-mute">{dayLabel(u.createdAt)}</td>
                            <td className="border-t border-line px-3.5 py-2.5">
                              {u.logbookCount} logbook
                              <small className="block text-[11px] text-mute">
                                {u.reviewCount} ulasan{u.pendingReviewCount ? ` · ${u.pendingReviewCount} menunggu` : ''}
                              </small>
                            </td>
                            <td className="border-t border-line px-3.5 py-2.5">
                              {u.warningCount ? <WarningChip count={u.warningCount} short /> : <span className="text-mute">—</span>}
                            </td>
                            <td className="border-t border-line px-3.5 py-2.5">
                              <StatusChip status={u.status} />
                            </td>
                            <td className="border-t border-line px-2 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <RowMenu user={u} onPick={(a) => pickAction(u, a)} />
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
              {status === 'ready' && <Pager page={page} total={result.total} onPage={(p) => setParam('page', p)} />}
            </>
          )}
        </div>
      </div>

      <BottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title="Urutkan">
        <div className="pb-3">
          {Object.entries(SORTS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setParam('sort', k)
                setSortOpen(false)
              }}
              className="flex w-full items-center justify-between border-b border-line py-3.5 text-left text-[13.5px] font-medium last:border-b-0"
            >
              {label}
              {k === sort && <Check size={17} className="text-leaf-deep" />}
            </button>
          ))}
        </div>
      </BottomSheet>

      {action && (
        <UserActionSheets
          action={action.type}
          user={action.user}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null)
            setReloadKey((k) => k + 1)
          }}
        />
      )}
    </>
  )
}

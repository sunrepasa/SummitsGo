import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, Check, CircleAlert, Flag, Search, User } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import StateCard, { ResetButton, RetryButton } from '../../components/admin/StateCard'
import LoadMore from '../../components/admin/LoadMore'
import PublicDetail from '../../components/admin/public/PublicDetail'
import { EntryCard, ProfileCard } from '../../components/admin/public/publicBits'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { getPublicContent } from '../../api/admin'
import { errorText } from '../../utils/errors'

const LIMIT = 20
const KINDS = ['entries', 'profiles']

// Entri Publik: daftar entri/profil publik. Rute /admin/public/* — sisa path "entries/:id" atau
// "profiles/:id" memilih detail (mobile: halaman sendiri, desktop: panel kanan). Tab, filter, dan kata kunci
// disimpan di URL supaya tetap sama saat kembali dari detail.
export default function AdminPublic() {
  const toast = useToast()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const [kindFromPath, selectedId] = (useParams()['*'] ?? '').split('/')
  const [search, setSearch] = useSearchParams()
  const tab = KINDS.includes(search.get('tab')) ? search.get('tab') : 'entries'
  const filter = ['flag', 'hidden'].includes(search.get('filter')) ? search.get('filter') : 'all'
  const urlQ = search.get('q') ?? ''
  const [q, setQ] = useState(urlQ)
  const query = useDebounce(q.trim(), 350)
  const selected = KINDS.includes(kindFromPath) && selectedId ? { kind: kindFromPath, id: selectedId } : null
  const isEntries = tab === 'entries'

  const [result, setResult] = useState({ key: null, items: [], total: 0, page: 1, error: false })
  const [loadingMore, setLoadingMore] = useState(false)
  const [counts, setCounts] = useState({})
  const [reloadKey, setReloadKey] = useState(0)

  const setParams = useCallback(
    (patch) =>
      setSearch(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (!v || (k === 'tab' && v === 'entries') || (k === 'filter' && v === 'all')) next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace: true },
      ),
    [setSearch],
  )

  useEffect(() => {
    if (query !== urlQ) setParams({ q: query })
  }, [query, urlQ, setParams])

  const key = `${tab}|${filter}|${urlQ}|${reloadKey}`
  const status = result.key !== key ? 'loading' : result.error ? 'error' : 'ready'

  useEffect(() => {
    let cancelled = false
    getPublicContent(tab, { q: urlQ || undefined, filter, page: 1, limit: LIMIT })
      .then((d) => !cancelled && setResult({ key, items: d.items, total: d.total, page: 1, error: false }))
      .catch(() => !cancelled && setResult({ key, items: [], total: 0, page: 1, error: true }))
    return () => {
      cancelled = true
    }
  }, [key, tab, filter, urlQ])

  // angka di tab dan chip "Perlu dicek"
  useEffect(() => {
    const total = (kind, f) => getPublicContent(kind, { filter: f, limit: 1 }).then((d) => d.total)
    Promise.all([total('entries', 'all'), total('profiles', 'all'), total('entries', 'flag'), total('profiles', 'flag')])
      .then(([entries, profiles, entriesFlag, profilesFlag]) => setCounts({ entries, profiles, entriesFlag, profilesFlag }))
      .catch(() => setCounts({}))
  }, [reloadKey])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const d = await getPublicContent(tab, { q: urlQ || undefined, filter, page: result.page + 1, limit: LIMIT })
      setResult((r) => (r.key !== key ? r : { ...r, items: [...r.items, ...d.items.filter((x) => !r.items.some((y) => y.id === x.id))], total: d.total, page: r.page + 1 }))
    } catch (err) {
      toast.error(errorText(err, 'Gagal memuat berikutnya'))
    } finally {
      setLoadingMore(false)
    }
  }

  const qs = search.toString() ? `?${search}` : ''
  const openItem = (kind, id) => navigate(`/admin/public/${kind}/${id}${kind === tab ? qs : `?tab=${kind}`}`)
  const backToList = () => navigate(`/admin/public${qs}`)
  const reset = () => {
    setQ('')
    setParams({ q: '', filter: 'all' })
  }

  const flagCount = isEntries ? counts.entriesFlag : counts.profilesFlag
  const chip = (on) =>
    `inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-[13px] py-[7px] text-xs font-semibold ${
      on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'
    }`

  // ---- mobile: detail sebagai halaman sendiri ----
  if (selected && !desktop) {
    return (
      <>
        <AdminTopBar title={selected.kind === 'entries' ? 'Detail Entri' : 'Detail Profil'} onBack={backToList} />
        <div className="px-5 pb-28 pt-4">
          <PublicDetail
            key={`${selected.kind}/${selected.id}`}
            kind={selected.kind}
            id={selected.id}
            variant="page"
            onChanged={() => setReloadKey((k) => k + 1)}
            onOpenEntry={(id) => openItem('entries', id)}
          />
        </div>
      </>
    )
  }

  const list = (
    <>
      <div role="tablist" className="mx-5 mb-3 flex rounded-[14px] border border-line bg-paper p-1 lg:mx-0">
        {[
          ['entries', 'Entri', BookOpen],
          ['profiles', 'Profil', User],
        ].map(([k, label, Icon]) => {
          const on = tab === k
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setParams({ tab: k, filter: 'all' })}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-[10px] p-[9px] text-[13px] font-semibold ${on ? 'bg-pine text-white' : 'text-mute'}`}
            >
              <Icon size={15} />
              {label}
              {counts[k] != null && (
                <span className={`rounded-full px-[7px] text-[11px] ${on ? 'bg-white/20 text-white' : 'bg-stone text-mute'}`}>{counts[k]}</span>
              )}
            </button>
          )
        })}
      </div>
      <label className="mx-5 mb-2.5 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 text-mute lg:mx-0">
        <Search size={17} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={isEntries ? 'Cari pemilik, gunung, atau isi catatan' : 'Cari nama, username, atau bio'}
          aria-label="Cari konten publik"
          className="min-w-0 flex-1 bg-transparent py-[11px] text-[13px] text-ink outline-none"
        />
      </label>
      <div className="flex gap-1.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:px-0">
        <button type="button" className={chip(filter === 'all')} onClick={() => setParams({ filter: 'all' })}>
          Semua
        </button>
        <button type="button" className={chip(filter === 'flag')} onClick={() => setParams({ filter: 'flag' })}>
          <Flag size={13} />
          Perlu dicek
          {flagCount > 0 && (
            <span className={`rounded-full px-1.5 text-[10.5px] ${filter === 'flag' ? 'bg-white text-warn' : 'bg-warn text-white'}`}>{flagCount}</span>
          )}
        </button>
        <button type="button" className={chip(filter === 'hidden')} onClick={() => setParams({ filter: 'hidden' })}>
          Disembunyikan
        </button>
      </div>
      <div className="flex justify-between px-5 pb-2 pt-1 text-[11.5px] text-mute lg:px-0">
        <span>{status === 'ready' && result.items.length ? `${result.total} ${isEntries ? 'entri' : 'profil'}` : ''}</span>
        <span>Terbaru di atas</span>
      </div>
      <div className="stagger flex flex-col gap-2.5 px-5 pb-6 lg:px-0">
        {status === 'loading' && [1, 2, 3, 4].map((i) => <div key={i} className="h-[96px] animate-pulse rounded-2xl border border-line bg-paper" />)}
        {status === 'error' && (
          <StateCard icon={CircleAlert} warn title={`Gagal memuat ${isEntries ? 'entri' : 'profil'} publik`} action={<RetryButton onClick={() => setReloadKey((k) => k + 1)} />}>
            Periksa koneksi internet, lalu coba lagi.
          </StateCard>
        )}
        {status === 'ready' &&
          !result.items.length &&
          (filter === 'flag' && !urlQ ? (
            <StateCard icon={Check} title="Tidak ada yang perlu dicek">
              Tidak ada {isEntries ? 'catatan' : 'bio atau tautan'} yang berisi kontak, tautan, atau kata promosi.
            </StateCard>
          ) : filter !== 'all' || urlQ ? (
            <StateCard icon={Search} title="Tidak ada yang cocok" action={<ResetButton onClick={reset} />}>
              Coba kata kunci atau filter lain.
            </StateCard>
          ) : (
            <StateCard icon={isEntries ? BookOpen : User} title={`Belum ada ${isEntries ? 'entri' : 'profil'} publik`}>
              {isEntries ? 'Entri logbook yang dipublikkan pengguna akan muncul di sini.' : 'Profil yang diatur publik oleh pengguna akan muncul di sini.'}
            </StateCard>
          ))}
        {status === 'ready' &&
          result.items.map((item) =>
            isEntries ? (
              <EntryCard key={item.id} entry={item} active={selected?.id === item.id} onOpen={() => openItem('entries', item.id)} />
            ) : (
              <ProfileCard key={item.id} profile={item} active={selected?.id === item.id} onOpen={() => openItem('profiles', item.id)} />
            ),
          )}
        {status === 'ready' && (
          <LoadMore shown={result.items.length} total={result.total} step={LIMIT} loading={loadingMore} onMore={loadMore} />
        )}
      </div>
    </>
  )

  return (
    <>
      <AdminTopBar title="Entri Publik" back="/admin/account" />
      <div className="mx-auto max-w-[1400px]">
        <div className="px-5 pb-3 pt-[18px] lg:px-8 lg:pb-4 lg:pt-[30px]">
          <h1 className="font-heading text-xl font-bold lg:text-2xl">
            <span className="lg:hidden">Konten Publik</span>
            <span className="hidden lg:inline">Entri Publik</span>
          </h1>
          <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">
            Entri logbook dan profil yang bisa dilihat siapa saja lewat tautan.
            <span className="hidden lg:inline"> Sembunyikan yang melanggar; data pengguna tidak dihapus.</span>
          </p>
        </div>
        <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8">
          <div>{list}</div>
          <div className="hidden lg:block">
            {selected ? (
              <div className="rounded-2xl border border-line bg-stone px-5 pb-5">
                <PublicDetail
                  key={`${selected.kind}/${selected.id}`}
                  kind={selected.kind}
                  id={selected.id}
                  variant="panel"
                  onChanged={() => setReloadKey((k) => k + 1)}
                  onOpenEntry={(id) => openItem('entries', id)}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#C9D3C4] px-8 py-16 text-center">
                <span className="mb-1 flex size-[52px] items-center justify-center rounded-full bg-[#E7F0E1] text-pine">
                  <BookOpen size={24} />
                </span>
                <b className="font-heading text-[15px]">Pilih entri atau profil</b>
                <span className="text-[12.5px] leading-normal text-mute">
                  Klik salah satu di kiri untuk melihat isinya seperti yang dilihat pengunjung.
                  <br />
                  Mulai dari filter <b>Perlu dicek</b> untuk yang paling mungkin bermasalah.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

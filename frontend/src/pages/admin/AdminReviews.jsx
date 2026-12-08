import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ChevronDown, CircleAlert, History, Inbox, LoaderCircle, Search } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import AdminReviewCard from '../../components/admin/reviews/AdminReviewCard'
import DecisionSheet from '../../components/admin/reviews/DecisionSheet'
import UndoToast from '../../components/admin/reviews/UndoToast'
import { rejectReasonLabel } from '../../components/admin/reviews/reviewLabels'
import { formatBadge } from '../../components/admin/adminNav'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { getAdminMountainOptions, getAdminReviews, moderateReview } from '../../api/admin'
import { errorText } from '../../utils/errors'

const LIMIT = 20
const DECISIONS = [
  { id: '', label: 'Semua keputusan' },
  { id: 'approved', label: 'Disetujui' },
  { id: 'rejected', label: 'Ditolak' },
]
// backend membatasi days maksimal 365, jadi "semua waktu" di mockup menjadi 1 tahun
const PERIODS = [
  { days: 7, label: '7 hari' },
  { days: 30, label: '30 hari' },
  { days: 365, label: '1 tahun' },
]
const DEFAULT_DAYS = 30

const chip = (on, sub) =>
  `whitespace-nowrap rounded-full border px-[13px] py-[7px] text-xs font-semibold transition-colors ${
    on ? (sub ? 'border-[#CFE0CC] bg-[#E3EEE6] text-pine-deep' : 'border-pine bg-pine text-white') : 'border-line bg-paper text-mute'
  }`

function StateCard({ icon: Icon, warn, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-paper px-5 py-8 text-center lg:col-span-2">
      <span className={`mb-1 flex size-[52px] items-center justify-center rounded-full ${warn ? 'bg-warnbg text-warn' : 'bg-[#E7F0E1] text-pine'}`}>
        <Icon size={24} />
      </span>
      <b className="font-heading text-[15px]">{title}</b>
      <p className="text-[12.5px] leading-normal text-mute">{children}</p>
      {action}
    </div>
  )
}

function Skeleton() {
  return [1, 2, 3].map((i) => (
    <div key={i} className="animate-pulse rounded-2xl border border-line bg-paper p-4" aria-hidden="true">
      <div className="flex gap-2.5">
        <div className="size-[38px] rounded-full bg-line/70" />
        <div className="flex-1 space-y-1.5 pt-1">
          <div className="h-3 w-3/5 rounded bg-line/70" />
          <div className="h-2.5 w-2/5 rounded bg-line/70" />
        </div>
      </div>
      <div className="mt-4 h-3 w-2/3 rounded bg-line/70" />
      <div className="mt-2 h-2.5 w-full rounded bg-line/70" />
      <div className="mt-1.5 h-2.5 w-5/6 rounded bg-line/70" />
    </div>
  ))
}

// Moderasi Review: mode 'pending' (antrean, /admin/reviews) atau 'history' (riwayat, /admin/reviews/history)
export default function AdminReviews({ mode }) {
  const history = mode === 'history'
  const toast = useToast()
  const { pending, refreshPending } = useOutletContext()

  const [q, setQ] = useState('')
  const query = useDebounce(q.trim(), 350)
  const [mountainId, setMountainId] = useState('')
  const [decision, setDecision] = useState('')
  const [days, setDays] = useState(DEFAULT_DAYS)
  const [mountains, setMountains] = useState([])

  // hasil untuk satu kombinasi filter; kalau key-nya beda dari filter sekarang berarti sedang memuat
  const [result, setResult] = useState({ key: null, items: [], total: 0, page: 1, error: false })
  const [loadingMore, setLoadingMore] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [busyId, setBusyId] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [undo, setUndo] = useState(null) // { key, message, run }
  const undoSeq = useRef(0)

  useEffect(() => {
    getAdminMountainOptions()
      .then(setMountains)
      .catch(() => {}) // tanpa daftar gunung, filter gunung saja yang tidak tampil
  }, [])

  const params = useCallback(
    (p) => ({
      status: history ? 'decided' : 'pending',
      decision: history ? decision || undefined : undefined,
      days: history ? days : undefined,
      q: query || undefined,
      mountainId: mountainId || undefined,
      page: p,
      limit: LIMIT,
    }),
    [history, decision, days, query, mountainId],
  )

  const key = `${JSON.stringify(params(1))}#${reloadKey}`
  const status = result.key !== key ? 'loading' : result.error ? 'error' : 'ready'
  const { items, total, page } = result

  // muat ulang dari halaman 1 setiap filter berubah; jawaban lama yang datang terlambat diabaikan
  useEffect(() => {
    let cancelled = false
    getAdminReviews(params(1))
      .then((data) => !cancelled && setResult({ key, items: data.items, total: data.total, page: 1, error: false }))
      .catch(() => !cancelled && setResult({ key, items: [], total: 0, page: 1, error: true }))
    return () => {
      cancelled = true
    }
  }, [params, key])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const data = await getAdminReviews(params(page + 1))
      // hindari dobel bila antrean bergeser karena keputusan yang baru dibuat
      setResult((r) =>
        r.key !== key
          ? r
          : { ...r, items: [...r.items, ...data.items.filter((x) => !r.items.some((y) => y.id === x.id))], total: data.total, page: page + 1 },
      )
    } catch (err) {
      toast.error(errorText(err, 'Gagal memuat review berikutnya'))
    } finally {
      setLoadingMore(false)
    }
  }

  // ulasan yang masih cocok dengan tampilan sekarang setelah statusnya berubah
  const fits = useCallback(
    (r) => (history ? r.status !== 'pending' && (!decision || r.status === decision) : r.status === 'pending'),
    [history, decision],
  )

  // tempatkan hasil dari server ke daftar: ganti di tempat, keluarkan, atau sisipkan kembali di posisi lama
  const place = (updated, index) =>
    setResult((r) => {
      const at = r.items.findIndex((x) => x.id === updated.id)
      const rest = r.items.filter((x) => x.id !== updated.id)
      if (!fits(updated)) return { ...r, items: rest, total: r.total - (at >= 0 ? 1 : 0) }
      const pos = at >= 0 ? at : Math.min(index, rest.length)
      return { ...r, items: [...rest.slice(0, pos), updated, ...rest.slice(pos)], total: r.total + (at >= 0 ? 0 : 1) }
    })

  const decide = async (review, body) => {
    const index = items.findIndex((x) => x.id === review.id)
    const before = { status: review.status }
    if (review.status === 'rejected') Object.assign(before, { reason: review.rejectReason, note: review.rejectNote })
    setSheet(null)
    setBusyId(review.id)
    try {
      const updated = await moderateReview(review.id, body)
      place(updated, index)
      refreshPending()
      const who = review.author?.username ? `@${review.author.username}` : 'ini'
      const where = review.mountain?.name ?? 'gunung'
      setUndo({
        key: ++undoSeq.current,
        message:
          body.status === 'approved'
            ? `Review ${who} tayang di ${where}. Penulis diberi notifikasi.`
            : `Review ${who} ditolak (${rejectReasonLabel(body.reason)}). Penulis diberi notifikasi.`,
        run: async () => {
          setUndo(null)
          try {
            const restored = await moderateReview(review.id, before)
            place(restored, index)
            refreshPending()
            toast.success('Keputusan dibatalkan')
          } catch (err) {
            toast.error(errorText(err, 'Gagal membatalkan keputusan'))
          }
        },
      })
    } catch (err) {
      toast.error(errorText(err, 'Gagal menyimpan keputusan'))
    } finally {
      setBusyId(null)
    }
  }

  const askReject = (r) =>
    setSheet({
      review: r,
      approve: false,
      title: r.author?.username ? `Tolak review dari @${r.author.username}?` : 'Tolak review ini?',
      text: `Review ini tidak akan tayang di halaman ${r.mountain?.name ?? 'gunung'}. Penulisnya tetap boleh menulis ulasan baru untuk gunung ini.`,
      presetReason: r.flags.length ? 'spam' : null,
    })

  const askChange = (r) => {
    const toApprove = r.status === 'rejected'
    const who = r.author?.username ? `@${r.author.username}` : 'ini'
    const where = r.mountain?.name ?? 'gunung'
    setSheet({
      review: r,
      approve: toApprove,
      title: toApprove ? 'Setujui review yang sudah ditolak?' : 'Tolak review yang sudah tayang?',
      text: toApprove
        ? `Review ${who} akan tayang di halaman ${where} dan rating gunung dihitung ulang.`
        : `Review ${who} akan disembunyikan dari halaman ${where} dan rating gunung dihitung ulang.`,
    })
  }

  const filtered = Boolean(query || mountainId || (history && (decision || days !== DEFAULT_DAYS)))
  const reset = () => {
    setQ('')
    setMountainId('')
    setDecision('')
    setDays(DEFAULT_DAYS)
  }
  const period = PERIODS.find((p) => p.days === days)
  const flaggedShown = items.filter((r) => r.flags.length).length
  const closeUndo = useCallback(() => setUndo(null), [])

  return (
    <>
      <AdminTopBar />
      <div className="mx-auto max-w-[1240px]">
        <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-[18px] lg:px-8 lg:pb-2 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:hidden">Moderasi Review</h1>
            <h1 className="hidden font-heading text-2xl font-bold lg:block">{history ? 'Riwayat Review' : 'Review Menunggu'}</h1>
            <p className="mt-0.5 hidden text-[13px] text-mute lg:block">
              {history
                ? 'Review yang sudah disetujui atau ditolak. Keputusan bisa diubah bila salah.'
                : 'Review pendaki baru tayang di halaman gunung setelah disetujui.'}
            </p>
          </div>
          <span
            className={`whitespace-nowrap rounded-full border px-3 py-[5px] text-xs font-semibold ${history ? 'lg:hidden' : ''} ${
              pending ? 'border-[#F0D3BD] bg-warnbg text-warn' : 'border-[#CFE0CC] bg-[#E3EEE6] text-leaf-deep'
            }`}
          >
            {pending ? `${pending} menunggu` : 'Antrean kosong'}
          </span>
        </div>

        {/* tab mobile; di desktop perpindahan lewat sidebar */}
        <div role="tablist" className="mx-5 mb-3 flex rounded-[14px] border border-line bg-paper p-1 lg:hidden">
          {[
            ['/admin/reviews', 'Menunggu', !history],
            ['/admin/reviews/history', 'Riwayat', history],
          ].map(([to, label, on]) => (
            <Link
              key={to}
              to={to}
              role="tab"
              aria-selected={on}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-[10px] p-[9px] text-[13px] font-semibold ${on ? 'bg-pine text-white' : 'text-mute'}`}
            >
              {label}
              {label === 'Menunggu' && pending > 0 && (
                <span className={`rounded-full px-[7px] text-[11px] ${on ? 'bg-white text-warn' : 'bg-warn text-white'}`}>{formatBadge(pending)}</span>
              )}
            </Link>
          ))}
        </div>

        <div className="lg:flex lg:flex-wrap lg:items-center lg:gap-3.5 lg:px-8 lg:pb-1 lg:pt-3">
          <label className="mx-5 mb-2.5 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 text-mute lg:m-0 lg:w-[300px]">
            <Search size={17} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari username, nama, atau isi ulasan"
              aria-label="Cari review"
              className="min-w-0 flex-1 bg-transparent py-[11px] text-[13px] text-ink outline-none"
            />
          </label>
          {mountains.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:max-w-full lg:p-0">
              <button type="button" className={chip(!mountainId)} onClick={() => setMountainId('')}>
                Semua gunung
              </button>
              {mountains.map((m) => (
                <button key={m.id} type="button" className={chip(mountainId === m.id)} onClick={() => setMountainId(m.id)}>
                  {m.name.replace(/^Gunung /, '')}
                </button>
              ))}
            </div>
          )}
          {history && (
            <>
              <span className="hidden h-6 w-px bg-line lg:block" />
              <div className="flex gap-1.5 overflow-x-auto px-5 pb-2 lg:p-0">
                {DECISIONS.map((d) => (
                  <button key={d.id} type="button" className={chip(decision === d.id, true)} onClick={() => setDecision(d.id)}>
                    {d.label}
                  </button>
                ))}
              </div>
              <span className="hidden h-6 w-px bg-line lg:block" />
              <div className="flex gap-1.5 overflow-x-auto px-5 pb-2 lg:p-0">
                {PERIODS.map((p) => (
                  <button key={p.days} type="button" className={chip(days === p.days, true)} onClick={() => setDays(p.days)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {status === 'ready' && items.length > 0 && (
          <p className="px-5 pb-2 pt-0.5 text-[11.5px] text-mute lg:px-8 lg:pb-3 lg:pt-2">
            {history
              ? `${total} review dalam ${period?.label ?? `${days} hari`} terakhir · terbaru di atas`
              : `${total} review${flaggedShown ? ` · ${flaggedShown} perlu dicek di halaman ini` : ''} · paling lama menunggu di atas`}
          </p>
        )}

        <div className="flex flex-col gap-2.5 px-5 pb-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3.5 lg:px-8 lg:pb-6">
          {status === 'loading' && <Skeleton />}
          {status === 'error' && (
            <StateCard
              icon={CircleAlert}
              warn
              title="Gagal memuat review"
              action={
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="mt-1.5 rounded-full bg-leaf px-4 py-[9px] text-[12.5px] font-semibold text-[#12210F]"
                >
                  Coba Lagi
                </button>
              }
            >
              Periksa koneksi internet, lalu coba lagi.
            </StateCard>
          )}
          {status === 'ready' && items.length === 0 &&
            (filtered ? (
              <StateCard
                icon={Search}
                title="Tidak ada review yang cocok"
                action={
                  <button type="button" onClick={reset} className="mt-1.5 rounded-full border border-line bg-paper px-4 py-[9px] text-[12.5px] font-semibold">
                    Reset filter
                  </button>
                }
              >
                Coba kata kunci atau filter lain.
              </StateCard>
            ) : history ? (
              <StateCard icon={History} title="Belum ada riwayat">
                Review yang sudah disetujui atau ditolak akan tercatat di sini.
              </StateCard>
            ) : (
              <StateCard icon={Inbox} title="Semua review sudah dimoderasi">
                Tidak ada review yang menunggu persetujuan. Review baru dari pendaki akan muncul di sini.
              </StateCard>
            ))}
          {status === 'ready' &&
            items.map((r) => (
              <AdminReviewCard
                key={r.id}
                review={r}
                busy={busyId === r.id}
                onApprove={() => decide(r, { status: 'approved' })}
                onReject={() => askReject(r)}
                onChange={() => askChange(r)}
              />
            ))}
          {status === 'ready' && items.length > 0 && (
            <div className="flex flex-col items-center gap-2 pb-2 pt-1 lg:col-span-2">
              {total > items.length ? (
                <>
                  <small className="text-[11.5px] text-mute">Menampilkan {items.length} dari {total}</small>
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-[18px] py-2.5 text-[12.5px] font-semibold"
                  >
                    {loadingMore ? <LoaderCircle size={14} className="animate-spin" /> : <ChevronDown size={15} />}
                    {loadingMore ? 'Memuat' : `Muat ${Math.min(LIMIT, total - items.length)} lagi`}
                  </button>
                </>
              ) : (
                total > LIMIT && <small className="text-[11.5px] text-mute">Semua {total} review sudah ditampilkan</small>
              )}
            </div>
          )}
        </div>
      </div>

      {sheet && <DecisionSheet config={sheet} onClose={() => setSheet(null)} onConfirm={(body) => decide(sheet.review, body)} />}
      {undo && <UndoToast key={undo.key} message={undo.message} onUndo={undo.run} onDone={closeUndo} />}
    </>
  )
}

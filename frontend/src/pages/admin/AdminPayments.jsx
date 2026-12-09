import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, CircleAlert, Clock, ReceiptText, RefreshCw, Search, ShieldCheck, Wallet } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import LoadMore from '../../components/admin/LoadMore'
import StateCard, { ResetButton, RetryButton } from '../../components/admin/StateCard'
import CountUp from '../../components/ui/CountUp'
import PaymentSheet from '../../components/admin/payments/PaymentSheet'
import { Input } from '../../components/ui/FormControls'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { getAdminPayments } from '../../api/admin'
import { dayLabel, formatNumber, formatRupiah } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'
import { methodLabel } from '../../utils/paymentMethods'

const LIMIT = 20
const PERIODS = [7, 30, 90]
const STATUSES = [
  ['all', 'Semua'],
  ['paid', 'Berhasil'],
  ['pending', 'Menunggu'],
  ['failed', 'Gagal'],
  ['expired', 'Kedaluwarsa'],
  ['revoked', 'Dicabut'],
]
const STATUS_CHIP = {
  paid: ['Berhasil', 'bg-[#E3EEE6] text-leaf-deep'],
  pending: ['Menunggu', 'bg-amberbg text-amber'],
  failed: ['Gagal', 'bg-warnbg text-warn'],
  expired: ['Kedaluwarsa', 'bg-stone text-mute'],
  revoked: ['Dicabut Admin', 'bg-warnbg text-warn'],
}

function StatusChip({ status }) {
  const [label, cls] = STATUS_CHIP[status] ?? [status, 'bg-stone text-mute']
  return <span className={`inline-flex whitespace-nowrap rounded-full px-[9px] py-[3px] text-[10.5px] font-semibold ${cls}`}>{label}</span>
}

const what = (p) => (p.status === 'revoked' ? 'Pro dicabut' : (p.label ?? '–'))
const amountText = (p) => (p.source === 'admin' ? 'Rp0 · Admin' : formatRupiah(p.amount))
const sourceText = (p) => (p.source === 'admin' ? 'Admin' : methodLabel(p.method))

function UserCell({ user }) {
  if (!user) return <span className="text-mute">Pengguna dihapus</span>
  return (
    <Link to={`/admin/users/${user.id}`} onClick={(e) => e.stopPropagation()} className="min-w-0 hover:text-pine">
      <b className="block truncate text-[13px] font-semibold">{user.name}</b>
      <span className="block truncate text-[11.5px] text-mute">@{user.username}</span>
    </Link>
  )
}

// Pembayaran Pro (Midtrans dan pemberian dari Admin): pendapatan periode, filter status, cari pengguna/order.
export default function AdminPayments() {
  const toast = useToast()
  const desktop = useIsDesktop()
  const [days, setDays] = useState(30)
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const query = useDebounce(q.trim(), 350)
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState({ key: null, items: [], total: 0, revenue: null, error: false })
  const [page, setPage] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)
  const [openId, setOpenId] = useState(null)
  const opened = result.items.find((p) => p.id === openId) ?? null
  // hasil "Cek status": baris diganti tanpa memuat ulang daftar
  const replaceItem = (next) => setResult((r) => ({ ...r, items: r.items.map((p) => (p.id === next.id ? { ...p, ...next } : p)) }))

  const key = `${days}|${status}|${query}|${reloadKey}`
  const state = result.key !== key ? 'loading' : result.error ? 'error' : 'ready'

  useEffect(() => {
    let cancelled = false
    getAdminPayments({ days, status, q: query || undefined, page: 1, limit: LIMIT })
      .then((d) => !cancelled && (setResult({ key, items: d.items, total: d.total, revenue: d.revenue, error: false }), setPage(1)))
      .catch(() => !cancelled && setResult((r) => ({ ...r, key, items: [], total: 0, error: true })))
    return () => {
      cancelled = true
    }
  }, [key, days, status, query])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const d = await getAdminPayments({ days, status, q: query || undefined, page: page + 1, limit: LIMIT })
      setResult((r) => (r.key !== key ? r : { ...r, items: [...r.items, ...d.items.filter((x) => !r.items.some((y) => y.id === x.id))], total: d.total }))
      setPage((n) => n + 1)
    } catch (err) {
      toast.error(errorText(err, 'Gagal memuat pembayaran berikutnya'))
    } finally {
      setLoadingMore(false)
    }
  }

  const chip = (on) =>
    `whitespace-nowrap rounded-full border px-[13px] py-[7px] text-xs font-semibold ${on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute hover:text-ink'}`
  const filtered = status !== 'all' || Boolean(query)
  const rev = result.revenue
  const items = state === 'ready' ? result.items : []

  return (
    <>
      <AdminTopBar title="Pembayaran" back="/admin/account" />
      <div className="mx-auto max-w-[1400px] px-5 pb-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-3 pt-[18px] lg:pb-4 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:text-2xl">Pembayaran Pro</h1>
            <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">Transaksi Midtrans dan Pro yang diberikan Admin.</p>
          </div>
          <div role="radiogroup" aria-label="Periode" className="flex rounded-full border border-line bg-paper p-1">
            {PERIODS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={days === d}
                onClick={() => setDays(d)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${days === d ? 'bg-pine text-white' : 'text-mute hover:text-ink'}`}
              >
                {d} hari
              </button>
            ))}
          </div>
        </div>

        <div className="stagger mb-4 grid grid-cols-2 gap-2.5 lg:max-w-[640px]">
          <div className="rounded-2xl border border-line bg-paper p-3.5">
            <span className="mb-2 flex size-9 items-center justify-center rounded-xl bg-[#E7F0E1] text-pine">
              <Wallet size={17} />
            </span>
            <b className="block font-heading text-lg lg:text-xl">{rev ? <CountUp value={rev.amount} format={formatRupiah} /> : '–'}</b>
            <small className="text-[11.5px] text-mute">Pendapatan {days} hari</small>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-3.5">
            <span className="mb-2 flex size-9 items-center justify-center rounded-xl bg-[#F3EBD3] text-[#7A5A1E]">
              <ReceiptText size={17} />
            </span>
            <b className="block font-heading text-lg lg:text-xl">{rev ? <CountUp value={rev.count} format={formatNumber} /> : '–'}</b>
            <small className="text-[11.5px] text-mute">Pembayaran lunas</small>
          </div>
        </div>

        <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <label className="relative block lg:w-[340px]">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, username, email, atau order ID" aria-label="Cari pembayaran" className="pl-10" />
          </label>
          <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
            {STATUSES.map(([k, label]) => (
              <button key={k} type="button" className={chip(status === k)} onClick={() => setStatus(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {status === 'pending' && state === 'ready' && items.length > 0 && (
          <p className="mb-3 flex gap-2 rounded-2xl border border-[#EBDDB0] bg-[#FBF5E4] px-3.5 py-3 text-[12.5px] leading-normal text-[#6B5320]">
            <Clock size={15} className="mt-0.5 shrink-0" />
            <span>
              Menunggu = kode bayar sudah dibuat tapi belum lunas. Bila ada yang nyangkut (pengguna sudah bayar), buka transaksinya lalu tekan{' '}
              <b>Cek status ke Midtrans</b>. Yang tidak dibayar otomatis menjadi Kedaluwarsa.
            </span>
          </p>
        )}
        {state === 'ready' && result.total > 0 && <p className="mb-2 text-[12px] text-mute">{formatNumber(result.total)} transaksi dalam {days} hari terakhir</p>}

        {state === 'loading' && (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-2xl border border-line bg-paper" />
            ))}
          </div>
        )}
        {state === 'error' && (
          <StateCard icon={CircleAlert} warn title="Gagal memuat pembayaran" action={<RetryButton onClick={() => setReloadKey((k) => k + 1)} />}>
            Periksa koneksi internet, lalu coba lagi.
          </StateCard>
        )}
        {state === 'ready' && !items.length && (
          <StateCard
            icon={filtered ? Search : ReceiptText}
            title={filtered ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'}
            action={
              filtered && (
                <ResetButton
                  onClick={() => {
                    setQ('')
                    setStatus('all')
                  }}
                />
              )
            }
          >
            {filtered ? 'Coba kata kunci atau status yang lain.' : `Belum ada pembayaran Pro dalam ${days} hari terakhir.`}
          </StateCard>
        )}

        {items.length > 0 && !desktop && (
          <div className="stagger space-y-2.5">
            {items.map((p) => (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpenId(p.id)}
                onKeyDown={(e) => e.key === 'Enter' && setOpenId(p.id)}
                className="lift cursor-pointer rounded-2xl border border-line bg-paper p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <UserCell user={p.user} />
                  <StatusChip status={p.status} />
                </div>
                <div className="mt-2 flex items-end justify-between gap-3 border-t border-line pt-2">
                  <div className="min-w-0 text-[12px]">
                    <b className="font-semibold">{what(p)}</b>
                    <span className="block truncate text-[11px] text-mute">
                      {dayLabel(p.createdAt)} · {sourceText(p)} · {p.orderId}
                    </span>
                    {p.reason && <span className="block text-[11px] text-mute">Alasan: {p.reason}</span>}
                  </div>
                  <b className="shrink-0 text-[13px]">{amountText(p)}</b>
                </div>
              </div>
            ))}
          </div>
        )}

        {items.length > 0 && desktop && (
          <div className="rounded-2xl border border-line bg-paper">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-mute">
                <tr>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-3 py-3">Paket</th>
                  <th className="px-3 py-3">Jumlah</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Berlaku sampai</th>
                  <th className="px-3 py-3">Order ID / alasan</th>
                  <th className="w-10 px-3 py-3" aria-label="Aksi" />
                </tr>
              </thead>
              <tbody className="stagger">
                {items.map((p) => (
                  <tr key={p.id} onClick={() => setOpenId(p.id)} className="cursor-pointer border-t border-line first:border-t-0 hover:bg-[#F7F9F5]">
                    <td className="max-w-[220px] px-4 py-3">
                      <UserCell user={p.user} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {p.source === 'admin' && p.status !== 'revoked' ? (
                        <span className="inline-flex items-center gap-1">
                          {what(p)}
                          <ShieldCheck size={13} className="text-mute" aria-label="dari Admin" />
                        </span>
                      ) : (
                        what(p)
                      )}
                      <span className="block text-[11px] text-mute">{sourceText(p)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">{amountText(p)}</td>
                    <td className="px-3 py-3">
                      <StatusChip status={p.status} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[12.5px]">{dayLabel(p.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-[12.5px]">{p.status === 'paid' ? dayLabel(p.periodEnd) : '–'}</td>
                    <td className="max-w-[260px] px-3 py-3 text-[11.5px] text-mute">
                      <span className="block truncate">{p.orderId}</span>
                      {p.reason && <span className="block truncate text-[#4A5850]">{p.reason}</span>}
                    </td>
                    <td className="px-3 py-3 text-mute">
                      {p.status === 'pending' && p.source !== 'admin' ? (
                        <RefreshCw size={15} className="text-amber" aria-label="Bisa dicek ke Midtrans" />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {opened && <PaymentSheet payment={opened} onClose={() => setOpenId(null)} onSynced={replaceItem} />}

        {items.length > 0 && <LoadMore shown={items.length} total={result.total} step={LIMIT} loading={loadingMore} onMore={loadMore} noun="transaksi" />}
      </div>
    </>
  )
}

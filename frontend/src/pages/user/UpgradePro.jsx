import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Check, ChevronDown, ClipboardList, Clock, Images, LayoutTemplate, Map as MapIcon, Sparkles, Users } from 'lucide-react'
import BackTopBar from '../../components/layout/BackTopBar'
import ErrorNote from '../../components/ui/ErrorNote'
import { getMyPayments, getPlans, startPayment } from '../../api/billing'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { describeError } from '../../utils/errors'
import { formatPrice } from '../../utils/mountainDetail'
import PaymentLogo from '../../components/ui/PaymentLogo'
import { PAYMENT_METHODS, methodLabel } from '../../utils/paymentMethods'

const longDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })

// keuntungan Pro dari batas paket di GET /billing/plans (null = tanpa batas)
const BENEFITS = [
  { key: 'activeChecklists', icon: ClipboardList, title: 'Checklist aktif', unit: 'checklist' },
  { key: 'membersPerChecklist', icon: Users, title: 'Anggota per checklist', unit: 'orang' },
  { key: 'templates', icon: LayoutTemplate, title: 'Template checklist pribadi', unit: 'template' },
  { key: 'photosPerEntry', icon: Images, title: 'Foto per entri logbook', unit: 'foto' },
  { key: 'offlineMaps', icon: MapIcon, title: 'Peta offline tersimpan', unit: 'peta' },
]
const amount = (v, unit) => (v == null ? 'Tanpa batas' : `${v} ${unit}`)

const FAQ = [
  ['Apakah Pro diperpanjang otomatis?', 'Tidak. Pro adalah pass sekali bayar. Saat masa aktifnya habis, akunmu kembali ke paket Free sampai kamu membeli lagi.'],
  ['Kalau aku sudah Pro lalu membeli lagi?', 'Masa baru ditambahkan setelah tanggal berakhir Pro-mu sekarang, jadi tidak ada hari yang hilang.'],
  ['Bagaimana cara bayarnya?', 'Pilih QRIS (semua e-wallet dan m-banking) atau Virtual Account bank. Kode bayarnya tampil di SummitsGo dan bisa dibuka lagi dari Pengaturan › Paket Pro selama belum kedaluwarsa.'],
  ['Kapan Pro mulai aktif?', 'Otomatis beberapa detik setelah pembayaran diterima, tanpa perlu mengirim bukti transfer.'],
]

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-paper">
      {FAQ.map(([q, a], i) => (
        <div key={q}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[13px] font-semibold md:text-sm"
          >
            {q}
            <ChevronDown size={17} className={`shrink-0 text-mute transition-transform duration-200 ${open === i ? 'rotate-180' : ''}`} />
          </button>
          {open === i && <p className="animate-expand px-4 pb-4 text-[12.5px] leading-relaxed text-mute md:text-[13px]">{a}</p>}
        </div>
      ))}
    </div>
  )
}

// Halaman Upgrade ke Pro: keuntungan, pilihan paket, dan pembayaran lewat Midtrans.
// Status Pro, pemakaian, dan riwayat pembayaran tetap di Pengaturan › Paket Pro.
// Paket Pro hanya untuk akun pengguna; Admin diarahkan ke Pengaturan
export default function UpgradePro() {
  const { role } = useAuth()
  if (role === 'admin') return <Navigate to="/settings" replace />
  return <UpgradeProPage />
}

function UpgradeProPage() {
  const { isLoggedIn, isPro, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, error, loading, reload } = useAsync(getPlans, [])
  const [params] = useSearchParams()
  const [picked, setPicked] = useState(() => params.get('plan'))
  const [method, setMethod] = useState('qris')
  const [busy, setBusy] = useState(false)
  // pembayaran yang belum selesai (mis. halaman bayar tertutup): ditawarkan untuk dilanjutkan
  const history = useAsync(() => (isLoggedIn ? getMyPayments() : Promise.resolve([])), [isLoggedIn])
  const unfinished = (history.data ?? []).find(
    (p) => p.status === 'pending' && p.source === 'gateway' && (!p.expiresAt || new Date(p.expiresAt) > new Date()),
  )
  const [buyError, setBuyError] = useState(null)

  const plans = data?.plans ?? []
  const monthly = plans.find((p) => p.days <= 31)
  const best = plans.reduce((a, p) => (a && a.days >= p.days ? a : p), null)
  const selected = plans.find((p) => p.id === picked) ?? best
  // hemat dibanding membeli paket terpendek berulang selama masa yang sama
  const saving = (p) => (monthly && p !== monthly ? Math.round((1 - p.price / ((monthly.price * p.days) / monthly.days)) * 100) : 0)
  const perMonth = (p) => Math.round((p.price / p.days) * 30)

  const buy = async () => {
    if (!isLoggedIn) {
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    setBusy(true)
    setBuyError(null)
    try {
      const { paymentId, redirectUrl } = await startPayment(selected.id, method)
      // redirectUrl terisi = backend memakai halaman Midtrans (Snap) sebagai cadangan, misalnya saat
      // akses Core API belum aktif di akun Midtrans; tagihannya tetap bisa dibuka ulang dari riwayat
      if (redirectUrl) window.location.assign(redirectUrl)
      else navigate(`/pay/${paymentId}`)
    } catch (err) {
      setBuyError(describeError(err, 'Pembayaran belum bisa dibuat. Coba lagi beberapa saat lagi.'))
      setBusy(false)
    }
  }

  const cta = selected && (
    <button
      type="button"
      onClick={buy}
      disabled={busy}
      className="relative w-full overflow-hidden rounded-2xl bg-pine px-5 py-3.5 font-heading text-[15px] font-bold text-white shadow-[0_10px_24px_rgba(31,58,46,.25)] disabled:opacity-70"
    >
      <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-linear-to-r from-transparent via-white/25 to-transparent" />
      {busy ? 'Membuat kode bayar...' : `${isPro ? 'Perpanjang' : 'Upgrade'} · ${formatPrice(selected.price)}`}
    </button>
  )

  return (
    <>
      <BackTopBar onBack={() => (window.history.length > 1 ? navigate(-1) : navigate('/profile'))} title="SummitsGo Pro" />
      <div className="mx-auto max-w-[1040px] px-5 pb-36 pt-4 md:px-0 md:pb-16 md:pt-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 hidden items-center gap-1.5 text-[13px] font-semibold text-mute hover:text-ink md:inline-flex"
        >
          <ArrowLeft size={15} />
          Kembali
        </button>

        {unfinished && (
          <Link
            to={`/pay/${unfinished.id}`}
            className="lift mb-4 flex animate-fade-up items-center gap-3 rounded-2xl border border-[#E9D9A8] bg-[#FBF5E4] px-4 py-3"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EBD3] text-[#7A5A1E]">
              <Clock size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[13px]">Ada pembayaran yang belum selesai</b>
              <span className="text-[11.5px] text-mute">
                {unfinished.label} · {methodLabel(unfinished.method)} · {formatPrice(unfinished.amount)}
              </span>
            </span>
            <span className="text-[12.5px] font-semibold text-[#7A5A1E]">Lanjutkan →</span>
          </Link>
        )}

        {/* hero */}
        <section
          onPointerMove={(e) => {
            // cahaya lembut mengikuti kursor (desktop); posisi lewat CSS variable, tanpa render ulang
            const r = e.currentTarget.getBoundingClientRect()
            e.currentTarget.style.setProperty('--gx', `${e.clientX - r.left}px`)
            e.currentTarget.style.setProperty('--gy', `${e.clientY - r.top}px`)
          }}
          className="group/hero relative animate-fade-up overflow-hidden rounded-[26px] bg-linear-to-br from-pine via-[#24473A] to-pine-deep px-5 py-7 text-white md:px-10 md:py-11"
        >
          <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 [background:radial-gradient(420px_circle_at_var(--gx,50%)_var(--gy,50%),rgba(166,220,138,.22),transparent_60%)] [@media(hover:hover)]:group-hover/hero:opacity-100" />
          <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-leaf/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 size-56 rounded-full bg-[#E9C46A]/15 blur-3xl" />
          <span className="relative inline-flex items-center gap-1.5 overflow-hidden rounded-full bg-[#F3EBD3] px-3 py-1 text-[11.5px] font-bold text-[#7A5A1E]">
            <span className="pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-shine bg-linear-to-r from-transparent via-white/70 to-transparent" />
            <Sparkles size={13} />
            SummitsGo Pro
          </span>
          <h1 className="relative mt-3 max-w-[560px] font-heading text-[26px] font-bold leading-tight md:text-[38px]">
            {isPro ? 'Terima kasih sudah jadi Pro' : 'Rencanakan pendakian tanpa batas'}
          </h1>
          <p className="relative mt-2 max-w-[520px] text-[13px] leading-relaxed text-[#C9DACE] md:text-[15px]">
            {isPro && user?.proUntil
              ? `Pro-mu aktif sampai ${longDate.format(new Date(user.proUntil))}. Perpanjang kapan saja, masa baru ditambahkan setelah tanggal itu.`
              : 'Checklist dan peta offline tanpa batas, rombongan lebih besar, dan lebih banyak foto di logbook. Sekali bayar, tanpa langganan otomatis.'}
          </p>
        </section>

        <div className="mt-6 md:grid md:grid-cols-[minmax(0,1fr)_380px] md:items-start md:gap-8">
          <div className="space-y-6">
            {/* keuntungan */}
            <section>
              <h2 className="mb-3 font-heading text-lg font-bold md:text-xl">Yang kamu dapat</h2>
              {loading && <div className="h-[260px] animate-pulse rounded-2xl bg-line" />}
              {error && (
                <div className="rounded-2xl border border-line bg-paper p-4 text-[12.5px] text-mute">
                  Gagal memuat detail paket.{' '}
                  <button type="button" onClick={reload} className="font-semibold text-leaf-deep">
                    Coba lagi
                  </button>
                </div>
              )}
              {data && (
                <div className="stagger grid gap-2.5 sm:grid-cols-2">
                  {BENEFITS.map(({ key, icon: Icon, title, unit }) => (
                    <div key={key} className="lift flex gap-3 rounded-2xl border border-line bg-paper p-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F0E1] text-pine">
                        <Icon size={19} />
                      </span>
                      <div className="min-w-0">
                        <b className="block text-[13px]">{title}</b>
                        <span className="text-[12.5px] font-semibold text-leaf-deep">{amount(data.limits.pro[key], unit)}</span>
                        <span className="block text-[11px] text-mute">Free: {amount(data.limits.free[key], unit)}</span>
                      </div>
                    </div>
                  ))}
                  <div className="lift flex gap-3 rounded-2xl border border-line bg-paper p-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EBD3] text-[#7A5A1E]">
                      <BadgeCheck size={19} />
                    </span>
                    <div className="min-w-0">
                      <b className="block text-[13px]">Lencana Pro</b>
                      <span className="text-[12px] leading-snug text-mute">Tampil di profilmu dan di entri logbook yang kamu bagikan.</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="reveal">
              <h2 className="mb-3 font-heading text-lg font-bold md:text-xl">Pertanyaan umum</h2>
              <Faq />
            </section>
          </div>

          {/* pilihan paket */}
          <aside className="mt-6 md:sticky md:top-[96px] md:mt-0">
            <div className="rounded-[22px] border border-line bg-paper p-4 md:p-5">
              <h2 className="font-heading text-lg font-bold">Pilih paket</h2>
              <p className="mb-3 text-[12px] text-mute">Sekali bayar, tanpa perpanjangan otomatis.</p>
              {loading && <div className="h-[170px] animate-pulse rounded-2xl bg-line" />}
              <div role="radiogroup" aria-label="Pilih paket Pro" className="space-y-2.5">
                {plans.map((p) => {
                  const on = selected?.id === p.id
                  const save = saving(p)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPicked(p.id)}
                      className={`relative flex w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left ${
                        on ? 'border-pine bg-[#F3F8F0] shadow-[0_6px_18px_rgba(31,58,46,.10)]' : 'border-line hover:border-[#BFD3B5]'
                      }`}
                    >
                      <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? 'border-pine bg-pine' : 'border-line'}`}>
                        {on && <Check size={12} strokeWidth={3} className="animate-pop-in text-white" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block text-[13.5px]">{p.label}</b>
                        <span className="text-[11.5px] text-mute">
                          {p.days >= 300 ? `≈ ${formatPrice(perMonth(p))} per bulan` : `${p.days} hari akses Pro`}
                        </span>
                      </span>
                      <b className="font-heading text-[15px]">{formatPrice(p.price)}</b>
                      {save > 0 && (
                        <span className="absolute -top-2.5 right-3 rounded-full bg-leaf px-2 py-0.5 text-[10.5px] font-bold text-pine-deep">Hemat {save}%</span>
                      )}
                    </button>
                  )
                })}
              </div>
              <h3 className="mb-2 mt-5 text-[13px] font-semibold">Metode bayar</h3>
              <div role="radiogroup" aria-label="Metode bayar" className="space-y-2">
                {PAYMENT_METHODS.filter((m) => m.id === 'qris').map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={method === m.id}
                    onClick={() => setMethod(m.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left ${
                      method === m.id ? 'border-pine bg-[#F3F8F0]' : 'border-line hover:border-[#BFD3B5]'
                    }`}
                  >
                    <PaymentLogo method="qris" className="h-9 w-[64px] rounded-xl" />
                    <span className="min-w-0 flex-1">
                      <b className="block text-[13px]">QRIS</b>
                      <span className="text-[11px] text-mute">{m.desc}</span>
                    </span>
                    <span className="rounded-full bg-leaf/25 px-2 py-0.5 text-[10px] font-bold text-pine-deep">Instan</span>
                  </button>
                ))}
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.filter((m) => m.id !== 'qris').map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={method === m.id}
                      aria-label={m.label}
                      title={m.label}
                      onClick={() => setMethod(m.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 ${
                        method === m.id ? 'border-pine bg-[#F3F8F0]' : 'border-line hover:border-[#BFD3B5]'
                      }`}
                    >
                      <PaymentLogo method={m.id} className="h-7 w-full border-0 bg-transparent" imgClassName="max-h-[70%]" />
                      <span className="text-[10px] text-mute">
                        {m.short} {m.id === 'mandiri_bill' ? 'Bill' : 'VA'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4 hidden md:block">{cta}</div>
              <ErrorNote note={buyError} className="mt-3" />
              <p className="mt-3 text-center text-[11px] text-mute">
                {isLoggedIn ? (
                  <>
                    Riwayat pembayaran ada di{' '}
                    <Link to="/settings/plan" className="font-semibold text-leaf-deep">
                      Pengaturan › Paket Pro
                    </Link>
                  </>
                ) : (
                  'Masuk dulu untuk melanjutkan pembayaran.'
                )}
              </p>
              <p className="mt-2 text-center text-[11px] leading-relaxed text-mute">
                Dengan membayar, kamu menyetujui{' '}
                <Link to="/terms" className="font-semibold text-leaf-deep">
                  Syarat &amp; Ketentuan
                </Link>{' '}
                dan{' '}
                <Link to="/refund-policy" className="font-semibold text-leaf-deep">
                  Kebijakan Refund
                </Link>
                .
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* tombol bayar menempel di bawah (mobile) */}
      {selected && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-stone/95 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
          {cta}
        </div>
      )}
    </>
  )
}

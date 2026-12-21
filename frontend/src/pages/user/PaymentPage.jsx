import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { QRCodeCanvas } from 'qrcode.react'
import confetti from 'canvas-confetti'
import { ArrowLeft, Check, ChevronDown, Clock, Copy, Download, ExternalLink, RefreshCw, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react'
import BackTopBar from '../../components/layout/BackTopBar'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ErrorNote from '../../components/ui/ErrorNote'
import { cancelMyPayment, getMyPayment } from '../../api/billing'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { copyText } from '../../utils/clipboard'
import { describeError } from '../../utils/errors'
import { formatPrice } from '../../utils/mountainDetail'
import PaymentLogo from '../../components/ui/PaymentLogo'
import { methodLabel, methodOf, paymentSteps } from '../../utils/paymentMethods'

const POLL_MS = 5000
const longDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })

// sisa waktu "29:41" atau "23 j 10 m"; null bila tidak ada batas
function useCountdown(expiresAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [expiresAt])
  if (!expiresAt) return null
  const left = Math.max(0, new Date(expiresAt).getTime() - now)
  const s = Math.floor(left / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const text = h > 0 ? `${h} j ${m} m` : `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return { left, text, urgent: left < 5 * 60 * 1000 }
}

function CopyButton({ value, label }) {
  const toast = useToast()
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value))
      setDone(true)
      toast.success(`${label} disalin`)
      setTimeout(() => setDone(false), 1600)
    } catch {
      toast.error('Gagal menyalin. Salin manual, ya.')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-paper px-3 py-2 text-[12px] font-semibold text-pine hover:border-[#BFD3B5]"
    >
      {done ? <Check size={14} className="animate-pop-in" /> : <Copy size={14} />}
      {done ? 'Disalin' : 'Salin'}
    </button>
  )
}

const BankMark = ({ method }) => <PaymentLogo method={method} className="h-9 w-[70px]" />

function QrBlock({ instructions, orderId, sandbox }) {
  const canvasRef = useRef(null)
  const download = () => {
    const url = canvasRef.current?.toDataURL('image/png')
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `QRIS-${orderId}.png`
    a.click()
  }
  return (
    <div className="flex flex-col items-center">
      <div className="relative rounded-[22px] bg-white p-4 shadow-[0_10px_30px_rgba(20,40,34,.12)]">
        {/* sudut bingkai pemindai */}
        {['left-1.5 top-1.5 border-l-[3px] border-t-[3px] rounded-tl-xl', 'right-1.5 top-1.5 border-r-[3px] border-t-[3px] rounded-tr-xl', 'bottom-1.5 left-1.5 border-b-[3px] border-l-[3px] rounded-bl-xl', 'bottom-1.5 right-1.5 border-b-[3px] border-r-[3px] rounded-br-xl'].map((c) => (
          <span key={c} className={`absolute size-6 border-leaf ${c}`} />
        ))}
        <div className="relative overflow-hidden rounded-lg">
          {instructions.qrString ? (
            <QRCodeCanvas ref={canvasRef} value={instructions.qrString} size={232} level="M" marginSize={1} className="block size-[212px] md:size-[232px]" />
          ) : (
            <img src={instructions.qrUrl} alt="Kode QRIS" className="block size-[212px] md:size-[232px]" />
          )}
          <span className="pointer-events-none absolute inset-x-0 top-0 h-10 animate-scan bg-linear-to-b from-transparent via-leaf/25 to-transparent" />
        </div>
      </div>
      <span className="mt-3 rounded-full bg-[#EFF4EB] px-3 py-1 text-[11.5px] font-semibold text-pine">
        {sandbox ? 'QRIS · mode uji (sandbox)' : 'QRIS · semua e-wallet & m-banking'}
      </span>
      {instructions.qrString && (
        <button type="button" onClick={download} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-leaf-deep hover:text-pine">
          <Download size={15} /> Simpan gambar QR
        </button>
      )}
    </div>
  )
}

function NumberBlock({ title, value, label }) {
  return (
    <div className="rounded-2xl border border-line bg-stone/60 p-3.5">
      <span className="text-[11.5px] text-mute">{title}</span>
      <div className="mt-1 flex items-center justify-between gap-3">
        <b className="min-w-0 break-all font-mono text-[18px] tracking-wide md:text-[22px] md:tracking-wider">{String(value).replace(/(.{4})(?=.)/g, '$1 ')}</b>
        <CopyButton value={value} label={label} />
      </div>
    </div>
  )
}

function Steps({ instructions }) {
  const groups = paymentSteps(instructions)
  const [open, setOpen] = useState(0)
  if (groups.length === 0) return null
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-paper">
      {groups.map((g, i) => (
        <div key={g.title}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13px] font-semibold"
          >
            Cara bayar · {g.title}
            <ChevronDown size={16} className={`shrink-0 text-mute transition-transform duration-200 ${open === i ? 'rotate-180' : ''}`} />
          </button>
          {open === i && (
            <ol className="animate-expand space-y-2 px-4 pb-4">
              {g.steps.map((s, n) => (
                <li key={s} className="flex gap-2.5 text-[12.5px] leading-relaxed text-mute">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#E7F0E1] text-[10.5px] font-bold text-pine">{n + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  )
}

const SIMULATOR_URL = 'https://simulator.sandbox.midtrans.com/'

// Midtrans mode sandbox: tagihan uji tidak bisa dibayar dengan aplikasi bank atau e-wallet sungguhan,
// hanya lewat simulator Midtrans. Ditampilkan selama backend memakai sandbox (payment.sandbox).
function SandboxHelp({ instructions }) {
  const toast = useToast()
  const qrUrl = instructions.type === 'qris' ? instructions.qrUrl : null
  // browser bisa menolak akses clipboard: URL lalu ditampilkan supaya bisa disalin manual
  const [showUrl, setShowUrl] = useState(false)
  const copyQrUrl = async () => {
    if (await copyText(qrUrl)) {
      toast.success('URL QR disalin. Tempel di simulator Midtrans menu QRIS.')
      return
    }
    setShowUrl(true)
    toast.error('Browser menolak menyalin otomatis. Salin URL yang ditampilkan.')
  }
  const steps =
    instructions.type === 'qris'
      ? ['Salin URL QR dengan tombol di bawah.', 'Buka simulator Midtrans, pilih menu QRIS.', 'Tempel URL QR, lalu klik Scan QR dan Pay.']
      : instructions.type === 'bill'
        ? ['Buka simulator Midtrans, pilih Mandiri Bill.', 'Masukkan kode perusahaan dan kode bayar di atas, lalu bayar.']
        : ['Buka simulator Midtrans, pilih Virtual Account bank yang sama.', 'Masukkan nomor VA di atas, lalu bayar.']

  return (
    <div className="mt-3 rounded-2xl border border-[#D5DEEA] bg-[#EEF2F7] p-3.5 text-[#3D4B63]">
      <b className="block text-[12.5px]">Mode uji (sandbox)</b>
      <p className="mt-0.5 text-[11.5px] leading-relaxed">
        Tagihan ini tidak bisa dibayar dengan aplikasi bank atau e-wallet sungguhan. Bayar lewat simulator Midtrans:
      </p>
      <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-[11.5px] leading-relaxed">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {qrUrl && (
          <button
            type="button"
            onClick={copyQrUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3D4B63] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#2E3A4E]"
          >
            <Copy size={14} /> Salin URL QR untuk simulator
          </button>
        )}
        <a
          href={SIMULATOR_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C3CEDD] bg-white px-3 py-2 text-[12px] font-semibold hover:border-[#3D4B63]"
        >
          Buka simulator Midtrans <ExternalLink size={14} />
        </a>
      </div>
      {qrUrl && showUrl && (
        <input
          readOnly
          value={qrUrl}
          aria-label="URL QR untuk simulator"
          onFocus={(e) => e.target.select()}
          autoFocus
          className="mt-2.5 w-full rounded-xl border border-[#C3CEDD] bg-white px-3 py-2 font-mono text-[11px] text-ink outline-none focus:border-[#3D4B63]"
        />
      )}
    </div>
  )
}

function PendingView({ payment, onCheck, checking, onCancel }) {
  const countdown = useCountdown(payment.expiresAt)
  const ins = payment.instructions
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-pine">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-leaf opacity-70" />
            <span className="relative inline-flex size-2.5 rounded-full bg-leaf-deep" />
          </span>
          Menunggu pembayaran
        </span>
        {countdown && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold tabular-nums ${
              countdown.urgent ? 'bg-warnbg text-warn' : 'bg-[#F3EBD3] text-[#7A5A1E]'
            }`}
          >
            <Clock size={13} /> {countdown.text}
          </span>
        )}
      </div>

      <div className="mt-5">
        {ins?.type === 'qris' && <QrBlock instructions={ins} orderId={payment.orderId} sandbox={payment.sandbox} />}
        {ins?.type === 'va' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <BankMark method={payment.method} />
              <div>
                <b className="block text-[13.5px]">{methodOf(payment.method)?.label ?? 'Virtual Account'}</b>
                <span className="text-[11.5px] text-mute">Dicek otomatis, tanpa upload bukti transfer</span>
              </div>
            </div>
            <NumberBlock title="Nomor Virtual Account" value={ins.vaNumber} label="Nomor VA" />
          </div>
        )}
        {ins?.type === 'bill' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <BankMark method="mandiri_bill" />
              <b className="text-[13.5px]">Mandiri Bill Payment</b>
            </div>
            <NumberBlock title="Kode perusahaan" value={ins.billerCode} label="Kode perusahaan" />
            <NumberBlock title="Kode bayar" value={ins.billKey} label="Kode bayar" />
          </div>
        )}
        {ins?.type === 'snap' && (
          <div className="rounded-2xl border border-line bg-stone/60 p-4 text-center">
            <p className="text-[12.5px] text-mute">Pembayaran ini dibuat lewat halaman Midtrans. Lanjutkan di sana selama belum kedaluwarsa.</p>
            <button
              type="button"
              onClick={() => window.location.assign(ins.redirectUrl)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-pine px-4 py-2.5 text-[12.5px] font-semibold text-white"
            >
              Lanjutkan di Midtrans <ExternalLink size={14} />
            </button>
          </div>
        )}
      </div>

      {ins && ins.type !== 'snap' && (
        <div className="mt-5">
          <Steps instructions={ins} />
        </div>
      )}

      {payment.sandbox && ins && ins.type !== 'snap' && <SandboxHelp instructions={ins} />}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onCheck}
          disabled={checking}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-pine px-4 py-3 text-[13px] font-semibold text-white disabled:opacity-70"
        >
          <RefreshCw size={15} className={checking ? 'animate-spin' : ''} />
          {checking ? 'Memeriksa...' : 'Saya sudah bayar, cek status'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper px-4 py-3 text-[13px] font-semibold text-mute hover:text-warn"
        >
          <X size={15} /> Batalkan / ganti metode
        </button>
      </div>
    </>
  )
}

// confetti kecil, hanya saat pembayaran baru saja lunas (bukan saat membuka ulang pembayaran lama)
function celebrate() {
  const base = { disableForReducedMotion: true, colors: ['#7FB069', '#A6DC8A', '#F3D98B', '#1F3A2E', '#FFFFFF'], ticks: 180, scalar: 0.9 }
  confetti({ ...base, particleCount: 70, spread: 75, startVelocity: 38, origin: { x: 0.5, y: 0.35 } })
  setTimeout(() => confetti({ ...base, particleCount: 40, angle: 60, spread: 55, origin: { x: 0, y: 0.6 } }), 180)
  setTimeout(() => confetti({ ...base, particleCount: 40, angle: 120, spread: 55, origin: { x: 1, y: 0.6 } }), 180)
}

function PaidView({ payment, fresh }) {
  useEffect(() => {
    if (fresh) celebrate()
  }, [fresh])
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className="relative flex size-20 items-center justify-center">
        <span className="absolute inset-0 animate-ripple rounded-full bg-leaf/40" />
        <span className="relative flex size-20 animate-pop-in items-center justify-center rounded-full bg-leaf text-pine-deep shadow-[0_10px_30px_rgba(127,176,105,.45)]">
          <Check size={40} strokeWidth={3} />
        </span>
      </span>
      <h2 className="mt-5 font-heading text-[22px] font-bold">Pembayaran berhasil</h2>
      <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-mute">
        {payment.periodEnd ? `Pro-mu aktif sampai ${longDate.format(new Date(payment.periodEnd))}. Selamat mendaki!` : 'Pro-mu sudah aktif. Selamat mendaki!'}
      </p>
      <div className="mt-5 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Link to="/settings/plan" className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-pine px-5 py-3 text-[13px] font-semibold text-white">
          <Sparkles size={15} /> Lihat Paket Pro
        </Link>
        <Link to="/" className="inline-flex items-center justify-center rounded-2xl border border-line bg-paper px-5 py-3 text-[13px] font-semibold">
          Ke Beranda
        </Link>
      </div>
    </div>
  )
}

const ENDED = {
  expired: { title: 'Waktu pembayaran habis', text: 'Kode bayar ini sudah tidak berlaku. Buat pembayaran baru kapan saja, harganya tetap sama.' },
  failed: { title: 'Pembayaran tidak selesai', text: 'Pembayaran ini dibatalkan atau ditolak. Tidak ada dana yang ditarik.' },
  revoked: { title: 'Pembayaran dicabut', text: 'Hubungi admin bila ada pertanyaan.' },
}

function EndedView({ payment }) {
  const info = ENDED[payment.status] ?? ENDED.failed
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className="flex size-16 animate-pop-in items-center justify-center rounded-full bg-[#F1ECE4] text-mute">
        <XCircle size={32} />
      </span>
      <h2 className="mt-4 font-heading text-xl font-bold">{info.title}</h2>
      <p className="mt-1 max-w-[340px] text-[13px] leading-relaxed text-mute">
        {payment.reason === 'Dibatalkan pengguna' ? 'Kamu membatalkan pembayaran ini. Tidak ada dana yang ditarik.' : info.text}
      </p>
      <Link
        to={`/pro?plan=${payment.plan}`}
        className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-pine px-5 py-3 text-[13px] font-semibold text-white"
      >
        Buat pembayaran baru
      </Link>
    </div>
  )
}

// Halaman bayar SummitsGo: kode QRIS / nomor VA dari Midtrans Core API, bisa dibuka ulang dari riwayat
// pembayaran selama belum kedaluwarsa. Status ditanyakan berkala; server ikut mencocokkan ke Midtrans.
export default function PaymentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { refreshPlan, isLoggedIn } = useAuth()
  const location = useLocation()
  const toast = useToast()
  const [payment, setPayment] = useState(null)
  const [error, setError] = useState(null)
  const [checking, setChecking] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState(null)
  const wasPending = useRef(false)
  // status terakhir yang dimuat; berubah pending → paid saat halaman terbuka = baru saja lunas (confetti)
  const lastStatus = useRef(null)
  const [justPaid, setJustPaid] = useState(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    try {
      const next = await getMyPayment(id, { silent })
      if (lastStatus.current === 'pending' && next.status === 'paid') setJustPaid(true)
      lastStatus.current = next.status
      setPayment(next)
      setError(null)
      return next
    } catch (err) {
      setError(describeError(err, 'Pembayaran tidak bisa dimuat.'))
      return null
    }
  }, [id])

  // muat pertama; pembaruan berikutnya lewat load() (tanya berkala dan tombol cek status)
  useEffect(() => {
    if (!isLoggedIn) return undefined
    let cancelled = false
    getMyPayment(id)
      .then((next) => {
        if (cancelled) return
        lastStatus.current = next.status
        setPayment(next)
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err, 'Pembayaran tidak bisa dimuat.'))
      })
    return () => {
      cancelled = true
    }
  }, [id, isLoggedIn])

  const pending = payment?.status === 'pending'

  // tanya status berkala selama menunggu dan tab sedang dilihat
  useEffect(() => {
    if (!pending) return undefined
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') load({ silent: true })
    }, POLL_MS)
    return () => clearInterval(t)
  }, [pending, load])

  // begitu berubah dari menunggu ke lunas: status Pro di aplikasi ikut diperbarui
  useEffect(() => {
    if (pending) wasPending.current = true
    else if (payment?.status === 'paid' && wasPending.current) refreshPlan()
  }, [pending, payment?.status, refreshPlan])

  const check = async () => {
    setChecking(true)
    const next = await load()
    setChecking(false)
    if (next?.status === 'pending') toast.success('Belum ada pembayaran masuk. Kami cek terus otomatis.')
  }

  const cancel = async () => {
    setCancelling(true)
    setCancelError(null)
    try {
      setPayment(await cancelMyPayment(id))
      setConfirmCancel(false)
    } catch (err) {
      setCancelError(describeError(err, 'Pembayaran belum bisa dibatalkan.'))
      load()
    } finally {
      setCancelling(false)
    }
  }

  if (!isLoggedIn) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/settings/plan'))

  return (
    <>
      <BackTopBar onBack={back} title="Pembayaran" />
      <div className="mx-auto max-w-[520px] px-5 pb-16 pt-4 md:pt-8">
        <button type="button" onClick={back} className="mb-4 hidden items-center gap-1.5 text-[13px] font-semibold text-mute hover:text-ink md:inline-flex">
          <ArrowLeft size={15} /> Kembali
        </button>

        {!payment && !error && <div className="h-[520px] animate-pulse rounded-[26px] bg-line" />}
        {!payment && error && (
          <div className="rounded-[22px] border border-line bg-paper p-6 text-center">
            <p className="text-[13px] text-mute">{error.text}</p>
            <button type="button" onClick={load} className="mt-3 text-[13px] font-semibold text-leaf-deep">
              Coba lagi
            </button>
          </div>
        )}

        {payment && (
          <div className="animate-fade-up overflow-hidden rounded-[26px] border border-line bg-paper shadow-[0_14px_40px_rgba(20,40,34,.08)]">
            {/* ringkasan tagihan */}
            <div className="relative overflow-hidden bg-linear-to-br from-pine via-[#24473A] to-pine-deep px-5 py-5 text-white md:px-6">
              <div className="pointer-events-none absolute -right-10 -top-14 size-44 rounded-full bg-leaf/25 blur-3xl" />
              <span className="relative text-[11.5px] text-[#C9DACE]">SummitsGo · {payment.label}</span>
              <b className="relative mt-0.5 block font-heading text-[30px] leading-tight">{formatPrice(payment.amount)}</b>
              <div className="relative mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#C9DACE]">
                <span>{methodLabel(payment.method)}</span>
                <span>Order {payment.orderId}</span>
                {payment.expiresAt && pending && <span>Batas {dateTime.format(new Date(payment.expiresAt))}</span>}
              </div>
            </div>

            <div className="px-5 py-5 md:px-6">
              {pending && <PendingView payment={payment} onCheck={check} checking={checking} onCancel={() => setConfirmCancel(true)} />}
              {payment.status === 'paid' && <PaidView payment={payment} fresh={justPaid} />}
              {!pending && payment.status !== 'paid' && <EndedView payment={payment} />}
            </div>
          </div>
        )}

        {payment && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-mute">
            <ShieldCheck size={14} /> Pembayaran diproses aman oleh Midtrans
          </p>
        )}
      </div>

      {confirmCancel && (
        <ConfirmDialog
          icon={X}
          title="Batalkan pembayaran ini?"
          confirmLabel="Ya, batalkan"
          cancelLabel="Tidak"
          busyLabel="Membatalkan..."
          busy={cancelling}
          danger
          onConfirm={cancel}
          onCancel={() => {
            setConfirmCancel(false)
            setCancelError(null)
          }}
        >
          Kode bayar ini tidak bisa dipakai lagi. Kamu bisa langsung membuat pembayaran baru dengan metode lain.
          <ErrorNote note={cancelError} className="mt-3" />
        </ConfirmDialog>
      )}
    </>
  )
}

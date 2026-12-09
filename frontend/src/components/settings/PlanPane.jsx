import { useEffect, useState } from 'react'
import { Check, Clock, Info, Sparkles } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../ui/Badge'
import { SettingRow, SettingsCard } from './SettingsParts'
import { getMyPayments, getPlans } from '../../api/billing'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { formatPrice } from '../../utils/mountainDetail'
import { methodLabel } from '../../utils/paymentMethods'
import { getSavedMaps } from '../../utils/savedMaps'

const longDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const formatDate = (iso) => (iso ? longDate.format(new Date(iso)) : '–')

// baris tabel Free vs Pro; angka diambil dari GET /billing/plans (null = tanpa batas)
const LIMIT_ROWS = [
  { key: 'activeChecklists', label: 'Checklist aktif' },
  { key: 'membersPerChecklist', label: 'Anggota per checklist' },
  { key: 'templates', label: 'Template checklist' },
  { key: 'photosPerEntry', label: 'Foto per entri logbook' },
  { key: 'offlineMaps', label: 'Peta offline' },
]
const limitText = (value) => (value == null ? 'Tanpa batas' : value)

const PAYMENT_STATUS = {
  pending: { label: 'Menunggu', variant: 'gold' },
  paid: { label: 'Berhasil', variant: 'ok' },
  failed: { label: 'Gagal', variant: 'warn' },
  expired: { label: 'Kedaluwarsa', variant: 'muted' },
  revoked: { label: 'Dicabut Admin', variant: 'warn' },
}

// peta offline tersimpan di perangkat, jadi dihitung di sini (backend tidak tahu jumlahnya)
const FREE_OFFLINE_MAPS = 3

function StatusCard({ isPro, plan }) {
  const usage = plan?.usage
  const maps = { used: getSavedMaps().length, limit: isPro ? null : FREE_OFFLINE_MAPS }
  const rows = [
    ['Checklist aktif yang kamu pimpin', usage?.activeChecklists],
    ['Template checklist', usage?.templates],
    ['Peta offline di perangkat ini', maps],
  ]
  const over = (u) => u && u.limit != null && u.used > u.limit
  const full = (u) => u && u.limit != null && u.used >= u.limit
  const anyOver = rows.some(([, u]) => over(u))
  const usageText = (u) => (u ? (u.limit == null ? `${u.used} · tanpa batas` : `${u.used} dari ${u.limit}`) : '–')

  return (
    <SettingsCard title="Paket Saya">
      <SettingRow
        title={isPro ? 'Pro' : 'Free'}
        desc={isPro ? `Aktif sampai ${formatDate(plan?.proUntil)}` : 'Paket gratis dengan batas pemakaian.'}
      />
      {rows.map(([title, u]) => (
        <SettingRow key={title} title={title}>
          <span className={full(u) ? 'font-semibold text-warn' : 'text-mute'}>{usageText(u)}</span>
        </SettingRow>
      ))}
      <div
        className={`mt-3 flex items-start gap-2 rounded-[14px] px-3.5 py-3 text-[11.5px] leading-normal md:text-[12.5px] ${
          anyOver ? 'bg-warnbg text-warn' : 'bg-[#EFF4EB] text-[#2E4A38]'
        }`}
      >
        <Info size={15} className="mt-px shrink-0" />
        <span>
          {isPro
            ? 'Bila Pro berakhir, semua checklist, template, foto, dan peta yang sudah kamu buat tetap tersimpan dan bisa dipakai. Hanya penambahan baru yang mengikuti batas paket Free.'
            : anyOver
              ? 'Sebagian data melebihi batas paket Free karena dibuat saat Pro. Semuanya tetap tersimpan dan bisa dipakai; untuk menambah yang baru, hapus dulu sampai di bawah batas atau perpanjang Pro.'
              : 'Data yang dibuat saat Pro tidak pernah dihapus otomatis. Bila jumlahnya melebihi batas Free, kamu hanya perlu menghapus sebagian sebelum menambah yang baru.'}
        </span>
      </div>
      <Link
        to="/pro"
        className="mt-3 flex items-center justify-between gap-3 rounded-[14px] bg-linear-to-r from-pine to-[#2C5442] px-3.5 py-3 text-white"
      >
        <span className="flex items-center gap-2 text-[12.5px] font-semibold md:text-[13px]">
          <Sparkles size={15} className="text-[#F3D98B]" />
          {isPro ? 'Lihat keuntungan Pro' : 'Lihat semua keuntungan Pro'}
        </span>
        <span className="text-[12px] text-[#C9DACE]">→</span>
      </Link>
    </SettingsCard>
  )
}

function CompareCard({ limits }) {
  return (
    <SettingsCard title="Free vs Pro" desc="Batas yang diperiksa server untuk setiap paket.">
      <table className="mt-2 w-full text-left text-[12.5px] md:text-[13px]">
        <thead>
          <tr className="text-[11px] text-mute">
            <th className="py-2 font-semibold">Fitur</th>
            <th className="py-2 text-center font-semibold">Free</th>
            <th className="py-2 text-center font-semibold">Pro</th>
          </tr>
        </thead>
        <tbody>
          {LIMIT_ROWS.map(({ key, label }) => (
            <tr key={key} className="border-t border-line">
              <td className="py-2.5">{label}</td>
              <td className="py-2.5 text-center text-mute">{limitText(limits.free[key])}</td>
              <td className="py-2.5 text-center font-semibold">{limitText(limits.pro[key])}</td>
            </tr>
          ))}
          <tr className="border-t border-line">
            <td className="py-2.5">Lencana Pro di profil publik</td>
            <td className="py-2.5 text-center text-mute">–</td>
            <td className="py-2.5 text-center text-leaf-deep">
              <Check size={15} className="mx-auto" aria-label="Ya" />
            </td>
          </tr>
        </tbody>
      </table>
    </SettingsCard>
  )
}

function BuyCard({ plans, isPro }) {
  return (
    <SettingsCard
      title={isPro ? 'Perpanjang Pro' : 'Upgrade ke Pro'}
      desc={
        isPro
          ? 'Sekali bayar, tanpa perpanjangan otomatis. Masa baru ditambahkan setelah tanggal berakhir Pro-mu sekarang.'
          : 'Sekali bayar lewat QRIS atau Virtual Account, tanpa perpanjangan otomatis.'
      }
    >
      <div className="mt-3 grid gap-2.5 md:grid-cols-2">
        {plans.map((p) => (
          <div key={p.id} className="flex flex-col rounded-[14px] border border-line p-3.5 md:p-4">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Sparkles size={14} className="text-[#7A5A1E]" />
              {p.label}
            </span>
            <b className="mt-1 font-heading text-lg md:text-xl">{formatPrice(p.price)}</b>
            <span className="text-[11px] text-mute">{p.days} hari</span>
            <Link to={`/pro?plan=${p.id}`} className="mt-3 rounded-xl bg-pine py-2.5 text-center text-[12.5px] font-semibold text-white">
              {isPro ? 'Perpanjang' : 'Pilih'}
            </Link>
          </div>
        ))}
      </div>
    </SettingsCard>
  )
}

function HistoryCard({ payments }) {
  return (
    <SettingsCard title="Riwayat Pembayaran">
      {payments.length === 0 ? (
        <p className="mt-1 text-xs text-mute md:text-[13px]">Belum ada pembayaran.</p>
      ) : (
        <ul className="mt-1">
          {payments.map((p) => {
            const status = PAYMENT_STATUS[p.status] ?? { label: p.status, variant: 'muted' }
            const fromAdmin = p.source === 'admin'
            return (
              <li key={p.id} className="border-t border-line py-3 first:border-t-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold">
                      {p.status === 'revoked' ? 'Pro dicabut' : p.label}
                      {fromAdmin && p.status !== 'revoked' && ' · dari Admin'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-mute">
                      {formatDate(p.createdAt)}
                      {!fromAdmin && ` · ${methodLabel(p.method)}`}
                      {p.status === 'paid' && p.periodEnd && ` · berlaku sampai ${formatDate(p.periodEnd)}`}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-mute">{p.orderId}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[12.5px] font-semibold">{fromAdmin ? '–' : formatPrice(p.amount)}</span>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                </div>
                {p.status === 'pending' && !fromAdmin && (
                  <Link
                    to={`/pay/${p.id}`}
                    className="mt-2.5 flex items-center justify-between rounded-xl bg-[#FBF5E4] px-3 py-2 text-[12px] font-semibold text-[#7A5A1E] hover:bg-[#F6EDD2]"
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock size={14} />
                      {p.expiresAt ? `Bayar sebelum ${dateTime.format(new Date(p.expiresAt))}` : 'Belum dibayar'}
                    </span>
                    Lanjutkan bayar →
                  </Link>
                )}
                {p.status === 'paid' && !fromAdmin && p.method && (
                  <Link to={`/pay/${p.id}`} className="mt-1 inline-block text-[11.5px] font-semibold text-leaf-deep">
                    Lihat detail
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </SettingsCard>
  )
}

// Midtrans mengembalikan pengguna ke /settings/plan?order_id=...&transaction_status=...
// Status di URL hanya dipakai untuk pesan; status Pro tetap dibaca dari backend (diubah lewat webhook).
function ReturnNote({ status }) {
  if (!status) return null
  const failed = ['deny', 'cancel', 'expire', 'failure'].includes(status)
  const text = failed
    ? 'Pembayaran tidak selesai. Kamu bisa mencoba lagi kapan saja.'
    : 'Pembayaran sedang diproses. Status Pro diperbarui otomatis setelah Midtrans mengonfirmasi; muat ulang halaman ini bila belum berubah.'
  return (
    <div
      role="status"
      className={`mb-3.5 flex items-start gap-2 rounded-[14px] px-3.5 py-3 text-xs leading-normal md:text-[13px] ${
        failed ? 'bg-warnbg text-warn' : 'bg-[#EFF4EB] text-[#2E4A38]'
      }`}
    >
      <Info size={15} className="mt-px shrink-0" />
      {text}
    </div>
  )
}

export default function PlanPane() {
  const { isPro, refreshPlan } = useAuth()
  const [params] = useSearchParams()
  const [myPlan, setMyPlan] = useState(null)
  const catalog = useAsync(getPlans, [])
  const payments = useAsync(getMyPayments, [])

  // status Pro dan pemakaian dibaca ulang setiap halaman ini dibuka (termasuk sepulang dari Midtrans)
  useEffect(() => {
    refreshPlan().then((plan) => plan && setMyPlan(plan))
  }, [refreshPlan])

  return (
    <>
      <ReturnNote status={params.get('transaction_status')} />
      <StatusCard isPro={isPro} plan={myPlan} />

      {catalog.loading && <div className="mb-3.5 h-[180px] animate-pulse rounded-[18px] bg-line" />}
      {catalog.error && (
        <SettingsCard>
          <p className="text-xs text-mute">
            Gagal memuat daftar paket.{' '}
            <button type="button" onClick={catalog.reload} className="font-semibold text-leaf-deep">
              Coba lagi
            </button>
          </p>
        </SettingsCard>
      )}
      {catalog.data && (
        <>
          <BuyCard plans={catalog.data.plans} isPro={isPro} />
          <CompareCard limits={catalog.data.limits} />
        </>
      )}

      {payments.data && <HistoryCard payments={payments.data} />}
      {payments.error && (
        <SettingsCard title="Riwayat Pembayaran">
          <p className="text-xs text-mute">
            Gagal memuat riwayat.{' '}
            <button type="button" onClick={payments.reload} className="font-semibold text-leaf-deep">
              Coba lagi
            </button>
          </p>
        </SettingsCard>
      )}
    </>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, Info, LoaderCircle, RefreshCw, UserRound } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import { syncAdminPayment } from '../../../api/admin'
import { useToast } from '../../../context/ToastContext'
import { dayLabel, formatRupiah } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'
import { methodLabel } from '../../../utils/paymentMethods'

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const at = (iso) => (iso ? dateTime.format(new Date(iso)) : '–')

const STATUS_TEXT = { paid: 'Berhasil', pending: 'Menunggu', failed: 'Gagal', expired: 'Kedaluwarsa', revoked: 'Dicabut Admin' }

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line py-2.5 text-[12.5px] first:border-t-0">
      <span className="shrink-0 text-mute">{label}</span>
      <span className="min-w-0 break-all text-right font-semibold">{children}</span>
    </div>
  )
}

// Detail satu transaksi. Pembayaran Midtrans yang masih menunggu bisa dicocokkan ke Midtrans
// (untuk pembayaran yang "nyangkut" karena webhook tidak sampai). onSynced(item) mengganti baris di daftar.
export default function PaymentSheet({ payment: p, onClose, onSynced }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)
  const gateway = p.source !== 'admin'
  const canSync = gateway && p.status === 'pending'

  const sync = async () => {
    setBusy(true)
    setNote(null)
    try {
      const res = await syncAdminPayment(p.id)
      onSynced(res)
      if (res.status === 'paid') toast.success(`Lunas di Midtrans. Pro @${res.user?.username ?? ''} sudah aktif.`)
      else if (res.changed) toast.success(`Status diperbarui: ${STATUS_TEXT[res.status] ?? res.status}`)
      else setNote('Midtrans masih mencatat transaksi ini belum dibayar.')
    } catch (err) {
      setNote(errorText(err, 'Gagal menghubungi Midtrans. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet
      open
      modal
      onClose={busy ? () => {} : onClose}
      title="Detail pembayaran"
      footer={
        <div className="flex gap-2">
          {p.user && (
            <Link
              to={`/admin/users/${p.user.id}`}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper py-3 text-[13px] font-semibold"
            >
              <UserRound size={15} /> Buka pengguna
            </Link>
          )}
          {canSync && (
            <button
              type="button"
              onClick={sync}
              disabled={busy}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-pine py-3 text-[13px] font-semibold text-white disabled:opacity-70"
            >
              {busy ? <LoaderCircle size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              {busy ? 'Memeriksa' : 'Cek status ke Midtrans'}
            </button>
          )}
        </div>
      }
    >
      <div className="pb-2">
        <div className="mb-3 rounded-2xl bg-stone px-4 py-3">
          <span className="text-[11.5px] text-mute">{p.status === 'revoked' ? 'Pencabutan Pro' : p.label}</span>
          <b className="block font-heading text-2xl">{p.source === 'admin' ? 'Rp0' : formatRupiah(p.amount)}</b>
          <span className="text-[11.5px] font-semibold">{STATUS_TEXT[p.status] ?? p.status}</span>
        </div>

        <Row label="Pengguna">{p.user ? `${p.user.name} (@${p.user.username})` : 'Pengguna dihapus'}</Row>
        <Row label="Sumber">{gateway ? `Midtrans · ${methodLabel(p.method)}` : 'Admin'}</Row>
        <Row label="Order ID">{p.orderId}</Row>
        <Row label="Dibuat">{at(p.createdAt)}</Row>
        {p.status === 'pending' && p.expiresAt && <Row label="Batas bayar">{at(p.expiresAt)}</Row>}
        {p.paidAt && <Row label="Dibayar">{at(p.paidAt)}</Row>}
        {p.periodEnd && <Row label={p.status === 'revoked' ? 'Sisa masa yang dibatalkan' : 'Pro berlaku sampai'}>{dayLabel(p.periodEnd)}</Row>}
        {p.reason && <Row label="Alasan">{p.reason}</Row>}
        {gateway && <Row label="Terakhir dicek ke Midtrans">{at(p.checkedAt)}</Row>}

        {note && (
          <p className="mt-3 flex gap-2 rounded-xl bg-[#EEF1EC] px-3 py-2.5 text-[12.5px] leading-normal text-[#3A4640]">
            <Info size={15} className="mt-0.5 shrink-0" />
            {note}
          </p>
        )}
        {canSync && (
          <p className="mt-3 flex gap-2 rounded-xl border border-line px-3 py-2.5 text-[12px] leading-normal text-mute">
            <CircleCheck size={15} className="mt-0.5 shrink-0 text-leaf-deep" />
            <span>
              Pengguna bilang sudah bayar tapi masih &quot;Menunggu&quot;? Cek status ke Midtrans: bila lunas, Pro langsung aktif. Bila Midtrans tidak
              mencatat pembayarannya tapi pengguna punya bukti, beri Pro manual dari halaman pengguna.
            </span>
          </p>
        )}
      </div>
    </BottomSheet>
  )
}

import { useState } from 'react'
import { Ban, CircleAlert, Megaphone } from 'lucide-react'
import PanelFrame from '../PanelFrame'
import { btn } from '../buttonStyles'
import StateCard, { RetryButton } from '../StateCard'
import ReadBar from './ReadBar'
import ConfirmDialog from '../../ui/ConfirmDialog'
import { useToast } from '../../../context/ToastContext'
import { useAsync } from '../../../hooks/useAsync'
import { getAnnouncement, withdrawAnnouncement } from '../../../api/admin'
import { dayLabel, formatNumber } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'
import { linkLabel, readPercent, wibTime } from './announcementFormat'

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-3.5 border-t border-line py-2.5 text-[12.5px] first:border-t-0 first:pt-0">
    <span className="text-mute">{label}</span>
    <b className="text-right font-medium">{children}</b>
  </div>
)

const when = (iso) => `${dayLabel(iso)}, ${wibTime(iso)} WIB`

// Detail satu pengumuman + tombol tarik. onChanged(item) dipanggil setelah ditarik.
export default function AnnouncementDetail({ id, askWithdraw, variant, mountains, onChanged, onClose }) {
  const toast = useToast()
  const { data, error, loading, reload } = useAsync(() => getAnnouncement(id), [id])
  const [item, setItem] = useState(null)
  const [confirming, setConfirming] = useState(askWithdraw)
  const [busy, setBusy] = useState(false)
  const a = item ?? data

  const withdraw = async () => {
    setBusy(true)
    try {
      const updated = await withdrawAnnouncement(id)
      setItem(updated)
      onChanged(updated)
      toast.success(`Pengumuman ditarik dari lonceng ${formatNumber(updated.removed)} penerima`)
      setConfirming(false)
    } catch (err) {
      toast.error(errorText(err, 'Gagal menarik pengumuman'))
      if (err?.code === 'ALREADY_WITHDRAWN') {
        setConfirming(false)
        reload()
      }
    } finally {
      setBusy(false)
    }
  }

  const sent = a?.status === 'sent'
  const actions = sent ? (
    <button type="button" onClick={() => setConfirming(true)} className={`${btn.base} ${btn.danger}`}>
      <Ban size={15} />
      Tarik Pengumuman
    </button>
  ) : variant === 'panel' ? (
    <button type="button" onClick={onClose} className={`${btn.base} ${btn.ghost}`}>
      Tutup
    </button>
  ) : null

  let body
  if (loading && !a) body = <div className="h-[300px] animate-pulse rounded-2xl border border-line bg-paper" />
  else if (error && !a)
    body = (
      <StateCard
        icon={CircleAlert}
        warn
        title={error.status === 404 ? 'Pengumuman tidak ditemukan' : 'Gagal memuat pengumuman'}
        action={error.status === 404 ? null : <RetryButton onClick={reload} />}
      >
        {error.status === 404 ? 'Pengumuman ini tidak ada lagi.' : 'Periksa koneksi internet, lalu coba lagi.'}
      </StateCard>
    )
  else {
    const unread = a.total - (a.read ?? 0)
    body = (
      <>
        {!sent && (
          <div className="flex items-start gap-2.5 rounded-[14px] border border-line bg-[#EEF1EC] px-3.5 py-3 text-[12.5px] leading-normal text-[#3A4640]">
            <Ban size={16} className="mt-0.5 shrink-0" />
            <div>
              <b>Ditarik {when(a.withdrawnAt)}</b>
              <br />
              Notifikasinya sudah dihapus dari lonceng penerima. Pengumuman ini hanya tersimpan di riwayat.
            </div>
          </div>
        )}
        <section className="rounded-2xl border border-line bg-paper p-3.5">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-mute">
            <Megaphone size={13} />
            Pesan
          </h3>
          <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">{a.message}</p>
        </section>
        {sent && (
          <section className="rounded-2xl border border-line bg-paper p-3.5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <span className="text-[11.5px] font-semibold text-mute">Dibaca</span>
                <b className="block font-heading text-[26px] leading-tight">{readPercent(a)}%</b>
              </div>
              <span className="pb-1 text-[12px] text-mute">
                {formatNumber(a.read)} dari {formatNumber(a.total)} penerima
              </span>
            </div>
            <div className="mt-2">
              <ReadBar read={a.read} total={a.total} thick />
            </div>
            {unread > 0 && (
              <p className="mt-2 text-[11.5px] text-mute">{formatNumber(unread)} penerima belum membuka atau sudah menghapus notifikasinya.</p>
            )}
          </section>
        )}
        <section className="rounded-2xl border border-line bg-paper p-3.5">
          <Row label="Dikirim">{when(a.sentAt)}</Row>
          <Row label="Penerima">
            {formatNumber(a.total)} pengguna · {a.target === 'mountain' ? `terkait ${a.mountain?.name ?? 'gunung'}` : 'semua pengguna aktif'}
          </Row>
          <Row label="Tautan">
            {linkLabel(a.to, mountains)}
            {a.to && <span className="block text-[11px] font-normal text-mute">{a.to}</span>}
          </Row>
        </section>
      </>
    )
  }

  return (
    <PanelFrame variant={variant} title="Detail Pengumuman" onBack={onClose} actions={a ? actions : null}>
      {body}
      {confirming && sent && (
        <ConfirmDialog
          icon={Ban}
          danger
          title="Tarik pengumuman ini?"
          confirmLabel="Tarik"
          busyLabel="Menarik..."
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={withdraw}
        >
          <span className="mb-2 block rounded-xl bg-stone px-3 py-2 text-left italic text-ink">“{a.message}”</span>
          Notifikasinya dihapus dari lonceng {formatNumber(a.total)} penerima, termasuk {formatNumber(a.read)} orang yang sudah membacanya.
          Pengumuman tetap tercatat di riwayat dengan status Ditarik dan tidak bisa dikirim ulang.
        </ConfirmDialog>
      )}
    </PanelFrame>
  )
}

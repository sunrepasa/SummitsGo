import { useState } from 'react'
import { Ban, Check, Database, EyeOff, LogOut, RotateCcw, TriangleAlert } from 'lucide-react'
import ReasonSheet from '../ReasonSheet'
import ConfirmDialog from '../../ui/ConfirmDialog'
import { useToast } from '../../../context/ToastContext'
import { disableUser, enableUser, warnUser } from '../../../api/admin'
import { errorText } from '../../../utils/errors'

// teks sama dengan notifyAccountWarning di backend (utils/notify.js)
const warningText = (n, label, note) =>
  `Peringatan ke-${n}: ${label}.${note ? ` ${note}` : ''} Pelanggaran berulang dapat membuat akunmu dinonaktifkan.`

// Lembar aksi untuk satu pengguna. action = 'warn' | 'disable' | 'enable'; user = detail dari GET /admin/users/:id.
// onDone menerima detail terbaru dari server.
export default function UserActionSheets({ action, user, onDone, onClose }) {
  const toast = useToast()
  const [hideReviews, setHideReviews] = useState(false)
  const [busy, setBusy] = useState(false)
  const handle = `@${user.username}`

  const finish = (updated, message) => {
    toast.success(message)
    onDone(updated)
  }

  if (action === 'warn') {
    const n = user.warnings.length + 1
    return (
      <ReasonSheet
        title={`Beri peringatan ke ${handle}`}
        tone="amber"
        intro={
          <p className="flex items-center gap-2 rounded-xl border border-[#EEDB9F] bg-amberbg px-3 py-2 text-[12.5px] font-medium text-amber">
            <TriangleAlert size={15} className="shrink-0" />
            Ini akan menjadi peringatan ke-{n}
            {n >= 3 ? '. Akun tidak dinonaktifkan otomatis.' : ''}
          </p>
        }
        reasonError="Pilih alasan peringatan"
        notePlaceholder="Contoh: ulasan di Gunung Agung berisi nomor WA untuk jualan open trip (wajib untuk Lainnya)"
        previewLabel="Pratinjau notifikasi ke pengguna"
        previewIcon={TriangleAlert}
        preview={(label, note) => warningText(n, label, note)}
        confirmLabel="Kirim Peringatan"
        onClose={onClose}
        onConfirm={async (body) => finish(await warnUser(user.id, body), `Peringatan ke-${n} terkirim ke ${handle}`)}
      />
    )
  }

  if (action === 'disable') {
    const approved = user.stats.reviews.approved
    const reasons = new Set(user.warnings.map((w) => w.reason))
    return (
      <ReasonSheet
        title={`Nonaktifkan ${handle}?`}
        effects={[
          { icon: LogOut, text: 'Tidak bisa login, dan sesi di semua perangkatnya langsung berhenti.' },
          { icon: EyeOff, text: 'Profil dan entri logbook publiknya disembunyikan dari pengunjung.' },
          { icon: Database, text: 'Datanya tidak dihapus dan akun bisa diaktifkan kembali.' },
        ]}
        // akun yang semua peringatannya beralasan sama: alasan langsung terisi (mockup)
        initialReason={reasons.size === 1 ? [...reasons][0] : null}
        reasonError="Pilih alasan menonaktifkan"
        noteLabel="Catatan"
        notePlaceholder="Ditampilkan ke pengguna saat mencoba login (wajib untuk Lainnya)"
        previewLabel="Pesan saat pengguna mencoba login"
        previewIcon={Ban}
        // format sama dengan disabledMessage (utils/accountReasons.js) yang tampil di halaman Masuk
        preview={(label, note) => `Akun ini dinonaktifkan Admin karena ${label}.${note ? ` Catatan: ${note}` : ''}`}
        extra={
          <button
            type="button"
            role="checkbox"
            aria-checked={hideReviews}
            disabled={!approved}
            onClick={() => setHideReviews((v) => !v)}
            className="flex w-full items-start gap-2.5 rounded-xl border border-line bg-paper p-3 text-left disabled:opacity-55"
          >
            <span
              className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border ${
                hideReviews ? 'border-pine bg-pine text-white' : 'border-[#C9D3C4] bg-paper text-transparent'
              }`}
            >
              <Check size={12} strokeWidth={3} />
            </span>
            <span className="text-[13px] font-semibold">
              Sembunyikan juga ulasannya
              <small className="mt-0.5 block text-[11.5px] font-normal text-mute">
                {approved
                  ? `${approved} ulasan yang sedang tayang ikut disembunyikan. Cocok untuk akun spam.`
                  : 'Pengguna ini tidak punya ulasan yang sedang tayang.'}
              </small>
            </span>
          </button>
        }
        confirmLabel="Nonaktifkan"
        onClose={onClose}
        onConfirm={async (body) => finish(await disableUser(user.id, { ...body, hideReviews }), `${handle} dinonaktifkan`)}
      />
    )
  }

  // enable
  const confirm = async () => {
    setBusy(true)
    try {
      finish(await enableUser(user.id), `${handle} aktif kembali`)
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengaktifkan akun'))
      setBusy(false)
    }
  }
  return (
    <ConfirmDialog
      icon={RotateCcw}
      title={`Aktifkan kembali ${handle}?`}
      confirmLabel="Aktifkan"
      busy={busy}
      busyLabel="Menyimpan..."
      onConfirm={confirm}
      onCancel={onClose}
    >
      <b>{handle}</b> bisa login lagi seperti biasa, dan profil serta entri publiknya tampil kembali
      {user.disabled?.hideReviews ? ', begitu juga ulasannya' : ''}. Riwayat peringatannya tetap tersimpan. Pengguna mendapat
      notifikasi "Akunmu aktif kembali".
    </ConfirmDialog>
  )
}


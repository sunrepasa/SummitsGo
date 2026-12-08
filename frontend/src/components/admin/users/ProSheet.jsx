import { useState } from 'react'
import { Check, LoaderCircle, Sparkles, TriangleAlert } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import { Field, Textarea } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { setUserPro } from '../../../api/admin'
import { dayLabel } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'

const REASON_MAX = 300 // sama dengan adminProSchema di backend
const PLANS = [
  ['pro_30', 'Pro 30 hari', 30],
  ['pro_365', 'Pro 365 hari', 365],
]

// Beri/perpanjang Pro (mode 'grant') atau cabut Pro (mode 'revoke') tanpa pembayaran.
// Alasan wajib dan tercatat di riwayat pembayaran sebagai transaksi dari Admin (Rp0).
// onDone({ isPro, proUntil }) dipanggil dengan status Pro terbaru dari server.
export default function ProSheet({ mode, user, onDone, onClose }) {
  const toast = useToast()
  const [plan, setPlan] = useState('pro_30')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const revoke = mode === 'revoke'
  const handle = `@${user.username}`

  const submit = async () => {
    if (!reason.trim()) return setError('Alasan wajib diisi')
    setBusy(true)
    try {
      const res = await setUserPro(user.id, revoke ? { revoke: true, reason: reason.trim() } : { plan, reason: reason.trim() })
      toast.success(revoke ? `Pro ${handle} dicabut` : `Pro ${handle} aktif sampai ${dayLabel(res.proUntil)}`)
      onDone({ isPro: res.isPro, proUntil: res.proUntil })
    } catch (err) {
      setError(errorText(err, 'Gagal menyimpan. Coba lagi.'))
      setBusy(false)
    }
  }

  return (
    <BottomSheet
      open
      modal
      onClose={busy ? () => {} : onClose}
      title={revoke ? `Cabut Pro ${handle}?` : user.isPro ? `Perpanjang Pro ${handle}` : `Beri Pro ke ${handle}`}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-xl border border-line bg-paper py-3 text-[13px] font-semibold">
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-[13px] font-semibold text-white disabled:opacity-70 ${revoke ? 'bg-warn' : 'bg-pine'}`}
          >
            {busy && <LoaderCircle size={15} className="animate-spin" />}
            {busy ? 'Menyimpan' : revoke ? 'Cabut Pro' : 'Beri Pro'}
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 pb-2">
        {revoke ? (
          <p className="flex gap-2 rounded-xl border border-[#F0D3BD] bg-warnbg px-3 py-2.5 text-[12.5px] leading-normal text-warn">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" />
            <span>
              Pro berakhir sekarang (seharusnya sampai {dayLabel(user.proUntil)}) dan akun kembali ke batas paket Free. Uang tidak dikembalikan
              otomatis; tercatat sebagai &quot;Dicabut Admin&quot; di riwayat pengguna.
            </span>
          </p>
        ) : (
          <>
            <p className="flex gap-2 rounded-xl bg-[#EEF1EC] px-3 py-2.5 text-[12.5px] leading-normal text-[#3A4640]">
              <Sparkles size={15} className="mt-0.5 shrink-0 text-[#7A5A1E]" />
              <span>
                Tanpa pembayaran. {user.isPro ? `Masa baru ditambahkan setelah ${dayLabel(user.proUntil)}.` : 'Pro langsung aktif.'} Pengguna
                mendapat notifikasi Pro aktif.
              </span>
            </p>
            <div role="radiogroup" aria-label="Pilih paket" className="grid grid-cols-2 gap-2">
              {PLANS.map(([id, label, days]) => {
                const on = plan === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPlan(id)}
                    className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-[12.5px] font-semibold ${on ? 'border-pine bg-[#F3F8F0]' : 'border-line'}`}
                  >
                    <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-pine bg-pine' : 'border-line'}`}>
                      {on && <Check size={10} strokeWidth={3} className="text-white" />}
                    </span>
                    <span>
                      {label}
                      <small className="block text-[11px] font-normal text-mute">{days} hari</small>
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
        <Field label="Alasan (tercatat, tidak dikirim ke pengguna)" htmlFor="pro-reason" error={error} hint={`${reason.length}/${REASON_MAX}`}>
          <Textarea
            id="pro-reason"
            maxLength={REASON_MAX}
            value={reason}
            aria-invalid={Boolean(error)}
            placeholder={revoke ? 'Contoh: pembayaran dibatalkan bank (chargeback)' : 'Contoh: hadiah lomba foto pendakian November'}
            onChange={(e) => {
              setReason(e.target.value)
              setError('')
            }}
          />
        </Field>
      </div>
    </BottomSheet>
  )
}

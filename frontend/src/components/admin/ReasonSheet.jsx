import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import BottomSheet from '../ui/BottomSheet'
import { ACCOUNT_REASON_LABELS } from '../../utils/accountReasons'
import { errorText } from '../../utils/errors'

const NOTE_MAX = 300 // sama dengan adminNoteSchema di backend
const REASONS = Object.entries(ACCOUNT_REASON_LABELS)

const TONES = {
  amber: { btn: 'bg-amber text-white', icon: 'bg-amberbg text-amber' },
  warn: { btn: 'bg-warn text-white', icon: 'bg-warnbg text-warn' },
}

// Lembar tindakan dengan alasan (peringatan, nonaktifkan akun, sembunyikan konten publik).
// Alasan wajib; "Lainnya" wajib catatan (aturan backend requireNoteForOther). Pratinjau menunjukkan
// pesan yang benar-benar diterima pengguna.
export default function ReasonSheet({
  title,
  intro,
  effects = [],
  reasonError = 'Pilih alasan',
  noteLabel = 'Catatan untuk pengguna',
  notePlaceholder,
  previewLabel,
  previewIcon: PreviewIcon,
  preview,
  extra,
  confirmLabel,
  tone = 'warn',
  initialReason = null,
  onConfirm,
  onClose,
}) {
  const [reason, setReason] = useState(initialReason)
  const [note, setNote] = useState('')
  const [error, setError] = useState(null) // 'reason' | 'note'
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const t = TONES[tone]

  const submit = async () => {
    if (!reason) return setError('reason')
    if (reason === 'other' && !note.trim()) return setError('note')
    setBusy(true)
    setFailed('')
    try {
      await onConfirm({ reason, note: note.trim() })
    } catch (err) {
      setFailed(errorText(err, 'Gagal menyimpan. Coba lagi.'))
      setBusy(false)
    }
  }

  return (
    <BottomSheet
      open
      modal
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-xl border border-line bg-paper py-3 text-[13px] font-semibold">
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-[13px] font-semibold disabled:opacity-70 ${t.btn}`}
          >
            {busy && <LoaderCircle size={15} className="animate-spin" />}
            {busy ? 'Menyimpan' : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 pb-2">
        {intro}
        {effects.length > 0 && (
          <ul className="space-y-2 rounded-xl border border-line bg-stone p-3">
            {effects.map(({ icon: Icon, text }, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] leading-normal text-[#3A4640]">
                <Icon size={15} className="mt-0.5 shrink-0 text-mute" />
                {text}
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-2">
          <label className="block text-[11.5px] font-semibold text-mute">
            Alasan <em className="not-italic text-warn">*</em>
          </label>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Alasan">
            {REASONS.map(([id, label]) => {
              const on = id === reason
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setReason(id)
                    setError(null)
                  }}
                  className={`rounded-full border px-[13px] py-[7px] text-xs font-semibold ${
                    on ? 'border-pine bg-pine text-white' : 'border-line bg-stone text-mute'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          {error === 'reason' && <p className="text-[11px] font-medium text-warn">{reasonError}</p>}
        </div>
        <div className="space-y-1.5">
          <label className="block text-[11.5px] font-semibold text-mute">{noteLabel}</label>
          <textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              if (error === 'note') setError(null)
            }}
            maxLength={NOTE_MAX}
            placeholder={notePlaceholder}
            aria-invalid={error === 'note'}
            className={`h-[70px] w-full resize-none rounded-[10px] border px-[11px] py-[9px] text-[12.5px] outline-none focus:border-leaf focus:bg-paper ${
              error === 'note' ? 'border-warn bg-warnbg' : 'border-line bg-stone'
            }`}
          />
          {error === 'note' && <p className="text-[11px] font-medium text-warn">Tulis catatan untuk alasan "Lainnya"</p>}
        </div>
        {extra}
        {preview && (
          <div className="space-y-1.5">
            <small className="block text-[11px] font-semibold uppercase tracking-[.04em] text-mute">{previewLabel}</small>
            <div className="flex items-start gap-2.5 rounded-xl border border-line bg-paper p-3 text-[12.5px] leading-normal shadow-sm">
              {PreviewIcon && (
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${t.icon}`}>
                  <PreviewIcon size={15} />
                </span>
              )}
              <span>{preview(reason ? ACCOUNT_REASON_LABELS[reason] : '…', note.trim())}</span>
            </div>
          </div>
        )}
        {failed && <p className="rounded-lg bg-warnbg px-3 py-2 text-xs font-medium text-warn">{failed}</p>}
      </div>
    </BottomSheet>
  )
}

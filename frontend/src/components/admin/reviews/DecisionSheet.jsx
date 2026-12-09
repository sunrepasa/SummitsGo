import { useState } from 'react'
import { Bell, Check, X } from 'lucide-react'
import BottomSheet from '../../ui/BottomSheet'
import { NOTE_MAX, REJECT_REASONS } from './reviewLabels'

// Konfirmasi keputusan. Saat menolak, alasan wajib dipilih; "Lainnya" wajib disertai catatan.
// config: { review, approve, title, text, presetReason }
export default function DecisionSheet({ config, onConfirm, onClose }) {
  const { review, approve, title, text, presetReason } = config
  const [reason, setReason] = useState(presetReason ?? null)
  const [note, setNote] = useState('')
  const [error, setError] = useState(null) // 'reason' | 'note'

  const submit = () => {
    if (approve) return onConfirm({ status: 'approved' })
    if (!reason) return setError('reason')
    if (reason === 'other' && !note.trim()) return setError('note')
    onConfirm({ status: 'rejected', reason, note: note.trim() })
  }

  return (
    <BottomSheet
      open
      modal
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-line bg-paper py-3 text-[13px] font-semibold">
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-[13px] font-semibold text-white ${approve ? 'bg-pine' : 'bg-warn'}`}
          >
            {approve ? <Check size={15} /> : <X size={15} />}
            {approve ? 'Setujui' : 'Tolak'}
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-2">
        <p className="text-[13px] leading-relaxed text-mute">{text}</p>
        <blockquote className="line-clamp-4 rounded-xl border border-line bg-stone px-3 py-2.5 text-xs leading-normal text-[#3A4640]">
          “{review.text}”
        </blockquote>
        {!approve && (
          <div className="space-y-2">
            <label className="block text-[11.5px] font-semibold text-mute">
              Alasan penolakan <em className="not-italic text-warn">*</em>
            </label>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Alasan penolakan">
              {REJECT_REASONS.map((r) => {
                const on = r.id === reason
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setReason(r.id)
                      setError(null)
                    }}
                    className={`rounded-full border px-[13px] py-[7px] text-xs font-semibold ${
                      on ? 'border-[#F0D3BD] bg-warnbg text-warn' : 'border-line bg-stone text-mute'
                    }`}
                  >
                    {r.label}
                  </button>
                )
              })}
            </div>
            {error === 'reason' && <p className="text-[11px] font-medium text-warn">Pilih alasan penolakan</p>}
            <textarea
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                if (error === 'note') setError(null)
              }}
              maxLength={NOTE_MAX}
              placeholder="Jelaskan alasannya (wajib untuk Lainnya, opsional untuk yang lain)"
              aria-invalid={error === 'note'}
              className={`h-16 w-full resize-none rounded-[10px] border px-[11px] py-[9px] text-[12.5px] outline-none focus:border-leaf focus:bg-paper ${
                error === 'note' ? 'border-warn bg-warnbg' : 'border-line bg-stone'
              }`}
            />
            {error === 'note' && <p className="text-[11px] font-medium text-warn">Tulis catatan untuk alasan "Lainnya"</p>}
            <p className="flex items-start gap-1.5 text-[11.5px] leading-normal text-mute">
              <Bell size={14} className="mt-px shrink-0" />
              Penulis menerima notifikasi berisi alasan ini.
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  )
}

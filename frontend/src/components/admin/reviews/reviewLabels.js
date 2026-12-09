// id alasan sama dengan REJECT_REASONS di backend (utils/schemas.js), label sama dengan REJECT_REASON_LABELS
export const REJECT_REASONS = [
  { id: 'spam', label: 'Spam/promosi' },
  { id: 'irrelevant', label: 'Tidak relevan' },
  { id: 'offensive', label: 'Bahasa tidak pantas' },
  { id: 'misleading', label: 'Informasi menyesatkan' },
  { id: 'other', label: 'Lainnya' },
]
export const rejectReasonLabel = (id) => REJECT_REASONS.find((r) => r.id === id)?.label ?? 'Lainnya'

// batas catatan admin di backend (adminNoteSchema)
export const NOTE_MAX = 300

import { dayLabel } from '../../../utils/adminStats'

// sama dengan MAX_ACTIVE_PROMOTIONS di backend: slide tayang + terjadwal memakai slot
export const MAX_ACTIVE = 5

// batas berkas yang disarankan mockup (backend menerima sampai 5 MB)
export const IMAGE_LIMITS = {
  image: { bytes: 1e6, label: '1 MB' },
  imageDesktop: { bytes: 1e6, label: '1 MB', ratio: 4.6, ratioLabel: '4,6 : 1' },
  imageMobile: { bytes: 500e3, label: '500 KB', ratio: 2, ratioLabel: '2 : 1' },
}

export const STATUS = {
  live: { label: 'Tayang', cls: 'bg-[#E3EEE6] text-pine-deep' },
  scheduled: { label: 'Terjadwal', cls: 'bg-[#E4ECF4] text-[#2F5A7A]' },
  ended: { label: 'Berakhir', cls: 'bg-stone text-mute' },
  draft: { label: 'Draf', cls: 'bg-stone text-mute' },
}

export const TYPES = {
  info: { label: 'Info', cls: 'border border-line bg-paper text-[#4A5850]', hint: 'Info umum, fitur baru, atau ajakan menjelajah.' },
  trail: {
    label: 'Kabar jalur',
    cls: 'bg-[#E4ECF4] text-[#2F5A7A]',
    hint: 'Untuk kabar sementara seperti penutupan jalur. Isi tanggal selesai supaya otomatis berhenti tayang.',
  },
  sponsor: {
    label: 'Sponsor',
    cls: 'bg-amberbg text-amber',
    hint: 'Banner otomatis diberi label "Sponsor" dan mengarah ke situs luar. Kerja sama sponsor diurus di luar aplikasi.',
  },
}

// rute di dalam aplikasi yang bisa dipilih sebagai tujuan slide
export const PAGES = [
  { id: '/search', label: 'Cari Gunung' },
  { id: 'mountain', label: 'Detail gunung', path: '/mountain/…' },
  { id: '/saved-maps', label: 'Peta Tersimpan' },
  { id: '/checklist', label: 'Checklist' },
]

// "hari ini" menurut WIB sebagai 'YYYY-MM-DD', sama dengan acuan status di backend
export const todayWib = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

// sama dengan promotionStatus di backend
export function slideStatus({ published, startAt, endAt }, today) {
  if (!published) return 'draft'
  if (endAt && endAt < today) return 'ended'
  if (startAt && startAt > today) return 'scheduled'
  return 'live'
}

export const periodLabel = ({ startAt, endAt }) =>
  startAt || endAt ? `${startAt ? dayLabel(startAt) : 'Sekarang'} – ${endAt ? dayLabel(endAt) : 'seterusnya'}` : 'Tanpa batas waktu'

export function targetLabel(slide, mountains = []) {
  if (slide.external) return slide.to.replace(/^https:\/\//, '')
  const m = slide.to.match(/^\/mountain\/([^/?#]+)$/)
  if (m) return mountains.find((x) => x.id === m[1])?.name ?? `Gunung ${m[1]}`
  return PAGES.find((p) => p.id === slide.to)?.label ?? slide.to
}

export const slideName = (s) => (s.mode === 'text' ? s.title : s.alt) || '(tanpa judul)'

import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import BackTopBar from '../layout/BackTopBar'
import { useBack } from '../../hooks/useBack'
import { BUSINESS, MISSING_BUSINESS_FIELDS } from '../../config/business'

const LEGAL_LINKS = [
  { to: '/contact', label: 'Kontak' },
  { to: '/terms', label: 'Syarat & Ketentuan' },
  { to: '/refund-policy', label: 'Kebijakan Refund' },
]

const FIELD_LABELS = { owner: 'nama pemilik', email: 'email', whatsapp: 'WhatsApp', address: 'alamat' }

// Kerangka halaman Kontak, Syarat & Ketentuan, dan Kebijakan Refund. Terbuka untuk guest, karena
// peninjau payment gateway membuka halaman ini tanpa login.
export default function LegalPage({ title, intro, showUpdated = true, children }) {
  const back = useBack('/')

  return (
    <>
      <BackTopBar onBack={back} title={title} />
      <div className="mx-auto max-w-[760px] px-5 pb-12 pt-4 md:px-0 md:pb-16 md:pt-8">
        <button
          type="button"
          onClick={back}
          className="mb-4 hidden items-center gap-1.5 text-[13px] font-semibold text-mute hover:text-ink md:inline-flex"
        >
          <ArrowLeft size={15} />
          Kembali
        </button>

        {import.meta.env.DEV && MISSING_BUSINESS_FIELDS.length > 0 && (
          <p className="mb-4 rounded-xl bg-[#FBF5E4] px-3.5 py-2.5 text-[12px] text-[#7A5A1E]">
            Mode dev: {MISSING_BUSINESS_FIELDS.map((key) => FIELD_LABELS[key]).join(', ')} belum diisi di{' '}
            <code>frontend/.env</code> (VITE_BUSINESS_*).
          </p>
        )}

        <h1 className="hidden font-heading text-[26px] font-bold md:block">{title}</h1>
        {showUpdated && <p className="mt-1 text-[11.5px] text-mute md:text-xs">Berlaku sejak {BUSINESS.updatedAt}</p>}
        {intro && <p className="mt-3 text-[13px] leading-relaxed text-mute md:text-sm">{intro}</p>}

        <div className="mt-5 space-y-3.5">{children}</div>

        <LegalLinks className="mt-8 justify-center" />
      </div>
    </>
  )
}

export function LegalSection({ title, children }) {
  return (
    <section className="rounded-[14px] border border-line bg-paper p-4 md:rounded-[18px] md:p-6">
      <h2 className="font-heading text-[15px] font-bold md:text-base">{title}</h2>
      <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-ink/80 md:text-[13.5px] [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </section>
  )
}

// Deretan tautan Kontak · Syarat & Ketentuan · Kebijakan Refund
export function LegalLinks({ className = '' }) {
  return (
    <nav aria-label="Informasi usaha" className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-mute ${className}`}>
      {LEGAL_LINKS.map((link) => (
        <Link key={link.to} to={link.to} className="font-semibold hover:text-ink">
          {link.label}
        </Link>
      ))}
    </nav>
  )
}

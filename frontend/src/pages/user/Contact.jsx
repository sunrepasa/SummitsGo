import { Clock, Mail, MapPin, MessageCircle, UserRound } from 'lucide-react'
import LegalPage, { LegalSection } from '../../components/legal/LegalPage'
import { BUSINESS } from '../../config/business'

const items = [
  BUSINESS.owner && { icon: UserRound, label: 'Pemilik', value: BUSINESS.owner },
  BUSINESS.email && { icon: Mail, label: 'Email', value: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
  BUSINESS.whatsapp && {
    icon: MessageCircle,
    label: 'WhatsApp',
    value: `+${BUSINESS.whatsapp}`,
    href: `https://wa.me/${BUSINESS.whatsapp}`,
  },
  BUSINESS.address && { icon: MapPin, label: 'Alamat', value: BUSINESS.address },
  BUSINESS.hours && { icon: Clock, label: 'Jam layanan', value: BUSINESS.hours },
].filter(Boolean)

export default function Contact() {
  return (
    <LegalPage
      title="Kontak"
      showUpdated={false}
      intro={`${BUSINESS.name} adalah layanan informasi dan perencanaan pendakian gunung berbasis web yang dikelola secara perorangan. Hubungi kami untuk pertanyaan akun, pembayaran Paket Pro, atau pengajuan refund.`}
    >
      <LegalSection title="Hubungi Kami">
        <ul className="!ml-0 divide-y divide-line">
          {items.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="!ml-0 flex list-none items-start gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E7F0E1] text-leaf-deep">
                <Icon size={16} />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] text-mute">{label}</span>
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer" className="break-words font-semibold text-ink hover:text-leaf-deep">
                    {value}
                  </a>
                ) : (
                  <span className="break-words font-semibold text-ink">{value}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection title="Pertanyaan Pembayaran">
        <p>
          Sertakan <b>Order ID</b> (berawalan <code>SG-</code>) saat menghubungi kami. Order ID tercantum di halaman
          pembayaran dan di Pengaturan › Paket Pro › Riwayat Pembayaran.
        </p>
        <p>Kami membalas pesan dalam 1×24 jam pada hari kerja.</p>
      </LegalSection>
    </LegalPage>
  )
}

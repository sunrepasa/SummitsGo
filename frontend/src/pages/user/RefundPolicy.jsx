import { Link } from 'react-router-dom'
import LegalPage, { LegalSection } from '../../components/legal/LegalPage'
import { BUSINESS, REFUND_POLICY } from '../../config/business'

export default function RefundPolicy() {
  const { requestDays, processDays } = REFUND_POLICY

  return (
    <LegalPage
      title="Kebijakan Refund"
      intro="Paket Pro adalah produk digital yang langsung aktif setelah pembayaran dikonfirmasi. Karena itu, pengembalian dana hanya diberikan untuk kondisi berikut."
    >
      <LegalSection title="1. Refund Diberikan Bila">
        <ul>
          <li>Pembayaranmu terpotong, tetapi Paket Pro tidak aktif dalam 1×24 jam dan kami tidak dapat mengaktifkannya.</li>
          <li>Kamu tertagih lebih dari sekali untuk pesanan yang sama.</li>
          <li>Nominal yang terpotong berbeda dari harga paket yang kamu pilih.</li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Refund Tidak Diberikan Bila">
        <ul>
          <li>Kamu berubah pikiran setelah Paket Pro aktif.</li>
          <li>Masa Pro sudah berjalan sebagian, atau kamu tidak sempat memakai fiturnya.</li>
          <li>Akun dinonaktifkan Admin karena melanggar Syarat &amp; Ketentuan.</li>
          <li>Tagihan kedaluwarsa tanpa dibayar. Tagihan seperti ini tidak dikenai biaya.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Cara Mengajukan">
        <ul>
          <li>
            Ajukan paling lambat <b>{requestDays} hari</b> setelah tanggal pembayaran melalui halaman{' '}
            <Link to="/contact" className="font-semibold text-leaf-deep">
              Kontak
            </Link>
            .
          </li>
          <li>
            Sertakan username, <b>Order ID</b> (berawalan <code>SG-</code>), tanggal bayar, metode bayar, dan bukti
            pembayaran.
          </li>
          <li>Sertakan nama bank, nomor rekening, dan nama pemilik rekening tujuan pengembalian.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Proses Pengembalian">
        <ul>
          <li>Kami memeriksa pengajuan dan membalas dalam 1×24 jam pada hari kerja.</li>
          <li>
            Bila disetujui, dana dikembalikan penuh sesuai nominal yang terpotong melalui transfer bank, paling lambat{' '}
            <b>{processDays} hari kerja</b>.
          </li>
          <li>Paket Pro dari pesanan yang di-refund akan dinonaktifkan.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Pertanyaan">
        <p>
          Hubungi {BUSINESS.name} melalui halaman{' '}
          <Link to="/contact" className="font-semibold text-leaf-deep">
            Kontak
          </Link>{' '}
          bila ada pertanyaan tentang pembayaran atau pengembalian dana.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

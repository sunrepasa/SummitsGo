import { Link } from 'react-router-dom'
import LegalPage, { LegalSection } from '../../components/legal/LegalPage'
import { getPlans } from '../../api/billing'
import { BUSINESS } from '../../config/business'
import { useAsync } from '../../hooks/useAsync'
import { formatPrice } from '../../utils/mountainDetail'

function PlanPrices() {
  const { data, error } = useAsync(getPlans, [])
  if (error) return <p>Harga terbaru tercantum di halaman <Link to="/pro" className="font-semibold text-leaf-deep">SummitsGo Pro</Link>.</p>
  if (!data) return <p className="text-mute">Memuat harga paket…</p>
  return (
    <ul>
      {data.plans.map((p) => (
        <li key={p.id}>
          <b>{p.label}</b>: {formatPrice(p.price)} untuk {p.days} hari
        </li>
      ))}
    </ul>
  )
}

export default function Terms() {
  return (
    <LegalPage
      title="Syarat & Ketentuan"
      intro={`Dengan membuat akun atau memakai ${BUSINESS.name}, kamu dianggap telah membaca dan menyetujui ketentuan berikut.`}
    >
      <LegalSection title="1. Tentang Layanan">
        <p>
          {BUSINESS.name} adalah aplikasi web untuk informasi gunung dan jalur pendakian, checklist barang bersama,
          ulasan komunitas, logbook pendakian, serta peta offline. {BUSINESS.name} dikelola secara perorangan
          {BUSINESS.owner ? ` oleh ${BUSINESS.owner}` : ''}.
        </p>
      </LegalSection>

      <LegalSection title="2. Akun Pengguna">
        <ul>
          <li>Data pendaftaran harus benar, dan kamu bertanggung jawab menjaga kerahasiaan kata sandi.</li>
          <li>Satu akun hanya untuk satu orang dan tidak boleh diperjualbelikan.</li>
          <li>Kamu bisa menghapus akun kapan saja dari Pengaturan › Informasi Akun.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Konten Pengguna">
        <ul>
          <li>Ulasan, foto, dan logbook yang kamu unggah tetap milikmu. Konten publik bisa dilihat pengguna lain.</li>
          <li>Dilarang mengunggah konten yang melanggar hukum, menyinggung SARA, berisi spam, atau melanggar hak orang lain.</li>
          <li>
            Admin berhak menyembunyikan konten, memberi peringatan, atau menonaktifkan akun yang melanggar ketentuan ini.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Paket Pro dan Pembayaran">
        <p>
          Fitur dasar {BUSINESS.name} gratis. Paket Pro adalah akses tambahan sekali bayar untuk masa tertentu,{' '}
          <b>tanpa perpanjangan otomatis</b>:
        </p>
        <PlanPrices />
        <ul>
          <li>Harga sudah termasuk biaya layanan dan dibayar dalam Rupiah.</li>
          <li>
            Pembayaran diproses oleh Midtrans melalui QRIS atau Virtual Account. {BUSINESS.name} tidak menyimpan data
            rekening atau kartu pembayaranmu.
          </li>
          <li>Paket Pro aktif otomatis setelah pembayaran dikonfirmasi, biasanya dalam beberapa menit.</li>
          <li>Membeli lagi saat Pro masih aktif akan menambah masa berlaku setelah tanggal berakhir yang sekarang.</li>
          <li>Tagihan yang tidak dibayar sampai batas waktunya otomatis kedaluwarsa tanpa biaya.</li>
          <li>
            Pengembalian dana mengikuti{' '}
            <Link to="/refund-policy" className="font-semibold text-leaf-deep">
              Kebijakan Refund
            </Link>
            .
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Keselamatan Pendakian">
        <ul>
          <li>
            Informasi gunung, jalur, cuaca (sumber BMKG), dan peta hanya sebagai panduan. Kondisi di lapangan bisa
            berbeda, jadi selalu ikuti aturan pengelola gunung dan petugas basecamp.
          </li>
          <li>
            Fitur lokasi dan SOS bergantung pada perangkat, baterai, dan sinyal, dan tidak menggantikan layanan darurat
            resmi.
          </li>
          <li>{BUSINESS.name} tidak bertanggung jawab atas kecelakaan atau kerugian selama pendakian.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Privasi">
        <p>
          Kami hanya memakai data akunmu (nama, username, email) dan data yang kamu isi untuk menjalankan layanan. Data
          tidak dijual kepada pihak lain. Lokasi hanya dipakai selama fitur peta atau Live Location aktif.
        </p>
      </LegalSection>

      <LegalSection title="7. Perubahan Ketentuan">
        <p>
          Ketentuan ini bisa diperbarui sewaktu-waktu. Tanggal berlaku terbaru tercantum di bagian atas halaman. Ketentuan
          ini tunduk pada hukum Republik Indonesia.
        </p>
        <p>
          Pertanyaan tentang ketentuan ini dapat disampaikan melalui halaman{' '}
          <Link to="/contact" className="font-semibold text-leaf-deep">
            Kontak
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  )
}

import qrisLogo from '../assets/payments/qris.svg'
import bcaLogo from '../assets/payments/bca.svg'
import bniLogo from '../assets/payments/bni.svg'
import briLogo from '../assets/payments/bri.svg'
import mandiriLogo from '../assets/payments/mandiri.svg'
import permataLogo from '../assets/payments/permata.svg'

// Metode bayar Core API yang didukung backend (POST /billing/checkout { method }).
// logo = logo resmi (SVG domain publik dari Wikimedia Commons); color = cadangan bila logo gagal dimuat.
export const PAYMENT_METHODS = [
  { id: 'qris', label: 'QRIS', short: 'QRIS', desc: 'GoPay, OVO, DANA, ShopeePay, m-banking', color: '#1F3A2E', logo: qrisLogo },
  { id: 'bca_va', label: 'BCA Virtual Account', short: 'BCA', color: '#0060AF', logo: bcaLogo },
  { id: 'bni_va', label: 'BNI Virtual Account', short: 'BNI', color: '#F15A23', logo: bniLogo },
  { id: 'bri_va', label: 'BRI Virtual Account', short: 'BRI', color: '#00529C', logo: briLogo },
  { id: 'mandiri_bill', label: 'Mandiri Bill Payment', short: 'Mandiri', color: '#003D79', logo: mandiriLogo },
  { id: 'permata_va', label: 'Permata Virtual Account', short: 'Permata', color: '#2E8B57', logo: permataLogo },
]

export const methodOf = (id) => PAYMENT_METHODS.find((m) => m.id === id) ?? null

// label untuk riwayat/admin: "QRIS", "BCA VA", "Halaman Midtrans"
export function methodLabel(id) {
  if (!id) return 'Halaman Midtrans'
  const m = methodOf(id)
  if (!m) return id
  return m.id === 'qris' ? 'QRIS' : m.id === 'mandiri_bill' ? 'Mandiri Bill' : `${m.short} VA`
}

// Langkah bayar singkat per jenis instruksi. Nama menu bisa sedikit berbeda di tiap aplikasi bank.
export function paymentSteps(instructions) {
  if (!instructions) return []
  if (instructions.type === 'qris') {
    return [
      {
        title: 'E-wallet atau m-banking',
        steps: [
          'Buka aplikasi yang mendukung QRIS (GoPay, OVO, DANA, ShopeePay, atau m-banking).',
          'Pilih menu Bayar / Scan QR, lalu arahkan kamera ke kode QR di atas.',
          'Periksa nama merchant dan jumlah, lalu konfirmasi pembayaran.',
          'Halaman ini berubah otomatis setelah pembayaran diterima.',
        ],
      },
    ]
  }
  if (instructions.type === 'bill') {
    return [
      {
        title: "Livin' by Mandiri",
        steps: ['Pilih Bayar › E-Commerce / Multipayment.', 'Masukkan kode perusahaan dan kode bayar di atas.', 'Periksa jumlah, lalu konfirmasi dengan PIN.'],
      },
      {
        title: 'ATM Mandiri',
        steps: ['Pilih Bayar/Beli › Lainnya › Multi Payment.', 'Masukkan kode perusahaan, lalu kode bayar.', 'Periksa detail tagihan, lalu konfirmasi.'],
      },
    ]
  }
  const bank = (methodOf(`${instructions.bank}_va`)?.short ?? instructions.bank ?? '').toUpperCase()
  return [
    {
      title: `m-Banking ${bank}`,
      steps: ['Pilih Transfer › Virtual Account.', 'Masukkan nomor Virtual Account di atas.', 'Periksa nama dan jumlah tagihan, lalu konfirmasi dengan PIN.'],
    },
    {
      title: `ATM ${bank}`,
      steps: ['Pilih Transaksi Lainnya › Transfer › Virtual Account.', 'Masukkan nomor Virtual Account.', 'Periksa detail tagihan, lalu konfirmasi.'],
    },
    {
      title: 'Bank lain',
      steps: ['Pilih Transfer antarbank / Online.', `Pilih bank tujuan ${bank} dan masukkan nomor Virtual Account sebagai nomor rekening.`, 'Masukkan jumlah persis seperti tagihan, lalu konfirmasi.'],
    },
  ]
}

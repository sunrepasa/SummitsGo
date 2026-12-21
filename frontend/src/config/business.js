// Data pemilik usaha untuk halaman Kontak, Syarat & Ketentuan, dan Kebijakan Refund (diminta payment gateway
// saat verifikasi akun production). Data pribadi diisi lewat env, bukan di kode, supaya tidak tersimpan di
// repo publik: lokal di frontend/.env, online di Environment Variables proyek frontend di Vercel (lalu redeploy).
// Isian kosong tidak ditampilkan; di mode dev muncul peringatan isian yang belum diisi.
const env = (key) => (import.meta.env[key] ?? '').trim()

export const BUSINESS = {
  name: 'SummitsGo',
  // nama pemilik sesuai KTP (usaha perorangan)
  owner: env('VITE_BUSINESS_OWNER'),
  email: env('VITE_BUSINESS_EMAIL'),
  // format internasional tanpa "+" atau spasi, mis. 6281234567890
  whatsapp: env('VITE_BUSINESS_WHATSAPP').replace(/\D/g, ''),
  // alamat lengkap sesuai KTP; untuk usaha perorangan boleh alamat rumah pemilik
  address: env('VITE_BUSINESS_ADDRESS'),
  hours: 'Senin–Jumat, 09.00–17.00 WITA',
  // tanggal berlaku dokumen ketentuan
  updatedAt: '21 Desember 2026',
}

// batas waktu pengajuan refund dan lama prosesnya (keputusan pemilik usaha; ubah bila perlu)
export const REFUND_POLICY = { requestDays: 7, processDays: 14 }

export const MISSING_BUSINESS_FIELDS = ['owner', 'email', 'whatsapp', 'address'].filter((key) => !BUSINESS[key])

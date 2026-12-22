import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI belum diisi. Salin .env.example menjadi .env lalu isi nilainya.')
  process.exit(1)
}

const secret = process.env.JWT_SECRET ?? ''
if (secret.length < 32 || secret.startsWith('ganti-dengan')) {
  console.error(
    'JWT_SECRET belum aman. Isi dengan teks acak minimal 32 karakter. Buat dengan perintah:\n' +
      `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
  )
  process.exit(1)
}

// folder backend/ (dua tingkat di atas src/config), supaya path relatif tidak bergantung dari mana npm dijalankan
const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const port = Number(process.env.PORT) || 3000

export const env = {
  port,
  isTest: process.env.NODE_ENV === 'test',
  mongodbUri: process.env.MONGODB_URI,
  dbName: process.env.DB_NAME || 'summitsgo',
  jwtSecret: process.env.JWT_SECRET,
  // hanya dipakai skrip seed untuk akun admin; kosong = akun admin tidak dibuat
  adminPassword: (process.env.ADMIN_PASSWORD ?? '').length >= 12 ? process.env.ADMIN_PASSWORD : '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  dnsServers: (process.env.DNS_SERVERS || '')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean),
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // alamat frontend, dipakai menyusun tautan undangan checklist (/join/:code); bawaan = origin CORS pertama
  frontendUrl: (process.env.FRONTEND_URL || (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',')[0].trim()).replace(/\/+$/, ''),
  // alamat backend yang dibuka browser; dipakai menyusun URL lengkap foto karena frontend ada di origin lain
  // Di Vercel bawaannya domain produksi proyek (variabel sistem VERCEL_PROJECT_PRODUCTION_URL)
  publicUrl: (
    process.env.PUBLIC_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://localhost:${port}`)
  ).replace(/\/+$/, ''),
  // folder foto lama (sebelum foto pindah ke MongoDB/GridFS); hanya untuk melayani berkas lama saat pengembangan
  uploadDir: path.resolve(BACKEND_ROOT, process.env.UPLOAD_DIR || 'uploads'),
  // Midtrans (Fase 9). Server Key hanya di .env, tidak pernah dikirim ke frontend atau di-commit.
  // Kosong = checkout ditolak 502 PAYMENT_FAILED; isProduction false = mode sandbox.
  midtrans: {
    serverKey: process.env.MIDTRANS_SERVER_KEY ?? '',
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    // alamat publik webhook (mis. https://xxxx.ngrok-free.app/api/v1/billing/webhook). Diisi = dikirim ke Midtrans
    // di setiap transaksi (X-Override-Notification), jadi URL notifikasi di dashboard tidak perlu diubah-ubah.
    notificationUrl: (process.env.MIDTRANS_NOTIFICATION_URL ?? '').trim(),
  },
  // Email pengingat lewat API transaksional Brevo. Kosong = email tidak dikirim; pengingat di aplikasi tetap jalan.
  // EMAIL_FROM harus alamat pengirim yang sudah diverifikasi di dashboard Brevo (Senders).
  email: {
    brevoApiKey: (process.env.BREVO_API_KEY ?? '').trim(),
    from: (process.env.EMAIL_FROM ?? '').trim(),
    fromName: (process.env.EMAIL_FROM_NAME || 'SummitsGo').trim(),
  },
  // Vercel Cron mengirim header "Authorization: Bearer <CRON_SECRET>". Kosong = endpoint cron menolak semua panggilan.
  cronSecret: (process.env.CRON_SECRET ?? '').trim(),
}

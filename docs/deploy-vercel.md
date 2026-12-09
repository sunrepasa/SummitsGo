# Deploy SummitsGo ke Vercel

SummitsGo di-deploy sebagai **dua proyek Vercel dari satu repo GitHub**:

| Proyek Vercel | Root Directory | Isi |
|---|---|---|
| `summitsgo` (frontend) | `frontend` | React + Vite, halaman web/PWA |
| `summitsgo-api` (backend) | `backend` | Express sebagai serverless function (`backend/api/index.js`) |

Database tetap **MongoDB Atlas**. Foto (logbook, promosi) juga disimpan di MongoDB lewat GridFS
(koleksi `photos.files` dan `photos.chunks`), jadi tidak perlu layanan penyimpanan lain.

> Nama proyek di atas hanya contoh. Alamatnya nanti `https://<nama-proyek>.vercel.app`.

---

## 1. Siapkan MongoDB Atlas

1. Atlas → **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`).
   Alamat IP server Vercel berubah-ubah, jadi tidak bisa didaftarkan satu per satu.
   Keamanan tetap dijaga oleh username/password database di connection string.
2. Atlas → **Database Access**: pastikan user database punya password kuat.
3. Salin connection string (`mongodb+srv://...`). **Jangan** di-commit ke Git.

## 2. Deploy backend (lakukan duluan)

1. Vercel → **Add New → Project** → pilih repo SummitsGo.
2. **Root Directory**: `backend`. Framework Preset: **Other** (sudah diatur `backend/vercel.json`).
3. **Environment Variables** (isi di Vercel, bukan di file):

| Nama | Isi |
|---|---|
| `MONGODB_URI` | connection string Atlas |
| `DB_NAME` | `summitsgo` |
| `JWT_SECRET` | teks acak minimal 32 karakter (boleh sama dengan `.env` lokal) |
| `JWT_EXPIRES_IN` | `30d` |
| `CORS_ORIGIN` | alamat frontend, mis. `https://summitsgo.vercel.app` (isi setelah langkah 3; sementara boleh `http://localhost:5173`) |
| `FRONTEND_URL` | sama dengan `CORS_ORIGIN` |
| `MIDTRANS_SERVER_KEY` | Server Key sandbox Midtrans |
| `MIDTRANS_IS_PRODUCTION` | `false` |
| `MIDTRANS_NOTIFICATION_URL` | `https://<alamat-backend>/api/v1/billing/webhook` |

`PUBLIC_URL` boleh dikosongkan: otomatis memakai domain produksi proyek backend.
`PORT`, `UPLOAD_DIR`, `DNS_SERVERS`, `ADMIN_PASSWORD` tidak perlu diisi di Vercel.

4. **Deploy**. Cek: buka `https://<alamat-backend>/api/v1/health`, harus membalas JSON.

## 3. Deploy frontend

1. Vercel → **Add New → Project** → repo yang sama.
2. **Root Directory**: `frontend`. Framework Preset: **Vite**.
3. **Environment Variables**:

| Nama | Isi |
|---|---|
| `VITE_API_URL` | `https://<alamat-backend>/api/v1` |

4. **Deploy**. `frontend/vercel.json` mengarahkan semua alamat ke `index.html`, jadi membuka
   `/mountain/batur` langsung atau me-refresh halaman tidak menghasilkan 404.

## 4. Sambungkan keduanya

1. Kembali ke proyek **backend** → Settings → Environment Variables → isi `CORS_ORIGIN` dan
   `FRONTEND_URL` dengan alamat frontend yang sebenarnya.
2. Backend → **Deployments** → **Redeploy** (variabel baru baru dipakai setelah deploy ulang).
3. Buka frontend, coba masuk, buka detail gunung, dan unggah foto logbook.

## 5. Midtrans

Kunci Server Midtrans punya izin per produk. Backend memanggil Snap (buat transaksi), Core API
`/charge` dan `/status`, serta `/cancel`, jadi kunci yang dipakai harus punya izin:

| Izin | Pilihan |
|---|---|
| Snap Checkout | Tulis |
| API Inti | Tulis |
| Batalkan transaksi | Tulis |
| Lainnya (Tautan Pembayaran, Penagihan, Langganan, Kedaluwarsa, Pengembalian dana, Saldo) | Tidak ada |

Kunci tanpa izin API Inti membuat `/charge` dibalas 403 `Access denied` (pembayaran jatuh ke Snap).
Client Key tidak dipakai SummitsGo.

- Webhook kini bisa sampai karena backend punya alamat publik. `MIDTRANS_NOTIFICATION_URL`
  dikirim di setiap transaksi, jadi **Payment Notification URL** di dashboard Midtrans boleh
  dikosongkan atau diisi alamat yang sama.
- Redirect setelah bayar diatur oleh backend (`callbacks.finish`), jadi **Redirection URLs**
  di Snap Preferences tidak perlu diubah.
- Uji bayar: buat pembayaran, lalu bayar lewat simulator sandbox Midtrans. Status di SummitsGo
  berubah menjadi lunas setelah webhook diterima.

## Batasan yang perlu diketahui

- **Ukuran unggahan**: Vercel membatasi isi satu permintaan sekitar 4,5 MB. Foto logbook
  dikecilkan otomatis di browser (maks. 1600 px, WebP) sebelum diunggah; gambar promosi sudah
  dibatasi 1 MB per gambar. Berkas GPX yang sangat besar (> 4 MB) bisa ditolak.
- **Jeda pertama (cold start)**: permintaan pertama setelah lama tidak dipakai bisa lebih lambat
  beberapa detik karena server serverless menyalakan diri dan menyambung ke MongoDB.
- **Kuota Atlas gratis (M0) 512 MB**, dipakai bersama data dan foto. Dengan foto yang sudah
  dikecilkan (sekitar 150-400 KB), cukup untuk ribuan foto.
- Cache prakiraan cuaca BMKG disimpan di memori, jadi di serverless lebih sering diambil ulang.
  Tidak mengganggu fungsi, hanya sedikit lebih lambat saat cache kosong.

## Pengembangan lokal tetap sama

`npm run dev` di `backend` dan `frontend` berjalan seperti biasa. Foto baru di lokal juga
tersimpan di MongoDB (database dari `.env`), bukan lagi di folder `backend/uploads`.

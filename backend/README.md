# SummitsGo Backend

REST API untuk SummitsGo Web, aplikasi teman pendakian gunung. Dibangun dengan **Express 5 + MongoDB (Mongoose)**,
autentikasi **JWT**, pembayaran **Midtrans**, cuaca **BMKG**. Frontend (`../frontend`) adalah proyek terpisah yang hanya
berkomunikasi lewat API ini.

- Prefiks semua endpoint: `/api/v1` (contoh: `http://localhost:3000/api/v1/mountains`)
- Online: `https://summitsgo-api.vercel.app/api/v1` (Vercel serverless + MongoDB Atlas)
- Format data: JSON, nama field camelCase, `id` berupa string (gunung memakai slug, misalnya `batur`)
- Format error: `{ "message": "...", "code": "..." }`

## Menjalankan di laptop

Butuh Node.js 20 ke atas dan database MongoDB (Atlas gratis M0 cukup).

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# isi .env (lihat tabel di bawah)
npm run seed                # isi data awal; HANYA untuk database baru/kosong
npm run dev                 # server di http://localhost:3000/api/v1, restart otomatis saat file berubah
```

Cek server hidup: buka `http://localhost:3000/api/v1/health`, harus muncul `"database": "connected"`.

> Database Atlas yang dipakai aplikasi online sudah berisi data asli dan sudah dibersihkan dari data uji
> (10 Des 2026). Jangan menjalankan `npm run seed` ke database itu: seed membuat ulang akun `admin` lama
> dan menimpa akun `sayz` yang sekarang akun pribadi, lalu mengisinya dengan data demo.
>
> Backend lokal yang `.env`-nya memakai `MONGODB_URI` Atlas ini menulis ke database online yang sama.
> Untuk menjalankan koleksi Postman atau uji coba yang membuat data, pakai database lain (ubah `DB_NAME`).

## Variabel lingkungan (`.env`)

| Variabel | Wajib | Contoh | Keterangan |
| --- | --- | --- | --- |
| `PORT` | tidak | `3000` | Port server (tidak dipakai di Vercel) |
| `MONGODB_URI` | ya | `mongodb+srv://user:sandi@cluster.mongodb.net/` | String koneksi dari Atlas |
| `DB_NAME` | tidak | `summitsgo` | Nama database |
| `DNS_SERVERS` | tidak | `8.8.8.8,1.1.1.1` | Isi hanya bila muncul error `querySrv ECONNREFUSED` |
| `JWT_SECRET` | ya | (acak, minimal 32 karakter) | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | tidak | `30d` | Masa berlaku token; panjang agar pendaki tetap masuk saat offline |
| `CORS_ORIGIN` | tidak | `http://localhost:5173` | Alamat frontend yang diizinkan, pisahkan dengan koma |
| `FRONTEND_URL` | tidak | `http://localhost:5173` | Alamat frontend untuk tautan undangan dan halaman bayar. Kosong = origin pertama di `CORS_ORIGIN` |
| `PUBLIC_URL` | tidak | `http://localhost:3000` | Alamat backend untuk menyusun URL foto. Di Vercel boleh kosong (otomatis `VERCEL_PROJECT_PRODUCTION_URL`) |
| `UPLOAD_DIR` | tidak | `uploads` | Folder foto lama di disk; foto baru disimpan di MongoDB (GridFS) |
| `ADMIN_PASSWORD` | tidak | (minimal 12 karakter) | Hanya untuk seed database baru. Kosong = akun admin tidak dibuat. Jangan diisi untuk database online. |
| `MIDTRANS_SERVER_KEY` | untuk Pro | (dari dasbor Midtrans Sandbox) | Izin kunci: Snap Checkout, API Inti, Batalkan transaksi (Tulis) |
| `MIDTRANS_IS_PRODUCTION` | tidak | `false` | `false` = Sandbox, tanpa uang sungguhan |
| `MIDTRANS_NOTIFICATION_URL` | tidak | `https://summitsgo-api.vercel.app/api/v1/billing/webhook` | Alamat webhook yang dikirim ke Midtrans di tiap transaksi |

`.env` tidak boleh masuk Git (sudah ada di `.gitignore`). Di Vercel, `MONGODB_URI`, `JWT_SECRET`, dan
`MIDTRANS_SERVER_KEY` ditandai **Sensitive**.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan (nodemon) |
| `npm start` | Server tanpa restart otomatis |
| `npm run seed` | Isi data awal: gunung Bali, jalur, akun `sayz` dan admin, template checklist bawaan, data demo `sayz` |
| `npm run clean:admin-payments` | Hapus pembayaran uji milik akun Admin |
| `npm run make-admin -- <username>` | Jadikan akun yang sudah daftar sebagai Admin. Tanpa `--apply` hanya uji coba. Tambah `--username <baru>` untuk sekaligus ganti username, termasuk ke nama yang dikunci (`admin`, `summitsgo`, `admin_summitsgo`). |
| `npm test` | Uji otomatis (Jest + Supertest). Pakai `npm test`, bukan `npx jest` (proyek memakai ESM) |

### Akun Admin di aplikasi online

Admin aplikasi online dibuat dengan mendaftar biasa lalu `npm run make-admin` (username-nya tidak ditulis di repo).
Password tidak pernah ditulis di dokumen atau kode. Untuk menambah Admin baru:

1. Daftar akun di aplikasi (username sementara bebas).
2. `npm run make-admin -- <username>` untuk mengecek, lalu ulangi dengan `--apply`.
3. Logout lalu login lagi supaya menu Admin muncul.

### Akun hasil seed (hanya database baru/lokal)

Akun di bawah tidak ada di database online. Username `sayz` di sana milik akun pribadi, bukan akun demo.

| Peran | Username | Email | Sandi |
| --- | --- | --- | --- |
| user | `sayz` | `sayz@email.com` | `rahasia123` |
| admin | `admin` | `admin@summitsgo.id` | nilai `ADMIN_PASSWORD` di `.env` |

## Pengujian otomatis

```bash
npm test
```

- 332 uji di 24 file, semua lulus.
- Memakai **MongoDB di memori** (`mongodb-memory-server`), jadi **tidak menyentuh database Atlas**.
- Midtrans, BMKG, dan wilayah.id dipalsukan (mock), jadi uji tidak butuh internet setelah unduhan pertama.
- Pembuat data uji ada di `tests/helpers/factory.js`.

Uji manual: koleksi Postman `postman/SummitsGo API.postman_collection.json` (request #1 sampai #160, folder A sampai K).
Koleksi ini memakai akun seed (`sayz` dan `admin`), jadi jalankan ke database hasil seed, bukan database online.

## Struktur folder

```
backend/
├── api/index.js          Pintu masuk Vercel: sambungkan MongoDB (ensureDb) lalu jalankan Express
├── vercel.json           Arahkan semua request ke /api
├── src/
│   ├── server.js         Jalankan di laptop: sambung database lalu buka port
│   ├── app.js            Rakit Express: CORS, JSON, route, penanganan error
│   ├── config/           env, koneksi MongoDB, paket Pro (plans), tautan mitra
│   ├── models/           Skema Mongoose, satu file per collection
│   ├── routes/           Peta URL → middleware → controller
│   ├── controllers/      Logika tiap endpoint (admin*.controller.js untuk Area Admin)
│   ├── middleware/       auth, optionalAuth, requireAdmin, validate (zod), rateLimit, upload, errorHandler
│   ├── utils/            schemas, serializer, photos (GridFS), midtrans, paymentSync, bmkg, regions, notify, plan, ...
│   ├── scripts/          Skrip perawatan (cleanAdminPayments)
│   └── seed/             Skrip data awal dan datanya
├── postman/              Koleksi Postman
└── tests/                Uji otomatis
```

## Endpoint

"User" = wajib header `Authorization: Bearer <token>`. "Admin" = token akun ber-role admin. "Opsional" = boleh tanpa
token; kalau ada, jawabannya menyesuaikan (misalnya `likedByMe`). Spesifikasi lengkap ada di SRS/SDS Bagian 3.3 dan
bagian Revisi.

### Umum, akun, dan gunung

| Method | Path | Token | Keterangan |
| --- | --- | --- | --- |
| GET | `/health` | tidak | Ping database: `database: connected/disconnected` |
| POST | `/auth/register`, `/auth/login` | tidak | Dibatasi rate limit |
| GET | `/users/username-available?username=` | tidak | |
| PATCH | `/users/me` | User | Admin tidak bisa membuat profilnya publik (403) |
| PUT | `/users/me/password` | User | |
| DELETE | `/users/me` | User | Admin tidak bisa menghapus akunnya sendiri (403) |
| GET / PUT / DELETE | `/users/me/saved-mountains/:mountainId` | User | |
| GET | `/users/search?q=&checklistId=&limit=` | User | |
| GET | `/mountains`, `/mountains/provinces`, `/mountains/recommended` | tidak | |
| GET | `/mountains/:id`, `/mountains/:id/routes` | tidak | |
| GET | `/mountains/:id/weather` | tidak | Prakiraan BMKG; `available: false` bila desa belum dipilih |
| GET / POST | `/mountains/:id/reviews` | tidak / User | Ulasan baru menunggu moderasi |
| GET | `/public/mountains/:id/routes/:routeName/map` | tidak | Data peta jalur, termasuk `contact` basecamp untuk tombol SOS (`null` bila belum diisi) |
| GET | `/promotions` | tidak | Slide beranda yang tayang |
| POST | `/promotions/:id/click` | tidak | Hitung klik slide → 204 |
| GET | `/affiliate-links` | tidak | Tautan toko mitra (masih contoh) |
| GET | `/photos/:file` | tidak | Foto dari GridFS, cache 1 tahun |

### Logbook dan halaman publik

| Method | Path | Token | Keterangan |
| --- | --- | --- | --- |
| GET | `/logbooks/me`, `/logbooks/drafts` | User | |
| POST | `/logbooks/drafts` (`mountainId`, `route`, `startDate`, `endDate`) | User | Pendakian terekam di peta yang sampai puncak → draf. Kirim ulang pendakian yang sama mengembalikan id yang sama (`status: draft/confirmed`) |
| POST / DELETE | `/logbooks/drafts/:id/confirm`, `/logbooks/drafts/:id` | User | |
| POST | `/logbooks` (multipart, field `photo`) | User | |
| GET / PUT / DELETE | `/logbooks/:id` | User | |
| POST | `/logbooks/:id/photos` (multipart, field `photo`) | User | Batas foto mengikuti paket |
| PATCH | `/logbooks/:id/visibility` | User | Admin tidak bisa mempublikkan (403) |
| POST / DELETE | `/logbooks/:id/like` | User | |
| GET | `/public/users/:username` | Opsional | Profil Admin selalu 404 |
| GET | `/public/entries/:slug` | Opsional | |
| PUT / DELETE | `/public/entries/:slug/like` | User | |

### Checklist, undangan, notifikasi

| Method | Path | Token | Keterangan |
| --- | --- | --- | --- |
| GET / POST | `/checklists` | User | Batas checklist aktif mengikuti paket |
| GET / DELETE | `/checklists/:id` | User | Hapus: hanya Ketua |
| GET | `/checklist-templates` | User | |
| POST | `/checklists/:id/template` | User | Hanya Ketua |
| POST | `/checklists/:id/items` | User | |
| PATCH / DELETE | `/checklists/:id/items/:itemId` | User | |
| POST / DELETE | `/checklists/:id/items/:itemId/claim` | User | |
| DELETE | `/checklists/:id/members/:memberId` | User | Ketua mengeluarkan, anggota keluar sendiri |
| POST | `/checklists/:id/invite-link`, `/checklists/:id/invitations` | User | Hanya Ketua |
| DELETE | `/checklists/:id/invitations/:invitationId` | User | Hanya Ketua |
| GET | `/invitations/me` | User | |
| POST | `/invitations/:id/accept`, `/invitations/:id/decline` | User | |
| GET | `/invites/:code` | Opsional | |
| POST | `/invites/:code/join` | User | |
| GET | `/notifications`, `/notifications/unread-count` | User | |
| PATCH | `/notifications/:id/read` | User | |
| POST | `/notifications/read-all` | User | |
| DELETE | `/notifications/:id`, `/notifications` (`?status=read`) | User | |

### Paket Pro dan pembayaran

| Method | Path | Token | Keterangan |
| --- | --- | --- | --- |
| GET | `/billing/plans` | tidak | `pro_30`, `pro_365` dan batas Free/Pro |
| GET | `/billing/me` | User | Status Pro dan pemakaian |
| POST | `/billing/checkout` | User | Body `{ plan, method? }`; `method`: `qris`, `bca_va`, `bni_va`, `bri_va`, `permata_va`, `mandiri_bill`; tanpa `method` = Snap. Admin 403 |
| GET | `/billing/payments` | User | Riwayat pembayaran |
| GET | `/billing/payments/:id` | User | Detail + instruksi bayar; cocokkan status ke Midtrans (maks 1x per 8 detik) |
| POST | `/billing/payments/:id/cancel` | User | 409 `NOT_PENDING` bila sudah tidak menunggu |
| POST | `/billing/webhook` | tidak | Dipanggil Midtrans; signature diperiksa |

### Area Admin (semua butuh token Admin, prefiks `/admin`)

| Kelompok | Endpoint |
| --- | --- |
| Gunung & jalur | `POST/PUT/PATCH/DELETE /mountains...` (lewat `/mountains`, Admin), `GET /admin/mountains`, `POST /admin/mountains/cover`, `POST /admin/routes/gpx-preview`, `POST /mountains/:id/routes`, `PUT/DELETE /routes/:routeId` |
| Cuaca | `GET /admin/regions?parent=`, `GET /admin/weather/preview?adm4=` |
| Moderasi ulasan | `GET /admin/reviews` (`status`, `decision`), `PATCH /admin/reviews/:id` |
| Pengguna | `GET /admin/users`, `GET /admin/users/:id`, `POST/DELETE /admin/users/:id/warnings`, `POST /admin/users/:id/disable`, `/enable`, `POST /admin/users/:id/pro` |
| Konten publik | `GET /admin/public/entries[/:id]`, `POST .../hide`, `.../show`; `GET /admin/public/profiles[/:userId]`, `POST .../hide`, `.../show` |
| Template checklist | `GET/POST /admin/checklist-templates`, `PUT/DELETE /:id`, `PATCH /:id/visibility`, `POST /:id/duplicate` |
| Promosi | `GET/POST /admin/promotions`, `PUT /admin/promotions/order`, `PUT/DELETE /:id`, `PATCH /:id/publish` |
| Pengumuman | `GET/POST /admin/announcements`, `GET /recipients-count`, `GET /:id`, `POST /:id/withdraw` |
| Dasbor & laporan | `GET /admin/stats`, `GET /admin/reports/mountains` |
| Pembayaran | `GET /admin/payments`, `POST /admin/payments/:id/sync` |

## Kode error

| code | HTTP | Kapan |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Input tidak valid |
| `INVALID_CREDENTIALS` | 401 / 400 | Login salah (401); sandi lama salah saat ganti sandi (400) |
| `INVALID_SIGNATURE` | 400 | Webhook Midtrans dengan signature salah |
| `UNAUTHORIZED` | 401 | Token hilang, salah, kedaluwarsa, atau akunnya sudah dihapus |
| `FORBIDDEN` | 403 | Tidak berhak (termasuk tindakan yang dilarang untuk akun Admin) |
| `ACCOUNT_DISABLED` | 403 | Akun dinonaktifkan Admin |
| `ENTRY_HIDDEN_BY_ADMIN` | 403 | Mempublikkan entri yang disembunyikan Admin |
| `PLAN_LIMIT` | 403 | Batas paket Free tercapai saat menambah data baru |
| `NOT_FOUND`, `USER_NOT_FOUND`, `ITEM_NOT_FOUND` | 404 | Data tidak ada |
| `WARNING_NOT_FOUND` | 404 | Peringatan yang ditarik tidak ada |
| `USERNAME_TAKEN`, `EMAIL_TAKEN` | 409 | Sudah dipakai akun lain |
| `USERNAME_COOLDOWN` | 409 | Ganti username sebelum 7 hari |
| `ALREADY_REVIEWED` | 409 | Sudah menulis ulasan untuk gunung itu |
| `PHOTO_LIMIT` | 409 | Foto logbook sudah penuh |
| `ALREADY_CLAIMED` | 409 | Barang checklist sudah diklaim anggota lain |
| `ALREADY_MEMBER`, `ALREADY_INVITED` | 409 | Sudah anggota atau masih punya undangan pending |
| `MOUNTAIN_NAME_TAKEN`, `TEMPLATE_NAME_TAKEN` | 409 | Nama sudah dipakai |
| `MOUNTAIN_IN_USE` | 409 | Gunung sudah dipakai pengguna (arsipkan saja) |
| `PROMOTION_SLOTS_FULL` | 409 | Slide aktif sudah maksimal |
| `ALREADY_WITHDRAWN` | 409 | Pengumuman sudah ditarik |
| `ALREADY_DISABLED`, `NOT_DISABLED` | 409 | Status akun sudah sesuai permintaan |
| `NOT_PRO` | 409 | Mencabut Pro dari pengguna yang tidak Pro |
| `NOT_PENDING` | 409 | Membatalkan pembayaran yang sudah tidak menunggu |
| `RATE_LIMITED` | 429 | Terlalu banyak percobaan login, daftar, atau ganti sandi |
| `INTERNAL_ERROR` | 500 | Kesalahan di server |
| `PAYMENT_FAILED` | 502 | Midtrans gagal saat checkout, batal, atau sinkron |
| `WEATHER_UNAVAILABLE` | 502 | BMKG atau wilayah.id tidak bisa dihubungi |
| `DB_UNAVAILABLE` | 503 | Server (Vercel) tidak bisa tersambung ke MongoDB |

## Aturan penting

- Endpoint tamu (gunung, peta, ulasan, profil publik) tidak pernah membalas 401, walau token yang dikirim rusak.
- `role` tidak bisa dikirim dari klien. Akun admin dibuat lewat `npm run make-admin` (atau `npm run seed` untuk database baru).
- Ulasan baru berstatus `pending` dan baru tampil setelah disetujui admin. Rating gunung dihitung dari ulasan yang disetujui.
- Data yang belum terverifikasi (harga, kontak, koordinat jalur) sengaja dibiarkan `null`, bukan ditebak.
- Backend tidak menyimpan posisi pengguna. Live Location dan peta offline ada di browser.
- Batas paket Free hanya diperiksa saat menambah data. Saat Pro berakhir, data yang sudah ada tidak pernah dihapus.
- Foto disimpan di MongoDB GridFS dan database menyimpan path relatif; URL lengkap disusun saat data dikirim.
- Lencana dihitung dari aturan, tidak disimpan. `utils/badges.js` hanya dipakai untuk notifikasi `badge_earned`.
- Akun Admin tidak bisa membeli Pro, mempublikkan profil/logbook, atau menghapus akunnya sendiri.

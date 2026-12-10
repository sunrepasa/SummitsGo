<p align="center">
  <img src="frontend/public/og-image.jpg" alt="SummitsGo, teman pendakianmu" width="100%">
</p>

<p align="center">
  <b>Aplikasi web (PWA) teman pendakian gunung</b><br>
  Info jalur dan basecamp, prakiraan cuaca BMKG, peta offline dengan Live Location, checklist kelompok, dan logbook pendakian.
</p>

<p align="center">
  <a href="https://summitsgo.vercel.app"><img alt="Buka aplikasi" src="https://img.shields.io/badge/Buka_aplikasi-summitsgo.vercel.app-2f5d46?style=for-the-badge"></a>
  <a href="https://summitsgo-api.vercel.app/api/v1/health"><img alt="Status API" src="https://img.shields.io/badge/API-online-3f7a5a?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white">
  <img alt="Vercel" src="https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-siap_offline-5A0FC8?logo=pwa&logoColor=white">
</p>

---

## Daftar isi

- [Tentang](#tentang)
- [Fitur](#fitur)
- [Arsitektur](#arsitektur)
- [Teknologi](#teknologi)
- [Menjalankan di laptop](#menjalankan-di-laptop)
- [Struktur repo](#struktur-repo)
- [Pengujian](#pengujian)
- [Dokumentasi](#dokumentasi)
- [Tim](#tim)
- [Hak cipta](#hak-cipta)

## Tentang

SummitsGo membantu pendaki merencanakan dan mencatat pendakian di gunung-gunung Bali. Pendaki bisa melihat
kondisi jalur, menyiapkan barang bersama kelompok, membawa peta yang tetap berjalan tanpa sinyal, lalu menyimpan
catatan pendakiannya. Data yang belum terverifikasi (harga tiket, kontak basecamp, koordinat) sengaja dibiarkan
kosong, bukan ditebak.

Proyek ini dibuat untuk mata kuliah **Pemrograman Web Lanjutan, Universitas Primakara**.

## Fitur

### Untuk pendaki

| Fitur | Keterangan |
| --- | --- |
| Cari gunung | Daftar gunung dengan status jalur, tingkat kesulitan, rating, dan pencarian |
| Detail gunung | Info pendakian, status gunung api, kontak darurat, jalur beserta basecamp dan pos |
| Cuaca BMKG | Prakiraan cuaca dari desa basecamp |
| Peta jalur | Garis jalur dari GPX, pos, dan puncak; bisa diunduh untuk dipakai offline |
| Sesi pendakian | Live Location, jarak ke pos berikutnya, peringatan keluar jalur, tombol SOS, mode hemat baterai |
| Checklist kelompok | Daftar barang bersama lewat kode undangan, pembagian barang per anggota |
| Logbook | Catatan pendakian dengan foto, verifikasi dari sesi pendakian, halaman publik yang bisa dibagikan |
| Ulasan dan lencana | Ulasan gunung yang dimoderasi, lencana dari ketinggian dan jumlah pendakian |
| Notifikasi | Pengingat rencana, status ulasan, lencana baru, perubahan status gunung |
| Paket Pro | Pembayaran lewat Midtrans (QRIS dan Virtual Account) |

### Untuk Admin

| Fitur | Keterangan |
| --- | --- |
| Gunung dan jalur | Tambah dan ubah data, unggah foto sampul, impor GPX yang otomatis mengisi koordinat dan pos |
| Moderasi | Antrean ulasan, riwayat keputusan, alasan penolakan |
| Pengguna | Peringatan, nonaktifkan akun, sembunyikan profil |
| Konten | Slide promosi beranda, pengumuman, template checklist |
| Pembayaran | Riwayat pembayaran, beri atau cabut Pro, sinkron dengan Midtrans |

## Arsitektur

```mermaid
flowchart LR
    U["Pendaki / Admin<br>(browser, PWA)"] --> F["Frontend<br>React + Vite"]
    F -- "REST /api/v1 + JWT" --> B["Backend<br>Express 5"]
    B --> DB[("MongoDB Atlas<br>data + foto GridFS")]
    B --> BMKG["BMKG<br>prakiraan cuaca"]
    B --> MT["Midtrans<br>pembayaran"]
    F -. "service worker" .-> C[("Cache browser<br>peta & data offline")]
```

Posisi pengguna tidak pernah dikirim ke server. Live Location dan peta offline berjalan sepenuhnya di browser.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, motion, Leaflet, service worker |
| Backend | Node.js 20+, Express 5, Mongoose, Zod, JWT, Multer, GridFS |
| Database | MongoDB Atlas |
| Layanan luar | BMKG (cuaca), Midtrans Sandbox (pembayaran), OpenStreetMap (peta) |
| Pengujian | Jest + Supertest, koleksi Postman |
| Deploy | Vercel (frontend dan backend sebagai dua proyek terpisah) |

## Menjalankan di laptop

Butuh **Node.js 20+** dan sebuah database MongoDB.

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
npm run dev              # http://localhost:3000/api/v1

# 2. Frontend (terminal baru)
cd frontend
npm install
npm run dev              # http://localhost:5173
```

Isi `backend/.env` sesuai tabel di [backend/README.md](backend/README.md), lalu buat `frontend/.env` berisi
`VITE_API_URL=http://localhost:3000/api/v1`. Untuk database yang masih kosong, jalankan `npm run seed` di folder
`backend` supaya data gunung dan akun contoh terisi.

> [!WARNING]
> Jangan menjalankan `npm run seed` atau koleksi Postman ke database yang dipakai aplikasi online.
> Gunakan database terpisah untuk uji coba.

## Struktur repo

```text
SummitsGo/
├── frontend/          Aplikasi React (PWA)
│   ├── src/           Halaman, komponen, data lencana, utilitas peta
│   └── public/        Ikon, gambar lencana, service worker
└── backend/           REST API Express
    ├── src/           Model, controller, route, middleware, utilitas, skrip
    ├── tests/         Uji otomatis Jest
    └── postman/       Koleksi Postman
```

## Pengujian

```bash
cd backend && npm test                      # Jest + Supertest, memakai database di memori
cd frontend && npm run lint && npm run build
```

Koleksi Postman di `backend/postman/` berisi request bernomor untuk semua endpoint.

## Dokumentasi

| Berkas | Isi |
| --- | --- |
| [backend/README.md](backend/README.md) | Variabel lingkungan, perintah, struktur folder, semua endpoint, kode error |
| [frontend/README.md](frontend/README.md) | Struktur frontend, peta halaman, variabel lingkungan |

Dokumen SRS/SDS dan revisinya disimpan sebagai dokumen tim di luar repo.

## Tim

| Peran | Nama |
| --- | --- |
| Project Lead, dokumen SRS/SDS | Fajar |
| Frontend | Gilang |
| Backend & API | Yoga |

## Hak cipta

© 2026 Tim SummitsGo. Seluruh hak dilindungi. Kode ini dibuat untuk tugas kuliah dan boleh dibaca sebagai
referensi belajar, tetapi tidak boleh disalin, dipakai ulang, atau diterbitkan ulang tanpa izin tertulis dari tim.

Data peta © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL). Data cuaca dari
[BMKG](https://www.bmkg.go.id).

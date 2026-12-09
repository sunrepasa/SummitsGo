# SummitsGo

Aplikasi web (PWA) teman pendakian gunung: data gunung dan jalur, cuaca BMKG, peta offline dan Live Location,
checklist barang kolaboratif, logbook pendakian dengan halaman publik, ulasan, lencana, notifikasi, paket Pro
(Midtrans), dan Area Admin. Tugas mata kuliah Pemrograman Web Lanjutan, Universitas Primakara.

| Bagian | Teknologi | Online |
| --- | --- | --- |
| `frontend/` | React 19, Vite, Tailwind CSS 4, React Router 7, motion | https://summitsgo.vercel.app |
| `backend/` | Express 5, MongoDB Atlas (Mongoose), JWT, Midtrans, BMKG | https://summitsgo-api.vercel.app/api/v1 |

## Tim

| Peran | Nama |
| --- | --- |
| Project Lead, dokumen SRS/SDS | Fajar |
| Frontend | Gilang |
| Backend & API | Yoga |

## Menjalankan di laptop

```bash
# terminal 1
cd backend
npm install
npm run dev          # http://localhost:3000/api/v1 (isi backend/.env dulu, lihat backend/README.md)

# terminal 2
cd frontend
npm install
npm run dev          # http://localhost:5173 (isi frontend/.env: VITE_API_URL=http://localhost:3000/api/v1)
```

## Dokumentasi

| Berkas | Isi |
| --- | --- |
| [backend/README.md](backend/README.md) | Env, perintah, struktur folder, semua endpoint, kode error |
| [frontend/README.md](frontend/README.md) | Struktur frontend, peta halaman, env |
| [docs/deploy-vercel.md](docs/deploy-vercel.md) | Langkah deploy ke Vercel + MongoDB Atlas + Midtrans |
| `backend/postman/` | Koleksi Postman (request #1 sampai #160) |

Dokumen SRS/SDS, Revisi SRS, dan Panduan Belajar Backend disimpan sebagai dokumen tim di luar repo.

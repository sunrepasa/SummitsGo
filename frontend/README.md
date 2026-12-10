# SummitsGo Frontend

React 19 + Vite + Tailwind CSS 4. Semua data diambil dari backend (`../backend`) lewat axios; mode data mock sudah
dihapus.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # hasil di dist/
npm run lint
```

| Env | Bawaan | Keterangan |
| --- | --- | --- |
| `VITE_API_URL` | (wajib diisi) | Alamat API, mis. `http://localhost:3000/api/v1`. Di Vercel: `https://summitsgo-api.vercel.app/api/v1` |
| `VITE_MAP_TILE_URL`, `VITE_MAP_ATTRIBUTION` | OpenStreetMap | Sumber ubin peta (opsional) |

## Struktur

```
frontend/
├── api/share.js          Fungsi Vercel: pratinjau tautan (Open Graph) untuk /e, /u, /mountain, /join
├── vercel.json           Rewrite tautan berbagi ke /api/share, sisanya ke index.html (SPA)
├── public/               og-image.jpg, ikon, gambar lencana (badges/*.webp)
└── src/
    ├── api/              Satu file per kelompok endpoint (client.js = axios + token)
    ├── components/       Komponen per fitur (admin, checklist, logbook, map, mountain, settings, ui, ...)
    ├── context/          AuthContext (token di localStorage summitsgo_auth), ToastContext
    ├── data/             Data tetap di frontend (badgeCatalog.js = aturan lencana)
    ├── hooks/            Hook bersama
    ├── pages/user|admin|auth
    └── utils/            compressImage (2048 px), offlineMaps, badges, format, dll.
```

## Peta halaman

| Pengguna | Admin (`/admin/...`) |
| --- | --- |
| `/`, `/search`, `/mountain/:id`, `/mountain/:id/map` | Dasbor, `reviews` (+ `history`) |
| `/checklist`, `/checklist/:id`, `/join/:code` | `users`, `users/:id` (peringatan, nonaktifkan, beri Pro) |
| `/logbook`, `/logbook/:id`, `/dashboard`, `/profile` | `public/*` (entri dan profil publik) |
| `/u/:username`, `/e/:slug` (publik) | `templates/*`, `announcements/*`, `promotions/*` |
| `/pro`, `/pay/:id`, `/settings/*`, `/saved-maps`, `/notifications` | `mountains/*` (cuaca BMKG, foto sampul), `payments`, `account` |

## Catatan

- Foto dikecilkan di browser sebelum diunggah (`utils/compressImage.js`, sisi terpanjang 2048 px) karena batas body Vercel 4,5 MB.
- Peta offline disimpan di perangkat; batas Free 3 peta diperiksa di `MapPage.jsx`.
- Sesi pendakian (Mulai/Selesai, jejak, jam putar balik) disimpan di `localStorage` lewat `utils/hike.js` dan `hooks/useHikeSession.js`, jadi tetap jalan tanpa sinyal. Saat GPS mencatat puncak, draf dikirim ke `POST /logbooks/drafts`; bila offline diantre lalu dikirim saat online. Saat `npm run dev`, panel peta punya Mode demo untuk menggeser posisi palsu di sepanjang jalur.
- Mode hemat baterai di peta (`sg:batterySaver`): `useLiveLocation({ saver: true })` mengambil posisi dengan `getCurrentPosition` tiap 45 detik alih-alih `watchPosition`, layar boleh mati, dan tampilan 3D dimatikan. Ditawarkan lewat pemberitahuan saat baterai ≤ 20%.
- Lencana dihitung dari `src/data/badgeCatalog.js` (termasuk lencana Pro); tidak ada halaman Admin untuk lencana.
  Gambar lencana cukup ditaruh di `public/badges` dengan nama kunci lencana (mis. `wanderer-2.webp`) lalu
  `npm run badges` (otomatis juga sebelum `dev`/`build`). Panduan: `docs/prompts/03-lencana.md`.
- Bagian `<!-- meta:start -->` sampai `<!-- meta:end -->` di `index.html` diganti oleh `api/share.js`; jangan dihapus.

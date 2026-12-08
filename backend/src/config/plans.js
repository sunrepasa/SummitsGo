// Paket Pro dan batas Free/Pro (Revisi SRS, Monetisasi). Disimpan sebagai konfigurasi tetap, bukan
// collection, karena jarang berubah. Angka diputuskan tim 8 Des 2026; ubah di sini bila berubah.

// Pass sekali bayar, tanpa perpanjangan otomatis. amount selalu diambil dari sini, bukan dari klien.
export const PLANS = {
  pro_30: { label: 'Pro 30 hari', price: 19000, days: 30 },
  pro_365: { label: 'Pro 365 hari', price: 149000, days: 365 },
}

// null = tanpa batas. offlineMaps hanya diperiksa frontend (peta tersimpan di perangkat).
export const LIMITS = {
  free: { offlineMaps: 3, activeChecklists: 3, membersPerChecklist: 5, templates: 2, photosPerEntry: 3 },
  pro: { offlineMaps: null, activeChecklists: null, membersPerChecklist: 20, templates: null, photosPerEntry: 10 },
}

// Fitur yang tidak berupa angka; diperiksa frontend kecuali proBadge (isPro di profil publik)
export const PERKS = {
  free: { exclusivePosters: false, noWatermark: false, yearlyRecap: false, proBadge: false },
  pro: { exclusivePosters: true, noWatermark: true, yearlyRecap: true, proBadge: true },
}

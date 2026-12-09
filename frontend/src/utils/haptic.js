// Getar sangat singkat sebagai umpan balik sentuhan (hanya perangkat yang mendukung, umumnya Android).
// Tidak dijalankan bila pengguna memilih "kurangi gerakan".
export function haptic(ms = 8) {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    navigator.vibrate?.(ms)
  } catch {
    // beberapa browser melempar error bila belum ada interaksi pengguna; aman diabaikan
  }
}

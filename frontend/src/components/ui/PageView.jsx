// Wadah isi halaman. Animasi pindah halaman diatur TransitionRouter + index.css (potret layar bergeser,
// navigasi ber-kelas vt-nav-* tetap diam).
export default function PageView({ children, className = '' }) {
  return <div className={`page-view ${className}`}>{children}</div>
}

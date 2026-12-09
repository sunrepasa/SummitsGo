// Wadah isi halaman yang dianimasikan saat pindah halaman (view-transition-name "page", lihat
// TransitionRouter dan index.css). Navigasi di luar wadah ini tetap diam.
export default function PageView({ children, className = '' }) {
  return <div className={`page-view ${className}`}>{children}</div>
}

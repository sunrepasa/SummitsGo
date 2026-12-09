// Muncul saat digulir: elemen berkelas "reveal" diberi "is-visible" begitu masuk layar (sekali saja).
// Satu IntersectionObserver untuk seluruh aplikasi; elemen baru ditemukan lewat MutationObserver,
// jadi halaman cukup menambahkan className="reveal".
export function startReveal() {
  if (typeof IntersectionObserver === 'undefined') {
    document.documentElement.classList.add('no-reveal')
    return
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible')
          io.unobserve(e.target)
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  )
  const scan = (root) => {
    if (root.nodeType !== 1) return
    if (root.classList.contains('reveal') && !root.classList.contains('is-visible')) io.observe(root)
    root.querySelectorAll?.('.reveal:not(.is-visible)').forEach((el) => io.observe(el))
  }
  scan(document.body)
  new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true })
}

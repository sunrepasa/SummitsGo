// Scrollbar disembunyikan di seluruh app (index.css), jadi baris yang bergeser ke samping (chip filter,
// kartu cuaca, daftar gunung) tidak bisa digeser dengan mouse biasa. Di sini roda mouse vertikal di atas
// baris seperti itu diubah menjadi geseran ke samping. Bila baris sudah mentok di ujung, halaman
// tetap tergulir seperti biasa. Trackpad (yang sudah punya geser horizontal) tidak terpengaruh.
function horizontalScrollerOf(target) {
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1) continue
    const { overflowX } = getComputedStyle(el)
    if (overflowX === 'auto' || overflowX === 'scroll') return el
  }
  return null
}

export function startWheelScroll() {
  document.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      const el = horizontalScrollerOf(e.target)
      if (!el) return
      const max = el.scrollWidth - el.clientWidth
      const atEdge = (e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)
      if (atEdge) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    },
    { passive: false },
  )
}

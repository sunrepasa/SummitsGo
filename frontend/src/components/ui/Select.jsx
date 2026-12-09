import { Children, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Search } from 'lucide-react'

// Dropdown kustom pengganti <select>. API sama dengan <select> supaya pemakaian lama tidak perlu diubah:
// anak berupa <option value disabled>, onChange menerima { target: { value } }, plus id/disabled/aria-*.
// Panel dirender lewat portal (z-[70]) supaya tidak terpotong modal/sheet yang bisa digulir.
// plain = tanpa gaya kolom bawaan (untuk pemicu kecil seperti "Urutkan"); align = 'start' | 'end'.

const fieldBase =
  'flex w-full min-w-0 items-center gap-2 rounded-[11px] border border-line bg-paper px-[13px] py-[11px] text-left text-[12.5px] text-ink outline-none transition-[border-color,box-shadow] focus-visible:border-pine focus-visible:shadow-[0_0_0_3px_rgba(31,58,46,.12)] aria-invalid:border-warn disabled:cursor-not-allowed disabled:bg-stone disabled:text-mute md:text-[13px]'

const SEARCH_FROM = 9 // daftar sepanjang ini mendapat kolom cari
const PANEL_MAX = 300
const GAP = 6

// teks dari isi <option> ("Via ", nama) → "Via Sembalun"
const textOf = (node) =>
  node == null || typeof node === 'boolean'
    ? ''
    : Array.isArray(node)
      ? node.map(textOf).join('')
      : isValidElement(node)
        ? textOf(node.props.children)
        : String(node)

const normalize = (s) => s.toLocaleLowerCase('id-ID').normalize('NFD').replace(/[̀-ͯ]/g, '')

export default function Select({
  id,
  value,
  onChange,
  disabled = false,
  children,
  className = '',
  plain = false,
  align = 'start',
  name,
  ...rest
}) {
  const autoId = useId()
  const listId = `${id ?? autoId}-list`
  const triggerRef = useRef(null)
  const panelRef = useRef(null)
  const searchRef = useRef(null)
  const typeahead = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const [pos, setPos] = useState(null)

  const options = useMemo(
    () =>
      Children.toArray(children)
        .filter((c) => isValidElement(c) && c.type === 'option')
        .map((c) => ({ value: String(c.props.value ?? textOf(c.props.children)), label: textOf(c.props.children), disabled: Boolean(c.props.disabled) })),
    [children],
  )
  const current = String(value ?? '')
  const selected = options.find((o) => o.value === current) ?? null
  const placeholder = !selected || selected.value === ''
  const searchable = options.length >= SEARCH_FROM

  const visible = useMemo(() => {
    const q = normalize(query.trim())
    if (!q) return options
    // pilihan kosong ("Pilih ...") disembunyikan saat mencari
    return options.filter((o) => o.value !== '' && normalize(o.label).includes(q))
  }, [options, query])

  // letak panel: di bawah pemicu, pindah ke atas bila ruang bawah sempit; ikut bergeser saat digulir
  const place = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(Math.max(r.width, plain ? 200 : 0), vw - 16)
    const below = vh - r.bottom - GAP - 8
    const above = r.top - GAP - 8
    const up = below < Math.min(PANEL_MAX, 220) && above > below
    let left = align === 'end' ? r.right - width : r.left
    left = Math.max(8, Math.min(left, vw - width - 8))
    setPos({
      left,
      width,
      top: up ? undefined : r.bottom + GAP,
      bottom: up ? vh - r.top + GAP : undefined,
      maxHeight: Math.max(160, Math.min(PANEL_MAX, up ? above : below)),
      up,
    })
  }, [align, plain])

  const show = () => {
    if (disabled) return
    place()
    setQuery('')
    setActive(Math.max(0, options.findIndex((o) => o.value === current)))
    setOpen(true)
  }
  const hide = (refocus = true) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }
  const choose = (o) => {
    if (!o || o.disabled) return
    if (o.value !== current) onChange?.({ target: { value: o.value, id, name }, currentTarget: { value: o.value, id, name } })
    hide()
  }

  useLayoutEffect(() => {
    if (!open) return
    const onMove = () => place()
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open, place])

  // klik di luar pemicu dan panel menutup dropdown
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  useEffect(() => {
    // di layar sentuh kolom cari tidak langsung difokuskan, supaya keyboard tidak menutupi daftar
    if (open && searchable && !window.matchMedia('(pointer: coarse)').matches) searchRef.current?.focus({ preventScroll: true })
  }, [open, searchable])

  // pilihan aktif selalu terlihat di dalam panel
  useEffect(() => {
    if (!open || active < 0) return
    panelRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const move = (from, step) => {
    if (!visible.length) return -1
    let i = from
    for (let n = 0; n < visible.length; n += 1) {
      i = (i + step + visible.length) % visible.length
      if (!visible[i].disabled) return i
    }
    return from
  }

  const onKeyDown = (e) => {
    const key = e.key
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        e.preventDefault()
        show()
      }
      return
    }
    if (key === 'Escape') {
      // jangan sampai ikut menutup modal di belakangnya
      e.preventDefault()
      e.stopPropagation()
      hide()
    } else if (key === 'Tab') {
      hide(false)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => move(a < 0 ? (key === 'ArrowDown' ? -1 : 0) : a, key === 'ArrowDown' ? 1 : -1))
    } else if (key === 'Home' || key === 'End') {
      if (searchable && e.target === searchRef.current) return
      e.preventDefault()
      setActive(key === 'Home' ? move(-1, 1) : move(0, -1))
    } else if (key === 'Enter' || (key === ' ' && !searchable)) {
      e.preventDefault()
      choose(visible[active])
    } else if (!searchable && key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // ketik huruf awal untuk lompat, seperti <select> bawaan
      const t = typeahead.current
      t.text = Date.now() - t.at > 700 ? key : t.text + key
      t.at = Date.now()
      const hit = visible.findIndex((o) => !o.disabled && normalize(o.label).startsWith(normalize(t.text)))
      if (hit >= 0) setActive(hit)
    }
  }

  const activeId = open && active >= 0 && visible[active] ? `${listId}-${active}` : undefined
  const trigger = plain ? `flex items-center gap-1.5 outline-none disabled:opacity-50 ${className}` : `${fieldBase} ${className}`

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={searchable ? undefined : activeId}
        disabled={disabled}
        onClick={() => (open ? hide() : show())}
        onKeyDown={onKeyDown}
        className={trigger}
        {...rest}
      >
        <span className={`min-w-0 flex-1 truncate ${placeholder && !plain ? 'text-mute' : ''}`}>{selected?.label ?? ''}</span>
        <ChevronDown
          size={plain ? 14 : 16}
          className={`shrink-0 text-mute transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div
              ref={panelRef}
              initial={{ opacity: 0, y: pos.up ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98, transition: { duration: 0.12 } }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{
                position: 'fixed',
                left: pos.left,
                width: pos.width,
                top: pos.top,
                bottom: pos.bottom,
                maxHeight: pos.maxHeight,
                transformOrigin: pos.up ? 'bottom center' : 'top center',
              }}
              className="z-[70] flex flex-col overflow-hidden rounded-[14px] border border-line bg-paper shadow-[0_14px_40px_-12px_rgba(16,32,24,.35),0_2px_6px_rgba(16,32,24,.06)]"
            >
              {searchable && (
                <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                  <Search size={15} className="shrink-0 text-mute" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setActive(0)
                    }}
                    onKeyDown={onKeyDown}
                    placeholder="Cari..."
                    aria-label="Cari pilihan"
                    aria-controls={listId}
                    aria-activedescendant={activeId}
                    className="min-w-0 flex-1 bg-transparent py-1 text-[12.5px] outline-none placeholder:text-mute"
                  />
                </div>
              )}
              <ul id={listId} role="listbox" aria-labelledby={id} className="overflow-y-auto overscroll-contain p-1.5">
                {visible.length === 0 && <li className="px-3 py-2.5 text-[12px] text-mute">Tidak ada yang cocok</li>}
                {visible.map((o, i) => {
                  const isSel = o.value === current
                  const isActive = i === active
                  return (
                    <li
                      key={`${o.value}-${i}`}
                      id={`${listId}-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={isSel}
                      aria-disabled={o.disabled || undefined}
                      onPointerMove={() => !o.disabled && active !== i && setActive(i)}
                      onClick={() => choose(o)}
                      className={`flex cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-2 text-[12.5px] transition-colors md:text-[13px] ${
                        o.disabled ? 'cursor-not-allowed opacity-45' : ''
                      } ${isActive && !o.disabled ? 'bg-[#EEF4EA]' : ''} ${isSel ? 'font-semibold text-pine' : o.value === '' ? 'text-mute' : 'text-ink'}`}
                    >
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                      {isSel && <Check size={15} className="shrink-0 text-leaf-deep" aria-hidden="true" />}
                    </li>
                  )
                })}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

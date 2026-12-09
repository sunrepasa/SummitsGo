import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartLine, Table } from 'lucide-react'
import { BIN_LABEL, binChart } from '../../../utils/adminStats'

// warna seri sudah lolos validator palet (kontras, buta warna); oranye di bawah 3:1 terhadap putih,
// jadi angka selalu ditulis sebagai label dan tersedia tampilan tabel
const SERIES = [
  { key: 'users', label: 'Pengguna', color: '#3E8A4A' },
  { key: 'logbooks', label: 'Logbook', color: '#2F6FB3' },
  { key: 'reviews', label: 'Ulasan', color: '#D08A1A' },
]
const H_SMALL = 210
const H_WIDE = 250

// kurva "monotone": tidak melewati nilai di luar dua titik yang dihubungkan, jadi tidak menyesatkan
function smoothPath(pts) {
  if (pts.length < 3) return 'M' + pts.map((p) => p.join(',')).join('L')
  const n = pts.length
  const dx = []
  const m = []
  const t = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0]
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]
  }
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0
      t[i + 1] = 0
      continue
    }
    const a = t[i] / m[i]
    const b = t[i + 1] / m[i]
    const h = a * a + b * b
    if (h > 9) {
      const s = 3 / Math.sqrt(h)
      t[i] = s * a * m[i]
      t[i + 1] = s * b * m[i]
    }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`
  }
  return d
}

function useWidth(ref) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

function Plot({ bins, series }) {
  const box = useRef(null)
  const W = useWidth(box)
  const [hover, setHover] = useState(null)
  const H = W > 500 ? H_WIDE : H_SMALL
  const pl = 24
  const pr = 46
  const pt = 14
  const pb = 28
  const n = bins.length
  const values = bins.map((b) => b[series.key])
  const max = Math.max(2, ...values)
  const step = max <= 4 ? 1 : max <= 8 ? 2 : Math.ceil(max / 4)
  const top = Math.ceil(max / step) * step
  const x = (i) => pl + (n === 1 ? 0 : (i * (W - pl - pr)) / (n - 1))
  const y = (v) => pt + (H - pt - pb) * (1 - v / top)
  const pts = values.map((v, i) => [x(i), y(v)])
  const path = W ? smoothPath(pts) : ''
  const every = W ? Math.max(1, Math.ceil((46 * (n - 1)) / (W - pl - pr))) : 1
  const last = values[n - 1]
  const pillW = String(last).length * 6.5 + 16
  const ticks = []
  for (let v = 0; v <= top; v += step) ticks.push(v)

  const onMove = (e) => {
    const r = box.current.getBoundingClientRect()
    const mx = ((e.clientX - r.left) * W) / r.width
    setHover(Math.max(0, Math.min(n - 1, Math.round((mx - pl) / ((W - pl - pr) / (n - 1 || 1))))))
  }
  const tipLeft = hover == null ? 0 : x(hover) + 14 + 150 > W ? x(hover) - 164 : x(hover) + 14

  return (
    <div ref={box} className="relative">
      {W > 0 && (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-pan-y overflow-visible"
          role="img"
          aria-label={`Grafik ${series.label}: total ${values.reduce((a, b) => a + b, 0)}`}
        >
          <defs>
            <linearGradient id={`gr-${series.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={series.color} stopOpacity=".28" />
              <stop offset="1" stopColor={series.color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pl} x2={W - pr + 6} y1={y(v)} y2={y(v)} stroke={v ? '#EDF1EA' : '#D5DDD0'} strokeDasharray={v ? '2 4' : undefined} />
              <text x={pl - 8} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="#7D8A81">{v}</text>
            </g>
          ))}
          {bins.map((b, i) =>
            (i % every === 0 && n - 1 - i >= every) || i === n - 1 ? (
              <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#7D8A81">{b.short}</text>
            ) : null,
          )}
          <path d={`${path} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#gr-${series.key})`} />
          <path d={path} fill="none" stroke={series.color} strokeWidth="2.5" strokeLinecap="round" />
          {pts.map(([px, py], i) => (
            <circle key={i} cx={px} cy={py} r={i === n - 1 ? 4.5 : 3} fill="#fff" stroke={series.color} strokeWidth="2" />
          ))}
          <g transform={`translate(${x(n - 1) + 10},${y(last) - 8})`}>
            <rect width={pillW} height="16" rx="8" fill={series.color} />
            <text x={pillW / 2} y="11.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">{last}</text>
          </g>
          {hover != null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={pt - 4} y2={H - pb} stroke="#1F3A2E" strokeOpacity=".35" />
              <circle cx={x(hover)} cy={y(values[hover])} r="5" fill={series.color} stroke="#fff" strokeWidth="2.5" />
            </>
          )}
          <rect
            x={pl - 10}
            y="0"
            width={W - pl - pr + 20}
            height={H}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hover != null && (
        <div
          className="pointer-events-none absolute top-0.5 min-w-[140px] rounded-xl bg-pine-deep px-[11px] py-[9px] text-[11.5px] text-white shadow-lg"
          style={{ left: Math.max(0, tipLeft) }}
        >
          <b className="mb-1 block text-[11px] font-semibold text-[#B9CDC1]">{bins[hover].label}</b>
          <div className="flex items-center justify-between gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[#E3ECE6]">
              <i className="size-2 rounded-full" style={{ background: series.color }} />
              {series.label}
            </span>
            <b className="font-heading text-[13px]">{values[hover]}</b>
          </div>
        </div>
      )}
    </div>
  )
}

// Grafik aktivitas dari GET /admin/stats (chart, satu baris per hari). Satu seri sekaligus supaya garis
// tidak bertumpuk; kartu di atas memilih seri dan sekaligus menjadi legenda.
export default function ActivityChart({ chart, days, rangeText }) {
  const [metric, setMetric] = useState('logbooks')
  const [showTable, setShowTable] = useState(false)
  const bins = useMemo(() => binChart(chart, days), [chart, days])
  const series = SERIES.find((s) => s.key === metric)
  const total = (k) => bins.reduce((a, b) => a + b[k], 0)

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-heading text-base font-bold">Aktivitas</h2>
        <small className="text-right text-[11.5px] text-mute">{BIN_LABEL[days]} · {rangeText}</small>
      </div>
      <div className="rounded-2xl border border-line bg-paper p-3 lg:p-4">
        <div role="tablist" className="grid grid-cols-3 gap-1.5 pb-2.5 lg:grid-cols-[repeat(3,minmax(0,170px))]">
          {SERIES.map((s) => {
            const on = s.key === metric
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setMetric(s.key)}
                className="flex flex-col items-start gap-[3px] rounded-xl border px-2.5 py-2 text-left transition-colors"
                style={
                  on
                    ? { borderColor: s.color, boxShadow: `inset 0 -3px 0 ${s.color}`, background: `color-mix(in srgb, ${s.color} 7%, #fff)` }
                    : { borderColor: 'var(--color-line)' }
                }
              >
                <span className={`flex items-center gap-1.5 text-[11px] font-semibold ${on ? 'text-ink' : 'text-mute'}`}>
                  <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
                  {s.label}
                </span>
                <b className="font-heading text-[19px] leading-none">{total(s.key)}</b>
                <small className="text-[10.5px] text-mute">{days} hari</small>
              </button>
            )
          })}
        </div>
        <Plot bins={bins} series={series} />
        <p className="flex items-center gap-[5px] pt-1.5 text-[11px] text-mute">
          <ChartLine size={12} />
          Pilih kartu di atas untuk ganti data · sorot atau ketuk grafik untuk melihat angka
        </p>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-line bg-stone px-3.5 py-[9px] text-xs font-semibold text-leaf-deep lg:inline-flex lg:w-auto"
        >
          {showTable ? <ChartLine size={13} /> : <Table size={13} />}
          {showTable ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
        </button>
        {showTable && (
          <table className="mt-2 w-full border-collapse text-xs">
            <thead>
              <tr className="text-[10.5px] uppercase tracking-[.03em] text-mute">
                <th className="border-t border-line px-1.5 py-[7px] text-left font-semibold">Periode</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="border-t border-line px-1.5 py-[7px] text-right font-semibold">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bins.map((b) => (
                <tr key={b.label}>
                  <td className="border-t border-line px-1.5 py-[7px]">{b.label}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="border-t border-line px-1.5 py-[7px] text-right">{b[s.key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

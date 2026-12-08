import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Download, LoaderCircle } from 'lucide-react'
import { useAsync } from '../../../hooks/useAsync'
import { useToast } from '../../../context/ToastContext'
import { downloadMountainReportCsv, getMountainReport } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import { formatNumber, formatRating } from '../../../utils/adminStats'
import { statusLabel } from '../../../utils/mountainLabels'

const COLUMNS = [
  { key: 'saves', label: 'Disimpan' },
  { key: 'logbooks', label: 'Logbook' },
  { key: 'checklists', label: 'Rencana' },
  { key: 'newReviews', label: 'Ulasan' },
  { key: 'rating', label: 'Rating' },
]

// Laporan per gunung dari GET /admin/reports/mountains; bisa diurutkan per kolom dan diunduh sebagai CSV
export default function MountainReport({ days }) {
  const toast = useToast()
  const { data, error, loading, reload } = useAsync(() => getMountainReport(days), [days])
  const [sort, setSort] = useState({ key: 'saves', dir: -1 })
  const [busy, setBusy] = useState(false)

  const items = useMemo(() => {
    const list = [...(data?.items ?? [])]
    list.sort((a, b) => (a[sort.key] - b[sort.key]) * sort.dir || a.name.localeCompare(b.name))
    return list
  }, [data, sort])

  const totals = useMemo(() => {
    const sum = (k) => items.reduce((a, m) => a + (m[k] ?? 0), 0)
    const count = sum('reviewCount')
    // rata-rata rating ditimbang jumlah ulasan, bukan rata-rata sederhana antar gunung
    const rating = count ? items.reduce((a, m) => a + m.rating * m.reviewCount, 0) / count : 0
    return { saves: sum('saves'), logbooks: sum('logbooks'), verifiedLogbooks: sum('verifiedLogbooks'), checklists: sum('checklists'), newReviews: sum('newReviews'), rating }
  }, [items])

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }))

  const download = async () => {
    setBusy(true)
    try {
      const name = await downloadMountainReportCsv(days)
      toast.success(`Laporan diunduh: ${name}`)
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengunduh laporan'))
    } finally {
      setBusy(false)
    }
  }

  const cell = 'border-t border-line px-3 py-2.5 text-right tabular-nums'

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-heading text-base font-bold">Laporan per gunung</h2>
        <button
          type="button"
          onClick={download}
          disabled={busy || !items.length}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 py-[7px] text-xs font-semibold text-leaf-deep disabled:opacity-50"
        >
          {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Download size={13} />}
          Unduh CSV
        </button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        {loading && <p className="px-3.5 py-4 text-[12.5px] text-mute">Memuat laporan…</p>}
        {error && (
          <p className="px-3.5 py-4 text-[12.5px] text-warn">
            {errorText(error, 'Gagal memuat laporan')}{' '}
            <button type="button" onClick={reload} className="font-semibold underline">Coba lagi</button>
          </p>
        )}
        {data && !items.length && <p className="px-3.5 py-4 text-[12.5px] text-mute">Belum ada gunung aktif.</p>}
        {data && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[12.5px]">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-[.03em] text-mute">
                  <th className="px-3 py-2.5 text-left font-semibold">Gunung</th>
                  {COLUMNS.map((c) => {
                    const on = sort.key === c.key
                    return (
                      <th key={c.key} className="px-3 py-2.5 text-right font-semibold" aria-sort={on ? (sort.dir < 0 ? 'descending' : 'ascending') : 'none'}>
                        <button type="button" onClick={() => toggleSort(c.key)} className={`inline-flex items-center gap-1 uppercase ${on ? 'text-ink' : ''}`}>
                          {c.label}
                          {on && (sort.dir < 0 ? <ArrowDown size={11} /> : <ArrowUp size={11} />)}
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td className="border-t border-line px-3 py-2.5">
                      <b className="block font-semibold">{m.name}</b>
                      <small className="text-[11px] text-mute">
                        {[m.province, statusLabel[m.status]].filter(Boolean).join(' · ')}
                      </small>
                    </td>
                    <td className={cell}>{formatNumber(m.saves)}</td>
                    <td className={cell}>
                      {formatNumber(m.logbooks)}
                      <small className="block text-[10.5px] text-mute">{m.verifiedLogbooks} terverifikasi</small>
                    </td>
                    <td className={cell}>{formatNumber(m.checklists)}</td>
                    <td className={cell}>{formatNumber(m.newReviews)}</td>
                    <td className={cell}>
                      {formatRating(m.rating)}
                      <small className="block text-[10.5px] text-mute">{m.reviewCount} ulasan</small>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-stone font-semibold">
                  <td className="border-t border-line px-3 py-2.5">Total</td>
                  <td className={cell}>{formatNumber(totals.saves)}</td>
                  <td className={cell}>
                    {formatNumber(totals.logbooks)}
                    <small className="block text-[10.5px] font-normal text-mute">{totals.verifiedLogbooks} terverifikasi</small>
                  </td>
                  <td className={cell}>{formatNumber(totals.checklists)}</td>
                  <td className={cell}>{formatNumber(totals.newReviews)}</td>
                  <td className={cell}>{formatRating(totals.rating)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
      <p className="mt-1.5 text-[11px] text-mute">
        Disimpan dan rating dihitung sepanjang waktu; kolom lain dalam {days} hari terakhir.
      </p>
    </section>
  )
}

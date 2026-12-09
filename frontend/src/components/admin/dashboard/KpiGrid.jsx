import { ArrowDown, ArrowUp, BookOpen, ListChecks, Minus, Sparkles, Star, Users, Wallet } from 'lucide-react'
import { compare, formatNumber, formatRupiah } from '../../../utils/adminStats'
import CountUp from '../../ui/CountUp'

function Delta({ value }) {
  const { tone, text } = compare(value)
  const Icon = tone === 'up' ? ArrowUp : tone === 'down' ? ArrowDown : Minus
  const cls = tone === 'up' ? 'bg-[#E7F0E1] text-leaf-deep' : tone === 'down' ? 'bg-warnbg text-warn' : 'bg-stone text-mute'
  return (
    <span className={`mt-[7px] inline-flex items-center gap-[3px] rounded-full px-[7px] py-0.5 text-[11px] font-semibold ${cls}`}>
      <Icon size={11} />
      {text}
    </span>
  )
}

function Kpi({ icon: Icon, label, value, sub, delta }) {
  return (
    <div className="rounded-2xl border border-line bg-paper px-3.5 py-[13px]">
      <div className="flex items-center gap-[5px] text-[11.5px] font-medium text-mute">
        <Icon size={14} />
        {label}
      </div>
      <div className="mt-1 font-heading text-[26px] font-bold leading-[1.1] lg:text-[28px]">{value}</div>
      <div className="mt-[3px] text-[11.5px] text-mute">{sub}</div>
      {delta && <Delta value={delta} />}
    </div>
  )
}

// Ringkasan periode dari GET /admin/stats (summary), dibanding periode yang sama panjang sebelumnya
export default function KpiGrid({ summary, days }) {
  const s = summary
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-heading text-base font-bold">Ringkasan {days} hari</h2>
        <small className="text-[11.5px] text-mute">dibanding {days} hari sebelumnya</small>
      </div>
      <div className="stagger grid grid-cols-2 gap-2.5">
        <Kpi icon={Users} label="Pengguna baru" value={<CountUp value={s.users.current} format={formatNumber} />} sub="Akun pendaki terdaftar" delta={s.users} />
        <Kpi icon={BookOpen} label="Logbook tercatat" value={<CountUp value={s.logbooks.current} format={formatNumber} />} sub="Entri logbook baru" delta={s.logbooks} />
        <Kpi icon={ListChecks} label="Checklist dibuat" value={<CountUp value={s.checklists.current} format={formatNumber} />} sub="Rencana pendakian baru" delta={s.checklists} />
        <Kpi icon={Star} label="Ulasan masuk" value={<CountUp value={s.reviews.current} format={formatNumber} />} sub="Termasuk yang menunggu moderasi" delta={s.reviews} />
        <Kpi icon={Wallet} label="Pendapatan" value={<CountUp value={s.revenue.current} format={formatRupiah} />} sub="Pembayaran Pro yang lunas" delta={s.revenue} />
        <Kpi icon={Sparkles} label="Pengguna Pro aktif" value={<CountUp value={s.proUsers.active} format={formatNumber} />} sub="Saat ini, bukan per periode" />
      </div>
    </section>
  )
}

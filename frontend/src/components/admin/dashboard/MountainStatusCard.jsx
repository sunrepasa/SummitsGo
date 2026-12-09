import { Ban, Calendar, CircleCheck, Mountain, TriangleAlert } from 'lucide-react'
import { statusLabel } from '../../../utils/mountainLabels'

const badge = {
  open: ['bg-[#E3EEE6] text-leaf-deep', CircleCheck],
  quota_full: ['bg-[#FBEFCB] text-[#9A6A12]', TriangleAlert],
  closed: ['bg-warnbg text-warn', Ban],
}

// status jalur + rencana pendakian 7 hari ke depan (checklist bertanggal rencana), dari GET /admin/stats
export default function MountainStatusCard({ mountains }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-heading text-base font-bold">Status gunung</h2>
        <small className="text-[11.5px] text-mute">Rencana 7 hari ke depan</small>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        {mountains.length === 0 && <p className="px-3.5 py-4 text-[12.5px] text-mute">Belum ada gunung aktif.</p>}
        {mountains.map((m) => {
          const [cls, Icon] = badge[m.status] ?? badge.open
          const n = m.plans.checklists
          const warn = m.status === 'closed' && n > 0
          return (
            <div key={m.id} className="flex items-center gap-3 border-t border-line px-3.5 py-3 first:border-t-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E7F0E1] text-pine">
                <Mountain size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[13.5px] font-semibold">{m.name}</b>
                <small className={`mt-0.5 flex items-center gap-1 text-[11.5px] ${warn ? 'font-medium text-warn' : 'text-mute'}`}>
                  {warn ? <TriangleAlert size={12} /> : <Calendar size={12} />}
                  {warn
                    ? `${n} rombongan berencana mendaki, padahal jalur tutup`
                    : n
                      ? `${n} rombongan (${m.plans.hikers} orang) merencanakan pendakian`
                      : 'Belum ada rencana pendakian'}
                </small>
              </div>
              <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-[9px] py-[3px] text-[10.5px] font-semibold ${cls}`}>
                <Icon size={11} />
                {statusLabel[m.status] ?? m.status}
              </span>
            </div>
          )
        })}
      </div>
      <p className="mt-1.5 text-[11px] leading-[1.45] text-mute">
        Dihitung dari checklist dengan tanggal rencana, bukan posisi pendaki. SummitsGo tidak menyimpan lokasi pengguna.
      </p>
    </section>
  )
}

// bilah progres "dibaca x dari y"
export default function ReadBar({ read, total, thick }) {
  const pct = total ? Math.min(100, Math.round((read / total) * 100)) : 0
  return (
    <div className={`overflow-hidden rounded-full bg-[#E4E9E1] ${thick ? 'h-2' : 'h-1.5'}`}>
      <div className="h-full rounded-full bg-leaf" style={{ width: `${pct}%` }} />
    </div>
  )
}

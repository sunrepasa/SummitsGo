import { ChevronDown, LoaderCircle } from 'lucide-react'

// "Menampilkan x dari y" + tombol "Muat n lagi" (mockup admin, dipakai di tampilan mobile)
export default function LoadMore({ shown, total, step, loading, onMore, noun = '' }) {
  if (!shown) return null
  return (
    <div className="flex flex-col items-center gap-2 pb-2 pt-1 lg:col-span-2">
      {total > shown ? (
        <>
          <small className="text-[11.5px] text-mute">Menampilkan {shown} dari {total}</small>
          <button
            type="button"
            onClick={onMore}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-[18px] py-2.5 text-[12.5px] font-semibold"
          >
            {loading ? <LoaderCircle size={14} className="animate-spin" /> : <ChevronDown size={15} />}
            {loading ? 'Memuat' : `Muat ${Math.min(step, total - shown)} lagi`}
          </button>
        </>
      ) : (
        total > step && <small className="text-[11.5px] text-mute">Semua {total} {noun} sudah ditampilkan</small>
      )}
    </div>
  )
}

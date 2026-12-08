import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { PLAN_PAGE } from '../../utils/errors'

// Kotak error di form/modal. note = { text, planLimit } dari describeError();
// batas paket Free diberi tautan ke halaman paket Pro.
export default function ErrorNote({ note, className = 'mb-2' }) {
  if (!note?.text) return null
  return (
    <div role="alert" className={`${className} rounded-xl bg-warnbg px-3.5 py-2.5 text-xs font-semibold text-warn`}>
      <p>{note.text}</p>
      {note.planLimit && (
        <Link to={PLAN_PAGE} className="mt-1.5 inline-flex items-center gap-1 text-leaf-deep underline-offset-2 hover:underline">
          <Sparkles size={13} />
          Lihat paket Pro
        </Link>
      )}
    </div>
  )
}

import { splitFlagged } from '../../utils/moderationFlags'

// teks dengan bagian pemicu "Perlu dicek" (kontak, tautan, kata promosi) disorot kuning
export default function FlaggedText({ text, highlight = true }) {
  if (!highlight) return text
  return splitFlagged(text).map((p, i) =>
    p.hit ? (
      <mark key={i} className="rounded-[3px] bg-amberbg px-0.5 text-amber">
        {p.text}
      </mark>
    ) : (
      p.text
    ),
  )
}

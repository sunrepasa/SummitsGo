import { useEffect, useState } from 'react'
import { Bell, Megaphone, Send, TriangleAlert, Users } from 'lucide-react'
import PanelFrame from '../PanelFrame'
import { btn } from '../buttonStyles'
import Logo from '../../ui/Logo'
import ConfirmDialog from '../../ui/ConfirmDialog'
import { Textarea } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { useDebounce } from '../../../hooks/useDebounce'
import { countAnnouncementRecipients, sendAnnouncement } from '../../../api/admin'
import { formatNumber } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'
import { LINK_OPTIONS, MESSAGE_MAX, linkLabel } from './announcementFormat'

const Section = ({ title, hint, children }) => (
  <section className="rounded-2xl border border-line bg-paper p-3.5">
    <h3 className="font-heading text-[14px] font-bold">{title}</h3>
    {hint && <p className="mb-2 text-[11.5px] text-mute">{hint}</p>}
    <div className={hint ? '' : 'mt-2'}>{children}</div>
  </section>
)

function Radio({ checked, onChange, title, sub, children }) {
  return (
    <label className={`block cursor-pointer border-t border-line py-2.5 first:border-t-0 first:pt-0 ${checked ? '' : 'text-ink'}`}>
      <span className="flex items-start gap-2.5">
        <input type="radio" checked={checked} onChange={onChange} className="mt-0.5 size-4 accent-[var(--color-pine)]" />
        <span className="min-w-0 flex-1">
          <b className="block text-[13px] font-semibold">{title}</b>
          {sub && <span className="block text-[11.5px] text-mute">{sub}</span>}
        </span>
      </span>
      {checked && children}
    </label>
  )
}

function MountainChips({ mountains, value, onChange, error }) {
  if (!mountains) return <p className="ml-[26px] mt-2 text-[11.5px] text-mute">Memuat daftar gunung...</p>
  if (!mountains.length) return <p className="ml-[26px] mt-2 text-[11.5px] text-mute">Belum ada gunung aktif.</p>
  return (
    <div className="ml-[26px] mt-2">
      <div className="flex max-h-[148px] flex-wrap gap-1.5 overflow-y-auto">
        {mountains.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={(e) => {
              e.preventDefault()
              onChange(m.id)
            }}
            className={`rounded-full border px-3 py-[6px] text-[12px] font-semibold ${
              value === m.id ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[11px] font-semibold text-warn">{error}</p>}
    </div>
  )
}

// Formulir kirim pengumuman ke lonceng notifikasi. todayCount = jumlah yang sudah dikirim hari ini.
// dirtyRef diisi true selama pesan/pilihan sudah diubah, supaya halaman bisa bertanya sebelum ditinggal.
export default function AnnouncementForm({ variant, mountains, todayCount, dirtyRef, onSent, onClose }) {
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [link, setLink] = useState('none')
  const [linkMountain, setLinkMountain] = useState(null)
  const [target, setTarget] = useState('all')
  const [targetMountain, setTargetMountain] = useState(null)
  const [errors, setErrors] = useState({})
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const dirty = Boolean(message.trim()) || link !== 'none' || target !== 'all'

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty, dirtyRef])
  useEffect(() => () => void (dirtyRef.current = false), [dirtyRef])

  // jumlah penerima dihitung backend; kunci menandai hasil mana yang sedang ditampilkan
  const countKey = useDebounce(target === 'all' ? 'all' : targetMountain ? `mountain:${targetMountain}` : null, 250)
  const [count, setCount] = useState({ key: null, value: null, error: false })
  useEffect(() => {
    if (!countKey) return
    let cancelled = false
    const [t, slug] = countKey.split(':')
    countAnnouncementRecipients(t, slug)
      .then((value) => !cancelled && setCount({ key: countKey, value, error: false }))
      .catch(() => !cancelled && setCount({ key: countKey, value: null, error: true }))
    return () => {
      cancelled = true
    }
  }, [countKey])
  const wantKey = target === 'all' ? 'all' : targetMountain ? `mountain:${targetMountain}` : null
  const recipients = count.key === wantKey && wantKey ? count : null

  const to =
    link === 'none' ? null : link === 'mountain' ? (linkMountain ? `/mountain/${linkMountain}` : null) : LINK_OPTIONS.find((o) => o.id === link).path

  const review = () => {
    const next = {}
    if (!message.trim()) next.message = 'Pesan wajib diisi'
    if (link === 'mountain' && !linkMountain) next.linkMountain = 'Pilih gunungnya'
    if (target === 'mountain' && !targetMountain) next.targetMountain = 'Pilih gunungnya'
    setErrors(next)
    if (Object.keys(next).length) return
    if (!recipients || recipients.error) {
      toast.error('Jumlah penerima belum terhitung. Tunggu sebentar lalu coba lagi.')
      return
    }
    setConfirming(true)
  }

  const send = async () => {
    setSending(true)
    try {
      const item = await sendAnnouncement({
        message: message.trim(),
        to,
        target,
        ...(target === 'mountain' ? { mountainId: targetMountain } : {}),
      })
      dirtyRef.current = false
      toast.success(`Pengumuman terkirim ke ${formatNumber(item.total)} pengguna`)
      onSent(item)
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengirim pengumuman'))
      setSending(false)
      setConfirming(false)
    }
  }

  const noRecipients = recipients && !recipients.error && recipients.value === 0
  const page = variant === 'page'
  const actions = (
    <>
      <button type="button" onClick={onClose} disabled={sending} className={`${btn.base} ${btn.ghost}`}>
        {page ? 'Batal' : 'Tutup'}
      </button>
      <button type="button" onClick={review} disabled={sending || noRecipients} className={`${btn.base} ${btn.primary}`}>
        <Send size={15} />
        Kirim
      </button>
    </>
  )

  const left = (
    <>
      <Section title="Pesan">
        <Textarea
          value={message}
          maxLength={MESSAGE_MAX}
          rows={4}
          aria-label="Pesan pengumuman"
          aria-invalid={Boolean(errors.message)}
          placeholder="Contoh: Jalur pendakian Gunung Semeru ditutup sementara mulai 1 Januari karena cuaca ekstrem."
          onChange={(e) => {
            setMessage(e.target.value)
            setErrors((x) => ({ ...x, message: undefined }))
          }}
        />
        <div className="mt-1 flex justify-between text-[11px]">
          <span className="font-semibold text-warn">{errors.message}</span>
          <span className="text-mute">
            {message.length}/{MESSAGE_MAX}
          </span>
        </div>
      </Section>
      <Section title="Tautan tujuan" hint="Halaman yang terbuka saat pengguna menekan pengumuman.">
        {LINK_OPTIONS.map((o) => (
          <Radio
            key={o.id}
            checked={link === o.id}
            onChange={() => setLink(o.id)}
            title={o.label}
            sub={o.path}
          >
            {o.id === 'mountain' && (
              <MountainChips
                mountains={mountains}
                value={linkMountain}
                error={errors.linkMountain}
                onChange={(id) => {
                  setLinkMountain(id)
                  setErrors((x) => ({ ...x, linkMountain: undefined }))
                }}
              />
            )}
          </Radio>
        ))}
      </Section>
    </>
  )

  const right = (
    <>
      <Section title="Penerima">
        <Radio checked={target === 'all'} onChange={() => setTarget('all')} title="Semua pengguna aktif" sub="Akun nonaktif tidak ikut menerima" />
        <Radio
          checked={target === 'mountain'}
          onChange={() => setTarget('mountain')}
          title="Terkait gunung tertentu"
          sub="Yang menyimpan gunung itu atau punya checklist ke sana"
        >
          <MountainChips
            mountains={mountains}
            value={targetMountain}
            error={errors.targetMountain}
            onChange={(id) => {
              setTargetMountain(id)
              setErrors((x) => ({ ...x, targetMountain: undefined }))
            }}
          />
        </Radio>
      </Section>
      <div
        className={`flex items-center gap-2.5 rounded-[14px] border px-3.5 py-3 text-[12.5px] ${
          noRecipients ? 'border-[#F0D3BD] bg-warnbg text-warn' : 'border-[#CFE0CC] bg-[#E3EEE6] text-pine-deep'
        }`}
      >
        <Users size={16} className="shrink-0" />
        {!wantKey ? (
          <span>Pilih gunung untuk menghitung penerima.</span>
        ) : !recipients ? (
          <span>Menghitung penerima...</span>
        ) : recipients.error ? (
          <span>Gagal menghitung penerima. Ubah pilihan untuk mencoba lagi.</span>
        ) : noRecipients ? (
          <span>Belum ada penerima untuk target ini.</span>
        ) : (
          <span>
            Akan dikirim ke <b>{formatNumber(recipients.value)} pengguna</b>
          </span>
        )}
      </div>
      <section className="rounded-2xl border border-line bg-paper p-3.5">
        <h3 className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-mute">
          <Bell size={13} />
          Pratinjau di lonceng pengguna
        </h3>
        <div className="flex gap-2.5 rounded-xl bg-[#F3F7F1] p-3">
          <span className="shrink-0">
            <Logo size={32} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap break-words text-[12.5px] leading-normal">
              {message.trim() || <span className="text-mute">Isi pesan akan tampil di sini.</span>}
            </p>
            <span className="mt-1 block text-[11px] text-mute">
              Tim SummitsGo · Baru saja{to ? ` · ${linkLabel(to, mountains ?? [])}` : ''}
            </span>
          </div>
        </div>
      </section>
    </>
  )

  return (
    <PanelFrame variant={variant} title="Kirim Pengumuman" onBack={onClose} actions={actions}>
      {todayCount >= 3 && (
        <p className="flex items-start gap-2 rounded-[14px] border border-[#EEDB9F] bg-amberbg px-3.5 py-3 text-[12px] leading-normal text-amber">
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          <span>
            Sudah <b>{todayCount} pengumuman</b> dikirim hari ini. Terlalu sering bisa membuat pengguna mengabaikan lonceng notifikasi.
          </span>
        </p>
      )}
      <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0">
        <div className="space-y-3">{left}</div>
        <div className="space-y-3">{right}</div>
      </div>
      {confirming && (
        <ConfirmDialog
          icon={Megaphone}
          title={`Kirim ke ${formatNumber(recipients?.value)} pengguna?`}
          confirmLabel="Kirim Sekarang"
          busyLabel="Mengirim..."
          busy={sending}
          onCancel={() => setConfirming(false)}
          onConfirm={send}
        >
          <span className="mb-2 block rounded-xl bg-stone px-3 py-2 text-left italic text-ink">“{message.trim()}”</span>
          Setelah terkirim, pengumuman tidak bisa diubah, hanya bisa ditarik.
        </ConfirmDialog>
      )}
    </PanelFrame>
  )
}

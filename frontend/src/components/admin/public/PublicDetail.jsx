import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, BadgeCheck, ChevronRight, CircleAlert, ExternalLink, Eye, EyeOff, Flag, Heart, Image, LogIn, Pencil, TriangleAlert } from 'lucide-react'
import ReasonSheet from '../ReasonSheet'
import FlaggedText from '../FlaggedText'
import StateCard, { RetryButton } from '../StateCard'
import ConfirmDialog from '../../ui/ConfirmDialog'
import { UserAvatar } from '../users/userBits'
import { Chip } from './publicBits'
import { entryTitle } from './publicLabels'
import { useToast } from '../../../context/ToastContext'
import { useAsync } from '../../../hooks/useAsync'
import { getPublicContentDetail, hidePublicContent, showPublicContent } from '../../../api/admin'
import { ACCOUNT_REASON_LABELS } from '../../../utils/accountReasons'
import { dayLabel } from '../../../utils/adminStats'
import { errorText } from '../../../utils/errors'

const reasonLabel = (id) => ACCOUNT_REASON_LABELS[id] ?? 'Lainnya'
// sama dengan becauseOf di backend (utils/notify.js)
const becauseOf = (label) => (label === 'Lainnya' ? 'alasan lain' : label.toLowerCase())
const NOTE_MAX = 1000

const Section = ({ title, aside, children }) => (
  <section className="rounded-2xl border border-line bg-paper p-3.5">
    {title && (
      <h2 className="mb-2.5 flex items-center justify-between font-heading text-[14.5px] font-bold">
        {title}
        {aside != null && <small className="font-body text-[11.5px] font-medium text-mute">{aside}</small>}
      </h2>
    )}
    {children}
  </section>
)

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-3.5 border-t border-line py-2 text-[12.5px] first:border-t-0 first:pt-0">
    <span className="text-mute">{label}</span>
    <b className="text-right font-medium">{children}</b>
  </div>
)

function Banner({ tone, icon: Icon, children }) {
  const cls = {
    hid: 'border-line bg-[#EEF1EC] text-[#3A4640]',
    off: 'border-[#F0D3BD] bg-warnbg text-warn',
    amber: 'border-[#EEDB9F] bg-amberbg text-amber',
  }[tone]
  return (
    <div className={`flex items-start gap-2.5 rounded-[14px] border px-3.5 py-3 text-[12.5px] leading-normal ${cls}`}>
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

function History({ log }) {
  if (!log.length) return <p className="text-[12.5px] text-mute">Belum ada tindakan admin.</p>
  return [...log].reverse().map((h, i) => (
    <div key={i} className="flex gap-2.5 border-t border-line py-2.5 first:border-t-0 first:pt-0">
      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${h.action === 'show' ? 'bg-[#E3EEE6] text-leaf-deep' : 'bg-[#EEF1EC] text-[#4A5850]'}`}>
        {h.action === 'show' ? <Eye size={13} /> : <EyeOff size={13} />}
      </span>
      <div>
        <b className="block text-[12.5px] font-semibold">{h.action === 'show' ? 'Ditampilkan lagi' : `Disembunyikan · ${reasonLabel(h.reason)}`}</b>
        <small className="mt-px block text-[11.5px] leading-snug text-mute">
          {dayLabel(h.at)}
          {h.note && ` · ${h.note}`}
        </small>
      </div>
    </div>
  ))
}

function Owner({ owner }) {
  if (!owner) return null
  return (
    <Section title="Pemilik">
      <div className="flex items-center gap-2.5">
        <UserAvatar name={owner.name} size={38} />
        <div>
          <b className="block text-[13.5px] font-semibold">{owner.name}</b>
          <span className="text-[11.5px] font-medium text-leaf-deep">@{owner.username}</span>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {owner.status === 'active' ? <Chip>Akun aktif</Chip> : <Chip tone="off">Akun nonaktif</Chip>}
        {owner.warningCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#EEDB9F] bg-amberbg px-[9px] py-[3px] text-[10.5px] font-semibold text-amber">
            <TriangleAlert size={11} />
            {owner.warningCount} peringatan
          </span>
        )}
      </div>
      <Link to={`/admin/users/${owner.id}`} className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-leaf-deep">
        Lihat di Kelola User
        <ChevronRight size={13} />
      </Link>
    </Section>
  )
}

function EntryBody({ e }) {
  const shown = e.state === 'shown'
  return (
    <>
      {e.state === 'hidden' && e.hiddenByAdmin ? (
        <Banner tone="hid" icon={EyeOff}>
          <b className="font-semibold">Disembunyikan admin {dayLabel(e.hiddenByAdmin.at)}</b> · {reasonLabel(e.hiddenByAdmin.reason)}
          {e.hiddenByAdmin.note && <><br />{e.hiddenByAdmin.note}</>}
          <br />
          Pemilik masih bisa melihat dan mengeditnya, tapi tidak bisa mempublikkannya lagi sendiri.
        </Banner>
      ) : e.state === 'account_disabled' ? (
        <Banner tone="off" icon={Ban}>
          <b className="font-semibold">Akun pemilik nonaktif.</b> Entri ini otomatis tidak tampil ke pengunjung selama akunnya nonaktif.
        </Banner>
      ) : e.state === 'profile_hidden' ? (
        <Banner tone="hid" icon={EyeOff}>
          <b className="font-semibold">Profil publik pemilik disembunyikan</b>, jadi entri ini ikut tidak tampil, termasuk lewat tautan langsung.
        </Banner>
      ) : (
        e.flags.length > 0 && (
          <Banner tone="amber" icon={Flag}>
            <b className="font-semibold">Perlu dicek.</b> Catatan berisi kontak, tautan, atau kata promosi (ditandai kuning).
          </Banner>
        )
      )}

      {e.photos.length ? (
        <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {e.photos.map((p, i) => (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="relative h-[160px] w-[240px] shrink-0 overflow-hidden rounded-[14px] bg-line">
              <img src={p.url} alt={`Foto ${i + 1}`} className="size-full object-cover" loading="lazy" />
              <small className="absolute bottom-1.5 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                Foto {i + 1}/{e.photos.length}
              </small>
            </a>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#C9D3C4] bg-stone py-5 text-[12.5px] text-mute">
          <Image size={18} />
          Tanpa foto
        </div>
      )}

      <Section>
        <p className="font-heading text-base font-bold">{entryTitle(e)}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {e.verified ? (
            <Chip icon={BadgeCheck}>Terverifikasi</Chip>
          ) : (
            <Chip tone="plain">Manual</Chip>
          )}
          <Chip tone="plain" icon={Heart}>
            {e.likes} suka
          </Chip>
        </div>
        <div className="mt-3">
          <Row label="Tanggal">{dayLabel(e.startDate)}</Row>
          <Row label="Lama">{e.nights == null ? 'Tidak diisi' : e.nights === 0 ? 'Tektok (pulang hari)' : `${e.nights} malam`}</Row>
          <Row label="Tautan publik">
            {shown ? (
              <a href={`/e/${e.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-leaf-deep">
                /e/{e.slug}
                <ExternalLink size={12} />
              </a>
            ) : (
              <span className="text-mute">/e/{e.slug} (tertutup)</span>
            )}
          </Row>
        </div>
      </Section>

      <Section title="Catatan" aside={`${e.note.length}/${NOTE_MAX}`}>
        <p className={`whitespace-pre-line text-[12.8px] leading-[1.6] ${e.note ? 'text-[#3A4640]' : 'italic text-mute'}`}>
          {e.note ? <FlaggedText text={e.note} highlight={e.flags.length > 0} /> : 'Tanpa catatan'}
        </p>
      </Section>
      {e.crew.length > 0 && (
        <Section title="Rombongan">
          <div className="flex flex-wrap gap-1.5">
            {e.crew.map((c) => (
              <Chip key={c.username} tone="plain">
                {c.name}
              </Chip>
            ))}
          </div>
        </Section>
      )}
    </>
  )
}

function ProfileBody({ p, onOpenEntry }) {
  const shown = p.state === 'shown'
  const flagged = p.flags.length > 0
  return (
    <>
      {p.state === 'hidden' && p.hiddenByAdmin ? (
        <Banner tone="hid" icon={EyeOff}>
          <b className="font-semibold">Disembunyikan admin {dayLabel(p.hiddenByAdmin.at)}</b> · {reasonLabel(p.hiddenByAdmin.reason)}
          {p.hiddenByAdmin.note && <><br />{p.hiddenByAdmin.note}</>}
          <br />
          Halaman /u/{p.username} dan semua entri publiknya tertutup. Akun tetap aktif.
        </Banner>
      ) : p.state === 'account_disabled' ? (
        <Banner tone="off" icon={Ban}>
          <b className="font-semibold">Akun nonaktif.</b> Profil dan entri publiknya otomatis tidak tampil.
        </Banner>
      ) : (
        flagged && (
          <Banner tone="amber" icon={Flag}>
            <b className="font-semibold">Perlu dicek.</b> Bio atau tautan berisi kontak, situs luar, atau kata promosi.
          </Banner>
        )
      )}
      <Section>
        <div className="flex items-center gap-3">
          <UserAvatar name={p.name} size={56} />
          <div>
            <b className="block font-heading text-[17px]">{p.name}</b>
            <span className="text-xs font-medium text-leaf-deep">@{p.username}</span>
          </div>
        </div>
        <p className={`mt-3 whitespace-pre-line text-[12.8px] leading-[1.6] ${p.bio ? 'text-[#3A4640]' : 'italic text-mute'}`}>
          {p.bio ? <FlaggedText text={p.bio} highlight={flagged} /> : 'Tanpa bio'}
        </p>
        <div className="mt-3">
          <Row label="Instagram">{p.socials.instagram ? `@${p.socials.instagram}` : '–'}</Row>
          <Row label="TikTok">{p.socials.tiktok ? `@${p.socials.tiktok}` : '–'}</Row>
          <Row label="Website">
            {p.socials.website ? <mark className="rounded-[3px] bg-amberbg px-0.5 text-amber">{p.socials.website}</mark> : '–'}
          </Row>
          <Row label="Halaman publik">
            {shown && p.isProfilePublic ? (
              <a href={`/u/${p.username}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-leaf-deep">
                /u/{p.username}
                <ExternalLink size={12} />
              </a>
            ) : (
              <span className="text-mute">/u/{p.username} (tertutup)</span>
            )}
          </Row>
        </div>
      </Section>
      <Section title="Entri publik" aside={p.entries.length}>
        {p.entries.length ? (
          p.entries.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onOpenEntry(e.id)}
              className="flex w-full justify-between gap-3 border-t border-line py-2 text-left text-[12.5px] first:border-t-0 first:pt-0"
            >
              <span className="text-mute">{dayLabel(e.startDate)}</span>
              <b className="inline-flex items-center gap-1 text-right font-medium">
                {entryTitle(e)}
                <ChevronRight size={13} />
              </b>
            </button>
          ))
        ) : (
          <p className="text-[12.5px] text-mute">Belum ada entri publik.</p>
        )}
      </Section>
    </>
  )
}

// Detail entri (kind 'entries') atau profil (kind 'profiles') + tombol tindakan.
// variant 'page' (mobile, tombol menempel di bawah) atau 'panel' (desktop, tombol di bilah atas panel).
export default function PublicDetail({ kind, id, variant, onChanged, onOpenEntry }) {
  const toast = useToast()
  const { data, error, loading, reload } = useAsync(() => getPublicContentDetail(kind, id), [kind, id])
  const [fresh, setFresh] = useState(null)
  const [sheet, setSheet] = useState(null) // 'hide' | 'show'
  const [busy, setBusy] = useState(false)
  const isEntry = kind === 'entries'
  const d = fresh?.id === id ? fresh : data

  const apply = (updated, message) => {
    setFresh(updated)
    setSheet(null)
    toast.success(message)
    onChanged?.()
  }

  const show = async () => {
    setBusy(true)
    try {
      apply(await showPublicContent(kind, id), isEntry ? 'Entri tampil lagi' : `Profil @${d.username} tampil lagi`)
    } catch (err) {
      toast.error(errorText(err, 'Gagal menampilkan lagi'))
    } finally {
      setBusy(false)
    }
  }

  if (loading && !d) return <div className="h-60 animate-pulse rounded-2xl bg-line/50" />
  if (error && !d)
    return (
      <StateCard
        icon={CircleAlert}
        warn
        title={error.status === 404 ? `${isEntry ? 'Entri' : 'Profil'} tidak ditemukan` : `Gagal memuat ${isEntry ? 'entri' : 'profil'}`}
        action={error.status === 404 ? null : <RetryButton onClick={reload} />}
      >
        {error.status === 404 ? 'Konten ini sudah tidak publik.' : errorText(error, 'Periksa koneksi internet, lalu coba lagi.')}
      </StateCard>
    )
  if (!d) return null

  const owner = isEntry ? d.owner : d.account
  const state = d.state
  const btn = 'flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-3 text-[13.5px] font-semibold lg:flex-none lg:py-2.5 lg:text-[13px]'
  const actions =
    state === 'hidden' ? (
      <button type="button" onClick={() => setSheet('show')} className={`${btn} bg-pine text-white`}>
        <Eye size={16} />
        Tampilkan Lagi
      </button>
    ) : state === 'shown' ? (
      <button type="button" onClick={() => setSheet('hide')} className={`${btn} border border-warn bg-paper text-warn`}>
        <EyeOff size={16} />
        Sembunyikan {isEntry ? 'Entri' : 'Profil'}
      </button>
    ) : state === 'profile_hidden' ? (
      <Link to={`/admin/public/profiles/${owner.id}?tab=profiles`} className={`${btn} border border-line bg-paper text-ink`}>
        Lihat profil pemilik
      </Link>
    ) : (
      <Link to={`/admin/users/${owner?.id}`} className={`${btn} border border-line bg-paper text-ink`}>
        Buka di Kelola User
      </Link>
    )

  return (
    <>
      {variant === 'panel' && (
        <div className="sticky top-0 z-[5] -mx-5 mb-3 flex items-center justify-between gap-3 border-b border-line bg-stone/95 px-5 py-3 backdrop-blur">
          <h2 className="font-heading text-[17px] font-bold">{isEntry ? 'Detail Entri' : 'Detail Profil'}</h2>
          <div className="flex gap-2">{actions}</div>
        </div>
      )}
      <div className={variant === 'panel' ? 'grid gap-3 xl:grid-cols-2 xl:items-start' : 'space-y-3'}>
        <div className="space-y-3">{isEntry ? <EntryBody e={d} /> : <ProfileBody p={d} onOpenEntry={onOpenEntry} />}</div>
        <div className="space-y-3">
          {isEntry && <Owner owner={owner} />}
          {!isEntry && (
            <Section title="Akun">
              <Link to={`/admin/users/${d.account.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-deep">
                {d.account.status === 'active' ? 'Akun aktif' : 'Akun nonaktif'}
                {d.account.warningCount ? ` · ${d.account.warningCount} peringatan` : ''} · Lihat di Kelola User
                <ChevronRight size={13} />
              </Link>
            </Section>
          )}
          <Section title="Riwayat tindakan admin">
            <History log={d.moderationLog} />
          </Section>
        </div>
      </div>
      {variant === 'page' && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-line bg-stone px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3.5 lg:hidden">
          {actions}
        </div>
      )}

      {sheet === 'hide' && (
        <ReasonSheet
          title={isEntry ? 'Sembunyikan entri ini?' : `Sembunyikan profil @${d.username}?`}
          effects={
            isEntry
              ? [
                  { icon: EyeOff, text: `Tidak tampil di profil publik dan tautan /e/${d.slug} tertutup.` },
                  { icon: Pencil, text: 'Pemilik masih bisa melihat dan mengeditnya, tapi tidak bisa mempublikkannya lagi sendiri.' },
                ]
              : [
                  { icon: EyeOff, text: `Halaman /u/${d.username} tertutup, begitu juga ${d.publicEntryCount} entri publiknya, termasuk lewat tautan langsung.` },
                  { icon: LogIn, text: 'Akun tetap aktif: pengguna masih bisa login dan memakai aplikasi.' },
                ]
          }
          // ada penanda kontak/promosi: alasan langsung terisi Spam/promosi (mockup)
          initialReason={d.flags.length ? 'spam' : null}
          noteLabel="Catatan untuk pemilik"
          notePlaceholder="Contoh: catatan berisi nomor WA untuk jualan open trip (wajib untuk Lainnya)"
          previewLabel="Pratinjau notifikasi ke pemilik"
          previewIcon={EyeOff}
          preview={(label, note) => {
            const because = label === '…' ? '…' : becauseOf(label)
            const extra = note ? ` ${note}` : ''
            return isEntry
              ? `Entri logbook-mu di ${d.mountain?.name ?? 'gunung'} (${d.route}) disembunyikan dari publik karena ${because}.${extra} Kamu masih bisa melihat dan mengeditnya.`
              : `Profil publikmu disembunyikan karena ${because}.${extra} Profil dan entri publikmu tidak terlihat pengunjung, tapi akunmu tetap aktif.`
          }}
          confirmLabel="Sembunyikan"
          onClose={() => setSheet(null)}
          onConfirm={async (body) =>
            apply(await hidePublicContent(kind, id, body), isEntry ? 'Entri disembunyikan, pemilik diberi tahu' : `Profil @${d.username} disembunyikan, pemilik diberi tahu`)
          }
        />
      )}
      {sheet === 'show' && (
        <ConfirmDialog
          icon={Eye}
          title={isEntry ? 'Tampilkan entri ini lagi?' : `Tampilkan profil @${d.username} lagi?`}
          confirmLabel="Tampilkan Lagi"
          busy={busy}
          busyLabel="Menyimpan..."
          onConfirm={show}
          onCancel={() => setSheet(null)}
        >
          {isEntry
            ? `Entri kembali tampil di profil publik pemilik dan tautan /e/${d.slug} terbuka lagi.`
            : `Halaman /u/${d.username} terbuka lagi. Entri yang disembunyikan satu per satu tetap tersembunyi.`}{' '}
          Pemilik tidak diberi notifikasi.
        </ConfirmDialog>
      )}
    </>
  )
}

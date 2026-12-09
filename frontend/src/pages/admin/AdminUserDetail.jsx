import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Ban, ChevronLeft, CircleAlert, ExternalLink, RotateCcw, Sparkles, TriangleAlert, Undo2 } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import StateCard, { RetryButton } from '../../components/admin/StateCard'
import UserActionSheets from '../../components/admin/users/UserActionSheets'
import ProSheet from '../../components/admin/users/ProSheet'
import { StatusChip, UserAvatar, WarningChip } from '../../components/admin/users/userBits'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Stars from '../../components/ui/Stars'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { getAdminUser, revokeWarning } from '../../api/admin'
import { ACCOUNT_REASON_LABELS } from '../../utils/accountReasons'
import { dayLabel } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'

const REVIEW_STATUS = {
  approved: ['Tayang', 'border-[#CFE0CC] bg-[#E3EEE6] text-pine-deep'],
  rejected: ['Ditolak', 'border-[#F0D3BD] bg-warnbg text-warn'],
  pending: ['Menunggu', 'border-line bg-stone text-mute'],
}
const reasonLabel = (id) => ACCOUNT_REASON_LABELS[id] ?? 'Lainnya'

const Section = ({ title, aside, children }) => (
  <section className="rounded-2xl border border-line bg-paper p-3.5">
    {title && (
      <h2 className="mb-2.5 flex items-center justify-between font-heading text-[14.5px] font-bold">
        {title}
        {aside && <small className="font-body text-[11.5px] font-medium text-mute">{aside}</small>}
      </h2>
    )}
    {children}
  </section>
)

const Stat = ({ n, label, sub }) => (
  <div className="rounded-2xl border border-line bg-paper p-3">
    <div className="font-heading text-xl font-bold">{n}</div>
    <div className="text-[11.5px] text-mute">{label}</div>
    {sub && <div className="mt-1 text-[11px] text-mute">{sub}</div>}
  </div>
)

function ActionButtons({ user, onAction, className = '' }) {
  const base = 'flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-3 text-[13.5px] font-semibold lg:flex-none lg:py-2.5 lg:text-[13px]'
  return user.status === 'active' ? (
    <div className={`flex gap-2.5 ${className}`}>
      <button type="button" onClick={() => onAction('warn')} className={`${base} border border-[#EEDB9F] bg-amberbg text-amber`}>
        <TriangleAlert size={16} />
        Beri Peringatan
      </button>
      <button type="button" onClick={() => onAction('disable')} className={`${base} border border-warn bg-paper text-warn`}>
        <Ban size={16} />
        Nonaktifkan
      </button>
    </div>
  ) : (
    <div className={`flex gap-2.5 ${className}`}>
      <button type="button" onClick={() => onAction('enable')} className={`${base} bg-pine text-white`}>
        <RotateCcw size={16} />
        Aktifkan Kembali
      </button>
    </div>
  )
}

export default function AdminUserDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const back = state?.back ?? '/admin/users'
  const { data, error, loading, reload } = useAsync(() => getAdminUser(id), [id])
  const [user, setUser] = useState(null)
  const [action, setAction] = useState(null)
  const [proMode, setProMode] = useState(null) // 'grant' | 'revoke'
  const toast = useToast()
  // peringatan yang akan ditarik: { warning, number }
  const [revoking, setRevoking] = useState(null)
  const [revokeBusy, setRevokeBusy] = useState(false)
  // data terbaru setelah tindakan menggantikan hasil muat awal
  const u = user?.id === id ? user : data

  const publicProfile =
    u && (u.status === 'disabled' ? 'Disembunyikan' : u.profileHiddenByAdmin ? 'Disembunyikan admin' : u.isProfilePublic ? 'link' : 'Privat')
  const warnCount = u?.warnings.length ?? 0

  return (
    <>
      <AdminTopBar title="Detail Pengguna" onBack={() => navigate(back)} />
      <div className="mx-auto max-w-[1240px] px-5 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-6">
        <div className="mb-4 hidden items-center gap-2 text-[12.5px] text-mute lg:flex">
          <Link to={back} className="inline-flex items-center gap-1 font-semibold text-leaf-deep">
            <ChevronLeft size={15} />
            Kelola User
          </Link>
          <span>/</span>
          <span>{u ? `@${u.username}` : ''}</span>
        </div>

        {loading && !u && <div className="h-40 animate-pulse rounded-2xl bg-line/50" />}
        {error && !u && (
          <StateCard
            icon={CircleAlert}
            warn
            title={error.status === 404 ? 'Pengguna tidak ditemukan' : 'Gagal memuat pengguna'}
            action={error.status === 404 ? null : <RetryButton onClick={reload} />}
          >
            {error.status === 404 ? 'Akun ini tidak ada atau bukan akun pendaki.' : errorText(error, 'Periksa koneksi internet, lalu coba lagi.')}
          </StateCard>
        )}

        {u && (
          <>
            <div className="mb-4 hidden items-center justify-between gap-3 lg:flex">
              <h1 className="font-heading text-2xl font-bold">Detail Pengguna</h1>
              <ActionButtons user={u} onAction={setAction} />
            </div>
            <div className="grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper p-4">
                  <UserAvatar name={u.name} size={56} />
                  <div className="min-w-0">
                    <b className="block font-heading text-[17px]">{u.name}</b>
                    <span className="text-xs font-medium text-leaf-deep">@{u.username}</span>
                    <span className="mb-2 mt-0.5 block break-all text-xs text-mute">{u.email}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusChip status={u.status} />
                      <WarningChip count={warnCount} />
                    </div>
                  </div>
                </div>

                {u.status === 'disabled' && u.disabled ? (
                  <div className="flex items-start gap-2.5 rounded-[14px] border border-[#F0D3BD] bg-warnbg px-3.5 py-3 text-[12.5px] leading-normal text-warn">
                    <Ban size={17} className="mt-0.5 shrink-0" />
                    <div>
                      <b className="font-semibold">Dinonaktifkan {dayLabel(u.disabled.at)}</b> · {reasonLabel(u.disabled.reason)}
                      {u.disabled.note && (
                        <>
                          <br />
                          {u.disabled.note}
                        </>
                      )}
                      <br />
                      Profil dan entri publik disembunyikan
                      {u.disabled.hideReviews ? ', ulasannya juga disembunyikan' : ', ulasan yang tayang tetap tampil'}.
                    </div>
                  </div>
                ) : (
                  warnCount >= 3 && (
                    <div className="flex items-start gap-2.5 rounded-[14px] border border-[#EEDB9F] bg-amberbg px-3.5 py-3 text-[12.5px] leading-normal text-amber">
                      <TriangleAlert size={17} className="mt-0.5 shrink-0" />
                      <div>
                        <b className="font-semibold">Sudah {warnCount} peringatan.</b> Pertimbangkan untuk menonaktifkan akun ini. Keputusan tetap di tanganmu.
                      </div>
                    </div>
                  )
                )}

                <Section>
                  <div className="flex justify-between gap-3.5 pb-2 text-[12.5px]">
                    <span className="text-mute">Bergabung</span>
                    <b className="font-medium">{dayLabel(u.createdAt)}</b>
                  </div>
                  <div className="flex justify-between gap-3.5 border-t border-line pt-2 text-[12.5px]">
                    <span className="text-mute">Profil publik</span>
                    {publicProfile === 'link' ? (
                      <a href={`/u/${u.username}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-leaf-deep">
                        Lihat /u/{u.username}
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <b className="font-medium">{publicProfile}</b>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3.5 border-t border-line pt-2 text-[12.5px]">
                    <span className="text-mute">Paket</span>
                    <b className="font-medium">{u.isPro ? `Pro${u.proUntil ? ` sampai ${dayLabel(u.proUntil)}` : ''}` : 'Free'}</b>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setProMode('grant')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6D3A3] bg-[#F7F0DC] px-3 py-1.5 text-[12px] font-semibold text-[#7A5A1E]"
                    >
                      <Sparkles size={13} />
                      {u.isPro ? 'Perpanjang Pro' : 'Beri Pro'}
                    </button>
                    {u.isPro && (
                      <button
                        type="button"
                        onClick={() => setProMode('revoke')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-semibold text-warn"
                      >
                        Cabut Pro
                      </button>
                    )}
                  </div>
                </Section>

                <div className="grid grid-cols-2 gap-2.5">
                  <Stat
                    n={u.stats.logbooks.total}
                    label="Logbook"
                    sub={`${u.stats.logbooks.verified} terverifikasi · ${u.stats.logbooks.manual} manual`}
                  />
                  <Stat
                    n={u.stats.reviews.total}
                    label="Ulasan"
                    sub={`${u.stats.reviews.approved} tayang · ${u.stats.reviews.rejected} ditolak · ${u.stats.reviews.pending} menunggu`}
                  />
                  <Stat n={u.stats.checklists} label="Checklist" />
                  <Stat n={u.stats.publicEntries} label="Entri publik" />
                </div>
              </div>

              <div className="space-y-3">
                <Section title="Ulasan terbaru" aside={u.recentReviews.length ? 'maks. 3' : ''}>
                  {u.recentReviews.length ? (
                    u.recentReviews.map((r) => {
                      const [label, cls] = REVIEW_STATUS[r.status]
                      return (
                        <div key={r.id} className="border-t border-line py-2.5 first:border-t-0 first:pt-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <Stars value={r.rating} size={12} />
                            <b className="font-semibold">{r.mountain?.name ?? 'Gunung dihapus'}</b>
                            <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${cls}`}>{label}</span>
                          </div>
                          <p className="mt-1 text-xs leading-normal text-[#3A4640]">{r.text}</p>
                        </div>
                      )
                    })
                  ) : (
                    <p className="text-[12.5px] text-mute">Belum menulis ulasan.</p>
                  )}
                </Section>
                <Section title="Riwayat peringatan" aside={warnCount ? `${warnCount} kali` : ''}>
                  {warnCount ? (
                    u.warnings.map((w, i) => (
                      <div key={i} className="flex gap-2.5 border-t border-line py-2.5 first:border-t-0 first:pt-0">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amberbg text-[11px] font-bold text-amber">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                          <b className="block text-[12.5px] font-semibold">{reasonLabel(w.reason)}</b>
                          <small className="mt-px block text-[11.5px] leading-snug text-mute">
                            {dayLabel(w.createdAt)}
                            {w.note && ` · ${w.note}`}
                          </small>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRevoking({ warning: w, number: i + 1 })}
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold text-mute hover:bg-stone hover:text-warn"
                          aria-label={`Tarik peringatan ke-${i + 1}`}
                        >
                          <Undo2 size={13} />
                          Tarik
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-[12.5px] text-mute">Belum pernah diberi peringatan.</p>
                  )}
                </Section>
              </div>
            </div>

            {/* tombol aksi mobile, menempel di bawah */}
            <ActionButtons
              user={u}
              onAction={setAction}
              className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-stone px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3.5 lg:hidden"
            />
          </>
        )}
      </div>

      {revoking && u && (
        <ConfirmDialog
          icon={Undo2}
          danger
          busy={revokeBusy}
          title={`Tarik peringatan ke-${revoking.number}?`}
          confirmLabel="Ya, Tarik"
          onCancel={() => !revokeBusy && setRevoking(null)}
          onConfirm={async () => {
            setRevokeBusy(true)
            try {
              setUser(await revokeWarning(u.id, revoking.warning.createdAt))
              setRevoking(null)
              toast.success('Peringatan ditarik dan pengguna sudah diberi tahu')
            } catch (err) {
              toast.error(errorText(err, 'Gagal menarik peringatan. Coba lagi.'))
              if (err.status === 404) {
                setRevoking(null)
                setUser(await getAdminUser(u.id).catch(() => u))
              }
            } finally {
              setRevokeBusy(false)
            }
          }}
        >
          Peringatan <b>{reasonLabel(revoking.warning.reason)}</b> ({dayLabel(revoking.warning.createdAt)}) akan dihapus dari
          riwayat <b>@{u.username}</b> dan jumlah peringatannya berkurang. Pengguna menerima notifikasi bahwa peringatan itu
          ditarik. Pakai ini bila peringatan diberikan karena keliru.
        </ConfirmDialog>
      )}

      {proMode && u && (
        <ProSheet
          mode={proMode}
          user={u}
          onClose={() => setProMode(null)}
          onDone={(pro) => {
            setProMode(null)
            setUser({ ...u, ...pro })
          }}
        />
      )}
      {action && u && (
        <UserActionSheets
          action={action}
          user={u}
          onClose={() => setAction(null)}
          onDone={(updated) => {
            setAction(null)
            setUser(updated)
          }}
        />
      )}
    </>
  )
}

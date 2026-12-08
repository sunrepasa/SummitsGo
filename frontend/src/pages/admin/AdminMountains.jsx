import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Archive, CircleAlert, Eye, Flag, Globe, Mountain, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import AdminTopBar, { AdminChip } from '../../components/admin/AdminTopBar'
import ActionMenu from '../../components/admin/ActionMenu'
import StateCard, { RetryButton } from '../../components/admin/StateCard'
import MountainDetail from '../../components/admin/mountains/MountainDetail'
import MountainForm from '../../components/admin/mountains/MountainForm'
import { Cover, DiffChip, StatusChip } from '../../components/admin/mountains/MountainBits'
import { BASE, STATUSES, STATUS_LABEL, placeText, postCount, usageText, usageTotal } from '../../components/admin/mountains/mountainFormat'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/FormControls'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { archiveMountain, deleteMountain, getAllAdminMountains, restoreMountain, setMountainStatus } from '../../api/admin'
import { dayLabel, formatNumber } from '../../utils/adminStats'
import { errorText } from '../../utils/errors'

const loadAll = async () => {
  const [active, archived] = await Promise.all([getAllAdminMountains('false'), getAllAdminMountains('true')])
  return [...active, ...archived]
}

function Completeness({ m }) {
  if (m.archivedAt) return <span className="text-[11.5px] text-mute">Diarsipkan {dayLabel(m.archivedAt)} · tidak tampil ke pengunjung</span>
  return m.missing.count ? (
    <span className="text-[11.5px] font-semibold text-[#9A6A12]">{m.missing.count} data belum diisi</span>
  ) : (
    <span className="text-[11.5px] font-semibold text-leaf-deep">Data lengkap</span>
  )
}

const mapCount = (m) => m.routes.filter((r) => r.mapAvailable).length

// Kelola Gunung. Rute /admin/mountains/* — "" daftar, "archived" arsip, "new" tambah,
// ":id" detail, ":id/edit" ubah. Data semua gunung dimuat sekali dan dipakai bersama semua tampilan.
export default function AdminMountains() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const desktop = useIsDesktop()
  const [search, setSearch] = useSearchParams()
  const parts = (useParams()['*'] ?? '').split('/').filter(Boolean)
  const { data, error, loading, reload } = useAsync(loadAll, [])
  const [local, setLocal] = useState(null)
  const all = local ?? data ?? []
  const [q, setQ] = useState('')
  const dirtyRef = useRef(false)
  const [leaveTo, setLeaveTo] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind: 'archive'|'delete'|'inUse', mountain }
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  const view = !parts.length ? 'list' : parts[0] === 'archived' ? 'archived' : parts[0] === 'new' ? 'new' : parts[1] === 'edit' ? 'edit' : 'detail'
  const current = ['detail', 'edit'].includes(view) ? all.find((m) => m.id === parts[0]) : null
  const status = STATUSES.some(([k]) => k === search.get('status')) ? search.get('status') : 'all'

  const go = (path) => {
    if (dirtyRef.current) setLeaveTo(path)
    else navigate(path)
  }
  const upsert = (saved) => setLocal(all.some((m) => m.id === saved.id) ? all.map((m) => (m.id === saved.id ? saved : m)) : [...all, saved])
  const listOf = (m) => (m?.archivedAt ? `${BASE}/archived` : BASE)

  const act = async (fn, success, fallback) => {
    setBusy(true)
    try {
      const saved = await fn()
      if (saved) upsert(saved)
      toast.success(success)
      setConfirm(null)
      return true
    } catch (err) {
      toast.error(errorText(err, fallback))
      return false
    } finally {
      setBusy(false)
    }
  }

  const changeStatus = (m, next) => act(() => setMountainStatus(m.id, next), `Status ${m.name}: ${STATUS_LABEL[next]}`, 'Gagal mengubah status')
  const archive = (m) => act(() => archiveMountain(m.id), 'Gunung diarsipkan', 'Gagal mengarsipkan gunung')
  const restore = (m) => act(() => restoreMountain(m.id), 'Gunung dipulihkan dan tampil lagi di situs', 'Gagal memulihkan gunung')
  const askDelete = (m) => {
    setTyped('')
    setConfirm({ kind: usageTotal(m.usage) ? 'inUse' : 'delete', mountain: m })
  }
  const remove = async (m) => {
    setBusy(true)
    try {
      await deleteMountain(m.id)
      setLocal(all.filter((x) => x.id !== m.id))
      toast.success('Gunung dihapus permanen')
      setConfirm(null)
      if (current?.id === m.id) navigate(listOf(m), { replace: true })
    } catch (err) {
      if (err?.code === 'MOUNTAIN_IN_USE') {
        upsert({ ...m, usage: err.usage ?? m.usage })
        setConfirm({ kind: 'inUse', mountain: { ...m, usage: err.usage ?? m.usage } })
      } else toast.error(errorText(err, 'Gagal menghapus gunung'))
    } finally {
      setBusy(false)
    }
  }

  const menuFor = (m) => {
    const used = usageTotal(m.usage) ? `Tidak bisa: dipakai ${usageText(m.usage)}` : 'Belum dipakai pengguna'
    const del = { icon: Trash2, label: 'Hapus Permanen', sub: used, tone: 'warn', onClick: () => askDelete(m) }
    const detail = { icon: Eye, label: 'Lihat Detail', onClick: () => go(`${BASE}/${m.id}`) }
    const items = m.archivedAt
      ? [detail, { icon: RotateCcw, label: 'Pulihkan', sub: 'Tampil lagi di situs', onClick: () => restore(m) }, del]
      : [
          detail,
          { icon: Pencil, label: 'Edit', onClick: () => go(`${BASE}/${m.id}/edit`) },
          ...STATUSES.map(([key, label]) => ({
            icon: Flag,
            label: `Status: ${label}`,
            sub: m.status === key ? 'Status sekarang' : undefined,
            disabled: m.status === key,
            onClick: () => changeStatus(m, key),
          })),
          { icon: Archive, label: 'Arsipkan', sub: 'Sembunyikan dari pengunjung, bisa dipulihkan', onClick: () => setConfirm({ kind: 'archive', mountain: m }) },
          del,
        ]
    return (
      <ActionMenu
        label={`Aksi untuk ${m.name}`}
        header={
          <>
            <b className="block font-heading text-[14.5px]">{m.name}</b>
            <span className="text-[12px] text-mute">{placeText(m)}</span>
          </>
        }
        items={items}
      />
    )
  }

  const dialogs = (
    <>
      {leaveTo && (
        <ConfirmDialog
          icon={CircleAlert}
          danger
          title="Buang perubahan?"
          confirmLabel="Buang"
          cancelLabel="Lanjut mengubah"
          onCancel={() => setLeaveTo(null)}
          onConfirm={() => {
            dirtyRef.current = false
            navigate(leaveTo)
            setLeaveTo(null)
          }}
        >
          Perubahan data gunung belum disimpan dan akan hilang. Jalur dan pos yang sudah disimpan tidak terpengaruh.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'archive' && (
        <ConfirmDialog
          icon={Archive}
          title={`Arsipkan ${confirm.mountain.name}?`}
          confirmLabel="Arsipkan"
          busyLabel="Mengarsipkan..."
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => archive(confirm.mountain)}
        >
          <b>{confirm.mountain.name}</b> akan disembunyikan dari pengunjung (pencarian, beranda, dan halaman detail).
          {usageTotal(confirm.mountain.usage) > 0 && (
            <>
              {' '}
              Data <b>{usageText(confirm.mountain.usage)}</b> pengguna tetap utuh.
            </>
          )}{' '}
          Bisa dipulihkan kapan saja dari Gunung Diarsipkan.
          <br />
          <br />
          Jika jalur hanya ditutup sementara, cukup ubah status menjadi Jalur Tutup.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'inUse' && (
        <ConfirmDialog
          icon={CircleAlert}
          title="Tidak bisa dihapus permanen"
          confirmLabel={confirm.mountain.archivedAt ? 'Tutup' : 'Arsipkan Saja'}
          busyLabel="Mengarsipkan..."
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => (confirm.mountain.archivedAt ? setConfirm(null) : archive(confirm.mountain))}
        >
          <b>{confirm.mountain.name}</b> masih dipakai <b>{usageText(confirm.mountain.usage)}</b> pengguna. Menghapusnya akan merusak riwayat
          mereka.
          <br />
          <br />
          {confirm.mountain.archivedAt
            ? 'Gunung ini sudah diarsipkan, jadi tidak tampil ke pengunjung.'
            : 'Arsipkan saja agar tidak tampil ke pengunjung tanpa menghilangkan data pengguna.'}
        </ConfirmDialog>
      )}
      {confirm?.kind === 'delete' && (
        <ConfirmDialog
          icon={Trash2}
          danger
          title={`Hapus ${confirm.mountain.name} permanen?`}
          confirmLabel="Hapus Permanen"
          busyLabel="Menghapus..."
          busy={busy}
          confirmDisabled={typed.trim() !== confirm.mountain.name}
          onCancel={() => setConfirm(null)}
          onConfirm={() => remove(confirm.mountain)}
        >
          <b>{confirm.mountain.name}</b> beserta <b>{confirm.mountain.routes.length} jalur</b> dan <b>{postCount(confirm.mountain)} pos</b>-nya akan
          dihapus permanen. Gunung ini belum dipakai logbook, checklist, atau ulasan mana pun. Tindakan ini tidak bisa dibatalkan.
          <span className="mt-3 block text-left">
            <Input aria-label="Ketik nama gunung" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={confirm.mountain.name} />
            <small className="mt-1 block text-[11px] text-mute">Ketik &quot;{confirm.mountain.name}&quot; untuk mengonfirmasi</small>
          </span>
        </ConfirmDialog>
      )}
    </>
  )

  const placeholder = <div className="mx-5 mt-4 h-[320px] animate-pulse rounded-2xl border border-line bg-paper lg:mx-8" />
  const notFound = (
    <>
      <AdminTopBar title="Gunung" onBack={() => navigate(BASE)} />
      <div className="px-5 pt-4 lg:px-8 lg:pt-8">
        {error ? (
          <StateCard icon={CircleAlert} warn title="Gagal memuat gunung" action={<RetryButton onClick={reload} />}>
            Periksa koneksi internet, lalu coba lagi.
          </StateCard>
        ) : (
          <StateCard icon={CircleAlert} warn title="Gunung tidak ditemukan">
            Gunung ini mungkin sudah dihapus.
          </StateCard>
        )}
      </div>
    </>
  )

  // ---- tambah / edit ----
  if (view === 'new' || view === 'edit') {
    if (view === 'edit' && !current) return loading && !local ? placeholder : notFound
    if (current?.archivedAt) return notFound
    const back = current ? `${BASE}/${current.id}` : BASE
    return (
      <>
        <MountainForm
          key={current?.id ?? 'new'}
          mountain={current}
          created={Boolean(location.state?.created)}
          desktop={desktop}
          dirtyRef={dirtyRef}
          go={go}
          onRoutesChange={upsert}
          onSaved={(saved, isNew) => {
            upsert(saved)
            if (isNew) navigate(`${BASE}/${saved.id}/edit`, { replace: true, state: { created: true } })
            else if (!location.state?.created) navigate(`${BASE}/${saved.id}`)
          }}
          onClose={() => go(back)}
        />
        {dialogs}
      </>
    )
  }

  // ---- detail ----
  if (view === 'detail') {
    if (!current) return loading && !local ? placeholder : notFound
    return (
      <>
        <MountainDetail
          mountain={current}
          onBack={() => navigate(listOf(current))}
          onEdit={() => navigate(`${BASE}/${current.id}/edit`)}
          onArchive={() => setConfirm({ kind: 'archive', mountain: current })}
          onRestore={() => restore(current)}
          onDelete={() => askDelete(current)}
        />
        {dialogs}
      </>
    )
  }

  // ---- daftar ----
  const archivedView = view === 'archived'
  const needle = q.trim().toLowerCase()
  const scope = all.filter((m) => Boolean(m.archivedAt) === archivedView)
  const items = scope.filter(
    (m) => (archivedView || status === 'all' || m.status === status) && (!needle || `${m.name} ${m.province} ${m.location}`.toLowerCase().includes(needle)),
  )
  const setStatus = (key) => {
    if (archivedView) navigate(key === 'all' ? BASE : `${BASE}?status=${key}`)
    else setSearch(key === 'all' ? {} : { status: key }, { replace: true })
  }
  const chip = (on) => `whitespace-nowrap rounded-full border px-[13px] py-[7px] text-xs font-semibold ${on ? 'border-pine bg-pine text-white' : 'border-line bg-paper text-mute'}`
  const ready = Boolean(local || data)

  const states = error && !local ? (
    <StateCard icon={CircleAlert} warn title="Gagal memuat daftar gunung" action={<RetryButton onClick={reload} />}>
      Periksa koneksi internet, lalu coba lagi.
    </StateCard>
  ) : !ready ? null : !scope.length && archivedView ? (
    <StateCard icon={Archive} title="Tidak ada gunung yang diarsipkan">
      Gunung yang diarsipkan disembunyikan dari pengunjung dan bisa dipulihkan dari sini.
    </StateCard>
  ) : !scope.length ? (
    <StateCard
      icon={Mountain}
      title="Belum ada gunung"
      action={
        <button type="button" onClick={() => go(`${BASE}/new`)} className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-[9px] text-[12.5px] font-semibold text-white">
          <Plus size={15} />
          Tambah Gunung
        </button>
      }
    >
      Tambahkan gunung pertama, lalu isi jalur dan posnya.
    </StateCard>
  ) : !items.length ? (
    <StateCard
      icon={Search}
      title="Tidak ada gunung yang cocok"
      action={
        <button
          type="button"
          onClick={() => {
            setQ('')
            if (!archivedView) setSearch({}, { replace: true })
          }}
          className="mt-1.5 rounded-full border border-line bg-paper px-4 py-[9px] text-[12.5px] font-semibold"
        >
          Reset pencarian
        </button>
      }
    >
      Coba kata kunci atau filter status yang lain.
    </StateCard>
  ) : null

  const open = (m) => go(`${BASE}/${m.id}`)

  return (
    <>
      {archivedView ? (
        <AdminTopBar title="Gunung Diarsipkan" back={BASE} />
      ) : (
        <AdminTopBar
          right={
            <div className="flex items-center gap-2">
              <AdminChip />
              <Link to="/" aria-label="Lihat situs" className="flex size-[38px] items-center justify-center rounded-full border border-line bg-paper">
                <Globe size={18} />
              </Link>
            </div>
          }
        />
      )}
      <div className="mx-auto max-w-[1400px] px-5 pb-8 lg:px-8">
        <div className="flex items-end justify-between gap-3 pb-3 pt-[18px] lg:pb-4 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:text-2xl">{archivedView ? 'Gunung Diarsipkan' : 'Kelola Gunung'}</h1>
            <p className="mt-0.5 hidden text-[13px] text-mute lg:block">
              {archivedView
                ? 'Disembunyikan dari pengunjung. Data pengguna tetap utuh dan gunung bisa dipulihkan kapan saja.'
                : 'Data gunung, jalur, pos, dan peta yang tampil ke pengunjung.'}
            </p>
          </div>
          {!archivedView && (
            <button
              type="button"
              onClick={() => go(`${BASE}/new`)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-pine px-4 py-2.5 text-[13px] font-semibold text-white"
            >
              <Plus size={16} />
              Tambah Gunung
            </button>
          )}
        </div>

        <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <label className="relative block lg:w-[340px]">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama gunung atau provinsi" aria-label="Cari gunung" className="pl-10" />
          </label>
          <div className={`-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0 ${archivedView ? 'lg:hidden' : ''}`}>
            <button type="button" className={chip(!archivedView && status === 'all')} onClick={() => setStatus('all')}>
              Semua
            </button>
            {STATUSES.map(([key, label]) => (
              <button key={key} type="button" className={chip(!archivedView && status === key)} onClick={() => setStatus(key)}>
                {label}
              </button>
            ))}
            <button type="button" className={`${chip(archivedView)} lg:hidden`} onClick={() => navigate(`${BASE}/archived`)}>
              Diarsipkan
            </button>
          </div>
        </div>
        {ready && items.length > 0 && (
          <p className="mb-2 text-[12px] text-mute">
            {items.length} gunung{archivedView ? ' diarsipkan' : ''}
          </p>
        )}

        {loading && !local && (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[104px] animate-pulse rounded-2xl border border-line bg-paper" />
            ))}
          </div>
        )}
        {states}

        {items.length > 0 && !desktop && (
          <div className="stagger space-y-2.5">
            {items.map((m) => (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => open(m)}
                onKeyDown={(e) => e.key === 'Enter' && open(m)}
                className="lift flex cursor-pointer gap-3 rounded-2xl border border-line bg-paper p-3"
              >
                <Cover url={m.cover} className={`size-[72px] shrink-0 rounded-xl ${m.archivedAt ? 'opacity-60' : ''}`} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate font-heading text-[14.5px]">{m.name}</b>
                  <span className="block truncate text-[11.5px] text-mute">{placeText(m)}</span>
                  <div className="my-1.5 flex flex-wrap gap-1">
                    <DiffChip value={m.difficulty} />
                    <StatusChip mountain={m} />
                  </div>
                  <Completeness m={m} />
                </div>
                {menuFor(m)}
              </div>
            ))}
          </div>
        )}

        {items.length > 0 && desktop && (
          <div className="rounded-2xl border border-line bg-paper">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-mute">
                <tr>
                  <th className="px-4 py-3">Gunung</th>
                  <th className="px-3 py-3">Ketinggian</th>
                  <th className="px-3 py-3">Kesulitan</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Jalur</th>
                  <th className="px-3 py-3">{archivedView ? 'Diarsipkan' : 'Kelengkapan'}</th>
                  <th className="px-3 py-3">Dipakai pengguna</th>
                  <th className="w-12 px-2 py-3" />
                </tr>
              </thead>
              <tbody className="stagger">
                {items.map((m) => (
                  <tr key={m.id} onClick={() => open(m)} className="cursor-pointer border-t border-line first:border-t-0 hover:bg-[#F7F9F5]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Cover url={m.cover} iconSize={16} className="size-11 shrink-0 rounded-[10px]" />
                        <div className="min-w-0">
                          <b className="block font-heading text-[14px]">{m.name}</b>
                          <span className="text-[11.5px] text-mute">{placeText(m)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{formatNumber(m.elevation)} mdpl</td>
                    <td className="px-3 py-3">
                      <DiffChip value={m.difficulty} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusChip mountain={m} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {m.routes.length} jalur
                      {m.routes.length > 0 && (
                        <small className="block text-[11.5px] text-mute">
                          {mapCount(m)}/{m.routes.length} punya peta
                        </small>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {archivedView ? <span className="text-[12px]">{dayLabel(m.archivedAt)}</span> : <Completeness m={m} />}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#4A5850]">{usageTotal(m.usage) ? usageText(m.usage) : <span className="text-mute">Belum dipakai</span>}</td>
                    <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                      {menuFor(m)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialogs}
    </>
  )
}

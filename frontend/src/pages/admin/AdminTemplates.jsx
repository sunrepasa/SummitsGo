import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CircleAlert, Copy, Eye, EyeOff, Info, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react'
import AdminTopBar from '../../components/admin/AdminTopBar'
import ActionMenu from '../../components/admin/ActionMenu'
import StateCard, { RetryButton } from '../../components/admin/StateCard'
import TemplateEditor from '../../components/admin/templates/TemplateEditor'
import { countLabel } from '../../components/admin/templates/templateLimits'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { deleteAdminTemplate, duplicateAdminTemplate, getAdminTemplates, setTemplateVisibility } from '../../api/admin'
import { errorText } from '../../utils/errors'

const BASE = '/admin/templates'

function TemplateCard({ template, active, onOpen, menu }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className={`flex cursor-pointer gap-3 rounded-2xl border bg-paper p-3.5 text-left ${active ? 'border-pine ring-1 ring-pine' : 'border-line'}`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${template.isVisible ? 'bg-[#E7F0E1] text-pine' : 'bg-stone text-mute'}`}>
        <ListChecks size={19} />
      </span>
      <div className={`min-w-0 flex-1 ${template.isVisible ? '' : 'opacity-60'}`}>
        <div className="flex items-center gap-2">
          <b className="truncate font-heading text-[14.5px]">{template.name}</b>
          {!template.isVisible && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-stone px-2 py-0.5 text-[10.5px] font-semibold text-mute">
              <EyeOff size={11} />
              Disembunyikan
            </span>
          )}
        </div>
        <span className="text-[11.5px] text-mute">{countLabel(template.itemCount, template.categories.length)}</span>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {template.categories.map((c) => (
            <span key={c} className="rounded-full border border-line bg-stone px-2 py-0.5 text-[10.5px] font-medium text-[#4A5850]">
              {c}
            </span>
          ))}
        </div>
      </div>
      {menu}
    </div>
  )
}

// Template Checklist bawaan. Rute /admin/templates/* — sisa path "new" atau id template membuka editor
// (mobile: halaman sendiri, desktop: panel kanan). Perubahan yang belum disimpan dikonfirmasi dulu sebelum ditinggal.
export default function AdminTemplates() {
  const toast = useToast()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const selected = useParams()['*'] || null
  const { data, error, loading, reload } = useAsync(getAdminTemplates, [])
  // salinan lokal daftar supaya hasil simpan/sembunyikan/duplikat/hapus langsung terlihat tanpa memuat ulang
  const [local, setLocal] = useState(null)
  const items = local ?? data?.items ?? []
  const dirtyRef = useRef(false)
  const [leaveTo, setLeaveTo] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind: 'hide'|'delete', template }
  const [busy, setBusy] = useState(false)

  const isNew = selected === 'new'
  const current = selected && !isNew ? items.find((t) => t.id === selected) : null
  const editorOpen = isNew || Boolean(selected)

  const go = (path) => {
    if (dirtyRef.current) setLeaveTo(path)
    else navigate(path)
  }

  const upsert = (saved) =>
    setLocal(items.some((t) => t.id === saved.id) ? items.map((t) => (t.id === saved.id ? saved : t)) : [...items, saved])

  const onSaved = (saved, created) => {
    upsert(saved)
    // desktop tetap membuka template yang baru disimpan; mobile kembali ke daftar
    if (desktop) navigate(`${BASE}/${saved.id}`, { replace: created })
    else navigate(BASE)
  }

  const duplicate = async (t) => {
    try {
      const copy = await duplicateAdminTemplate(t.id)
      setLocal([...items, copy])
      toast.success(`${copy.name} dibuat dan disembunyikan dulu`)
    } catch (err) {
      toast.error(errorText(err, 'Gagal menduplikat template'))
    }
  }

  const setVisible = async (t, isVisible) => {
    setBusy(true)
    try {
      upsert(await setTemplateVisibility(t.id, isVisible))
      toast.success(isVisible ? `${t.name} tampil lagi ke pengguna` : `${t.name} disembunyikan`)
      setConfirm(null)
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengubah status template'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (t) => {
    setBusy(true)
    try {
      await deleteAdminTemplate(t.id)
      setLocal(items.filter((x) => x.id !== t.id))
      toast.success(`${t.name} dihapus`)
      setConfirm(null)
      if (selected === t.id) {
        dirtyRef.current = false
        navigate(BASE, { replace: true })
      }
    } catch (err) {
      toast.error(errorText(err, 'Gagal menghapus template'))
    } finally {
      setBusy(false)
    }
  }

  const menuFor = (t) => (
    <ActionMenu
      label={`Aksi untuk ${t.name}`}
      header={
        <>
          <b className="block font-heading text-[14.5px]">{t.name}</b>
          <span className="text-[12px] text-mute">
            {t.itemCount} barang · dipakai di {t.usage} checklist
          </span>
        </>
      }
      items={[
        { icon: Pencil, label: 'Ubah', onClick: () => go(`${BASE}/${t.id}`) },
        { icon: Copy, label: 'Duplikat', onClick: () => duplicate(t) },
        t.isVisible
          ? { icon: EyeOff, label: 'Sembunyikan', onClick: () => setConfirm({ kind: 'hide', template: t }) }
          : { icon: Eye, label: 'Tampilkan', onClick: () => setVisible(t, true) },
        { icon: Trash2, label: 'Hapus', tone: 'warn', onClick: () => setConfirm({ kind: 'delete', template: t }) },
      ]}
    />
  )

  const editor = (variant) =>
    isNew || current ? (
      <TemplateEditor
        key={selected}
        template={isNew ? null : current}
        variant={variant}
        dirtyRef={dirtyRef}
        onSaved={onSaved}
        onClose={() => go(BASE)}
      />
    ) : loading ? (
      <div className="h-[320px] animate-pulse rounded-2xl border border-line bg-paper" />
    ) : (
      <StateCard icon={CircleAlert} warn title="Template tidak ditemukan">
        Template ini mungkin sudah dihapus.
      </StateCard>
    )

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
          Perubahan pada template ini belum disimpan dan akan hilang.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'hide' && (
        <ConfirmDialog
          icon={EyeOff}
          title={`Sembunyikan ${confirm.template.name}?`}
          confirmLabel="Sembunyikan"
          busyLabel="Menyembunyikan..."
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => setVisible(confirm.template, false)}
        >
          Template tidak muncul lagi di pilihan pengguna saat membuat checklist. Checklist yang sudah dibuat dari template ini tidak
          berubah, dan template bisa ditampilkan lagi kapan saja.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'delete' && (
        <ConfirmDialog
          icon={Trash2}
          danger
          title={`Hapus ${confirm.template.name}?`}
          confirmLabel="Hapus"
          busyLabel="Menghapus..."
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => remove(confirm.template)}
        >
          Template ini dipakai di {confirm.template.usage} checklist. Checklist tersebut tidak terpengaruh, tapi template tidak bisa
          dikembalikan. Kalau ragu, pilih Sembunyikan.
        </ConfirmDialog>
      )}
    </>
  )

  // ---- mobile: editor sebagai halaman sendiri ----
  if (editorOpen && !desktop) {
    return (
      <>
        {editor('page')}
        {dialogs}
      </>
    )
  }

  const shownCount = items.filter((t) => t.isVisible).length

  const list = (
    <div className="stagger flex flex-col gap-2.5 px-5 pb-6 lg:px-0">
      <p className="flex items-start gap-2 rounded-[14px] border border-line bg-[#EEF1EC] px-3.5 py-3 text-[12px] leading-normal text-[#3A4640]">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          Template yang tampil muncul di pilihan <b>Template Default Sistem</b> saat pengguna membuat checklist. Template pribadi pengguna
          tidak ditampilkan di sini.
        </span>
      </p>
      {loading && !local && [1, 2, 3].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-2xl border border-line bg-paper" />)}
      {error && !local && (
        <StateCard icon={CircleAlert} warn title="Gagal memuat template" action={<RetryButton onClick={reload} />}>
          Periksa koneksi internet, lalu coba lagi.
        </StateCard>
      )}
      {(local || data) && !items.length && (
        <StateCard
          icon={ListChecks}
          title="Belum ada template bawaan"
          action={
            <button type="button" onClick={() => go(`${BASE}/new`)} className="mt-1.5 rounded-full bg-pine px-4 py-[9px] text-[12.5px] font-semibold text-white">
              Tambah Template
            </button>
          }
        >
          Template bawaan membantu pengguna menyusun checklist pendakian lebih cepat.
        </StateCard>
      )}
      {items.map((t) => (
        <TemplateCard key={t.id} template={t} active={selected === t.id} onOpen={() => go(`${BASE}/${t.id}`)} menu={menuFor(t)} />
      ))}
    </div>
  )

  return (
    <>
      <AdminTopBar title="Template Checklist" back="/admin/account" />
      <div className="mx-auto max-w-[1400px]">
        <div className="flex items-end justify-between gap-3 px-5 pb-3 pt-[18px] lg:px-8 lg:pb-4 lg:pt-[30px]">
          <div>
            <h1 className="font-heading text-xl font-bold lg:text-2xl">Template Bawaan</h1>
            <p className="mt-0.5 text-[12.5px] text-mute lg:text-[13px]">
              {data || local ? `${items.length} template · ${shownCount} tampil ke pengguna` : 'Memuat...'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => go(`${BASE}/new`)}
            className="inline-flex items-center gap-1.5 rounded-full bg-pine px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <Plus size={16} />
            Tambah
          </button>
        </div>
        <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8">
          <div>{list}</div>
          <div className="hidden pb-8 lg:block">
            {editorOpen ? (
              editor('panel')
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#C9D3C4] px-8 py-16 text-center">
                <span className="mb-1 flex size-[52px] items-center justify-center rounded-full bg-[#E7F0E1] text-pine">
                  <ListChecks size={24} />
                </span>
                <b className="font-heading text-[15px]">Pilih template untuk diubah</b>
                <span className="text-[12.5px] leading-normal text-mute">
                  Klik salah satu template di kiri, atau tekan <b>Tambah</b> untuk membuat template baru.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      {dialogs}
    </>
  )
}

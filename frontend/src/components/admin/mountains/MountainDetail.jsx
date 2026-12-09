import { Link } from 'react-router-dom'
import { Archive, Check, ChevronRight, CircleAlert, Flame, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import AdminTopBar from '../AdminTopBar'
import { btn } from '../buttonStyles'
import RouteCard from './RouteCard'
import WeatherCard from './WeatherCard'
import { Card, Cover, DiffChip, KV, PlainChip, StatusChip } from './MountainBits'
import { BASE, FACILITIES, VOLCANO_LEVELS, missingGeneralText, missingRouteText, placeText, usageText, usageTotal } from './mountainFormat'
import { dayLabel, formatNumber } from '../../../utils/adminStats'

// fasilitas & peringatan diturunkan dari tag pos semua jalur
function facilities(m) {
  return FACILITIES.map(([key, label]) => [
    key === 'blankspot' ? 'Blank spot sinyal' : label,
    m.routes.flatMap((r) =>
      r.posts
        .filter((p) => p.facilities?.includes(key))
        .map((p) => `${p.name} (${r.name})${key === 'danger' && p.dangerNote ? `, ${p.dangerNote.toLowerCase()}` : ''}`),
    ),
  ]).filter(([, list]) => list.length)
}

const contact = (e) => (e && (e.name || e.phone) ? [e.name, e.phone].filter(Boolean).join(', ') : null)

// Detail gunung (hanya baca). Mobile: halaman dengan bilah aksi bawah; desktop: dua kolom + aksi di kepala.
export default function MountainDetail({ mountain: m, onBack, onEdit, onArchive, onRestore, onDelete }) {
  const archived = Boolean(m.archivedAt)
  const used = usageTotal(m.usage)
  const v = m.volcano
  const level = v && VOLCANO_LEVELS.find(([n]) => n === v.level)
  const info = m.hikingInfo
  const fac = facilities(m)
  const estimate = m.routes.map((r) => r.duration).filter(Boolean).join(' / ') || '-'

  const actions = archived ? (
    <>
      <button type="button" onClick={onDelete} className={`${btn.base} ${btn.danger}`}>
        <Trash2 size={16} />
        Hapus Permanen
      </button>
      <button type="button" onClick={onRestore} className={`${btn.base} ${btn.primary}`}>
        <RotateCcw size={16} />
        Pulihkan
      </button>
    </>
  ) : (
    <>
      <button type="button" onClick={onArchive} className={`${btn.base} ${btn.danger}`}>
        <Archive size={16} />
        Arsipkan
      </button>
      <button type="button" onClick={onEdit} className={`${btn.base} ${btn.primary}`}>
        <Pencil size={16} />
        Edit
      </button>
    </>
  )

  const completeness = m.missing.count ? (
    <Card title={`${m.missing.count} data belum diisi`} icon={CircleAlert} className="border-[#E9D49A] bg-[#FFFBEF]">
      {m.missing.general.length > 0 && <KV label="Umum">{missingGeneralText(m.missing)}</KV>}
      {m.missing.routes.map((r) => (
        <KV key={r.routeId} label={`Jalur ${r.name}`}>
          {missingRouteText(r)}
        </KV>
      ))}
      <p className="mt-2 text-[11.5px] leading-normal text-mute">
        Isi hanya data yang sudah diverifikasi. Yang belum jelas sumbernya biarkan kosong; bagian kosong disembunyikan di situs.
      </p>
      {!archived && (
        <button type="button" onClick={onEdit} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-pine">
          Lengkapi di Edit <ChevronRight size={14} />
        </button>
      )}
    </Card>
  ) : (
    <Card title="Data gunung lengkap" icon={Check} />
  )

  const stats = (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl border border-line bg-paper p-3.5">
        <b className="block font-heading text-lg">{formatNumber(m.elevation)}</b>
        <small className="text-[11.5px] text-mute">Ketinggian (mdpl)</small>
      </div>
      <div className="rounded-2xl border border-line bg-paper p-3.5">
        <b className="block font-heading text-[13.5px] leading-snug">{estimate}</b>
        <small className="text-[11.5px] text-mute">Estimasi waktu (dari jalur)</small>
      </div>
    </div>
  )

  const hiking = (
    <Card title="Info Pendakian">
      <KV label="Cara daftar">{info?.registration}</KV>
      <KV label="Tautan resmi">
        {info?.officialLink?.url ? (
          <>
            {info.officialLink.label && <span className="block">{info.officialLink.label}</span>}
            <a href={info.officialLink.url} target="_blank" rel="noreferrer" className="break-all text-[11.5px] font-normal text-pine underline">
              {info.officialLink.url}
            </a>
          </>
        ) : null}
      </KV>
      <KV label="Pemandu">{info?.guide}</KV>
      <KV label="Aturan & persyaratan">{info?.rules}</KV>
      <KV label="Waktu terbaik">{info?.bestTime}</KV>
    </Card>
  )

  const emergency = (
    <Card title="Kontak Darurat">
      <KV label="SAR setempat">{contact(m.emergency.find((e) => e.type === 'sar'))}</KV>
      <KV label="Klinik terdekat">{contact(m.emergency.find((e) => e.type === 'clinic'))}</KV>
    </Card>
  )

  const weather = <WeatherCard weather={m.weather} onEdit={archived ? null : onEdit} />

  return (
    <>
      <AdminTopBar title="Detail Gunung" onBack={onBack} />
      <div className="mx-auto max-w-[1400px] px-5 pb-32 pt-4 lg:px-8 lg:pb-10 lg:pt-[26px]">
        <nav className="mb-3 hidden items-center gap-1.5 text-[12.5px] text-mute lg:flex">
          <Link to={archived ? `${BASE}/archived` : BASE} className="hover:text-pine">
            {archived ? 'Gunung Diarsipkan' : 'Kelola Gunung'}
          </Link>
          <ChevronRight size={13} />
          <span className="font-semibold text-ink">{m.name}</span>
        </nav>

        {archived && (
          <p className="mb-3 flex gap-2.5 rounded-[14px] border border-line bg-[#EEF1EC] px-3.5 py-3 text-[12px] leading-normal text-[#3A4640]">
            <Archive size={16} className="mt-0.5 shrink-0" />
            <span>
              <b>Diarsipkan {dayLabel(m.archivedAt)}.</b> Gunung ini tidak tampil di pencarian, beranda, maupun halaman detail pengunjung.
              {used > 0 && ` Data ${usageText(m.usage)} pengguna tetap utuh.`}
            </span>
          </p>
        )}

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
          <div className="space-y-3">
            <Cover url={m.cover} iconSize={30} className="aspect-[16/7] w-full rounded-2xl" />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-heading text-xl font-bold lg:text-2xl">{m.name}</h1>
                <span className="text-[12.5px] text-mute">{placeText(m)}</span>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <DiffChip value={m.difficulty} />
                  <StatusChip mountain={m} />
                </div>
                <p className="mt-2 text-[11.5px] text-mute">
                  Terakhir diperbarui: {dayLabel(m.updatedAt)}
                  {used > 0 && ` · Dipakai ${usageText(m.usage)}`}
                </p>
              </div>
              <div className="hidden gap-2 lg:flex">{actions}</div>
            </div>

            <div className="space-y-3 lg:hidden">
              {completeness}
              {stats}
            </div>

            {m.description && (
              <Card title="Deskripsi">
                <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-[#3A4640]">{m.description}</p>
              </Card>
            )}

            {v && (
              <Card title="Status Aktivitas Gunung Api" icon={Flame}>
                <KV label="Level">
                  <PlainChip warn>
                    {level?.[1] ?? v.label} ({level?.[2] ?? `Level ${v.level}`})
                  </PlainChip>
                </KV>
                <KV label="Sumber">
                  {v.source?.label || v.source?.url ? (
                    <>
                      {v.source.label}
                      {v.source.url && <small className="block break-all font-normal text-mute">{v.source.url}</small>}
                    </>
                  ) : null}
                </KV>
                <KV label="Diverifikasi">{v.verifiedAt}</KV>
              </Card>
            )}

            <Card title="Jalur & Pos">
              {m.routes.length ? (
                <div className="space-y-2.5">
                  {m.routes.map((r) => (
                    <RouteCard key={r.id} route={r} />
                  ))}
                </div>
              ) : (
                <p className="text-[12.5px] text-mute">Belum ada jalur.</p>
              )}
            </Card>

            <div className="space-y-3 lg:hidden">
              {weather}
              {hiking}
              {emergency}
            </div>

            {fac.length > 0 && (
              <Card title="Fasilitas & Peringatan">
                {fac.map(([label, list]) => (
                  <KV key={label} label={label}>
                    {list.join(', ')}
                  </KV>
                ))}
                <p className="mt-2 text-[11px] text-mute">Diturunkan otomatis dari tag pos.</p>
              </Card>
            )}
          </div>

          <aside className="hidden space-y-3 lg:sticky lg:top-6 lg:block">
            {completeness}
            {stats}
            {weather}
            {hiking}
            {emergency}
          </aside>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-line bg-stone px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3.5 lg:hidden [&>*]:flex-1">
        {actions}
      </div>
    </>
  )
}

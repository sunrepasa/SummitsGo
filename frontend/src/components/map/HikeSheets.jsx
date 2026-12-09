import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Flag, MessageSquare, Phone, Share2, Siren, TriangleAlert } from 'lucide-react'
import BottomSheet from '../ui/BottomSheet'
import Toggle from '../ui/Toggle'
import { copyText } from '../../utils/clipboard'
import { formatDistance } from '../../utils/geo'
import { formatClock, sosMessage, timeOf, timeToday } from '../../utils/hike'

const primary = 'flex w-full items-center justify-center gap-2 rounded-2xl bg-pine py-3.5 text-[14px] font-bold text-white disabled:opacity-60'
const chip = (active) =>
  `rounded-full border px-3.5 py-2 text-[12.5px] font-semibold ${active ? 'border-pine bg-pine text-white' : 'border-line bg-paper'}`

// ---- Mulai Pendakian: jam putar balik dan layar menyala ----
const TURNAROUND_PRESETS = ['10:00', '11:00', '12:00', '13:00']

export function StartSheet({ saved, wakeLockSupported, keepAwake, onKeepAwake, batterySaver, onBatterySaver, onStart, onClose }) {
  const [turnaround, setTurnaround] = useState('')
  const custom = turnaround && !TURNAROUND_PRESETS.includes(turnaround)

  return (
    <BottomSheet
      open
      modal
      title="Mulai Pendakian"
      onClose={onClose}
      footer={
        <button type="button" className={primary} onClick={() => onStart({ turnaroundAt: turnaround ? timeToday(turnaround) : null })}>
          <Flag size={17} /> Mulai Sekarang
        </button>
      }
    >
      {!saved && (
        <p className="mb-4 flex gap-2 rounded-xl bg-warnbg px-3 py-2.5 text-[12px] leading-snug text-warn">
          <TriangleAlert size={15} className="mt-px shrink-0" />
          Peta belum diunduh. Tanpa sinyal, area peta bisa kosong, tapi garis jalur dan posisimu tetap tampil.
        </p>
      )}

      <h3 className="text-[13.5px] font-bold">Jam putar balik</h3>
      <p className="mb-2.5 text-[12px] leading-snug text-mute">
        Bila belum sampai puncak pada jam ini, sebaiknya turun. Kamu diingatkan 30 menit sebelumnya.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip(!turnaround)} onClick={() => setTurnaround('')}>
          Tidak pakai
        </button>
        {TURNAROUND_PRESETS.map((t) => (
          <button key={t} type="button" className={chip(turnaround === t)} onClick={() => setTurnaround(t)}>
            {t.replace(':', '.')}
          </button>
        ))}
        <label className={`${chip(custom)} flex items-center gap-1.5`}>
          Lainnya
          <input
            type="time"
            value={custom ? turnaround : ''}
            onChange={(e) => setTurnaround(e.target.value)}
            className="w-[86px] bg-transparent text-[12.5px] outline-none"
            aria-label="Jam putar balik lainnya"
          />
        </label>
      </div>

      <div className="mt-5 divide-y divide-line border-t border-line">
        <div className="flex items-center justify-between gap-3 py-3.5">
          <div>
            <b className="block text-[13.5px]">Hemat baterai</b>
            <span className="text-[12px] leading-snug text-mute">
              Posisi diambil tiap 45 detik dan layar boleh mati. Cocok untuk pendakian panjang atau baterai pas-pasan.
            </span>
          </div>
          <Toggle checked={batterySaver} onChange={onBatterySaver} label="Hemat baterai" />
        </div>
        {wakeLockSupported && (
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div>
              <b className="block text-[13.5px]">Layar tetap menyala</b>
              <span className="text-[12px] leading-snug text-mute">
                {batterySaver
                  ? 'Dimatikan selama hemat baterai.'
                  : 'Lokasi dan jejak berhenti terekam saat layar mati. Lebih boros baterai.'}
              </span>
            </div>
            <Toggle
              checked={keepAwake && !batterySaver}
              onChange={onKeepAwake}
              disabled={batterySaver}
              label="Layar tetap menyala"
            />
          </div>
        )}
      </div>

      <p className="mt-3 pb-2 text-[11.5px] leading-snug text-mute">
        Waktu dan jejak disimpan di perangkat ini, jadi tetap aman walau halaman tertutup atau tanpa sinyal. Saat
        sampai di puncak, pendakian otomatis tercatat sebagai draf di Logbook.
      </p>
    </BottomSheet>
  )
}

// ---- Darurat: koordinat, SMS, telepon ----
function CallRow({ href, icon: Icon, title, text, tone = 'plain' }) {
  return (
    <a
      href={href}
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${tone === 'danger' ? 'border-warn bg-warnbg text-warn' : 'border-line'}`}
    >
      <Icon size={18} className="shrink-0" />
      <span className="min-w-0">
        <b className="block text-[13.5px]">{title}</b>
        <span className={`text-[11.5px] ${tone === 'danger' ? '' : 'text-mute'}`}>{text}</span>
      </span>
    </a>
  )
}

export function SosSheet({ routeMap, position, contact, live, onStartLive, onClose }) {
  const [copied, setCopied] = useState(false)
  const message = position ? sosMessage(routeMap, position) : ''
  const share = async () => {
    try {
      await navigator.share({ text: message })
    } catch {
      // dibatalkan pengguna
    }
  }
  const wa = contact?.whatsapp?.replace(/\D/g, '')

  return (
    <BottomSheet open modal title="Darurat" titleAddon={<Siren size={18} className="text-warn" />} onClose={onClose}>
      <div className="mb-4 rounded-2xl bg-stone px-4 py-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-mute">Lokasimu</p>
        {position ? (
          <>
            <p className="font-heading text-[19px] font-bold tabular-nums">
              {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
            </p>
            <p className="text-[11.5px] text-mute">
              Akurasi ±{Math.round(position.accuracy ?? 0)} m · pukul {timeOf(position.timestamp)}
              {position.altitude != null ? ` · ${Math.round(position.altitude)} mdpl` : ''}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => setCopied(await copyText(message))}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-paper py-2.5 text-[12.5px] font-semibold"
              >
                <Copy size={14} /> {copied ? 'Tersalin' : 'Salin pesan'}
              </button>
              {'share' in navigator && (
                <button type="button" onClick={share} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-paper py-2.5 text-[12.5px] font-semibold">
                  <Share2 size={14} /> Bagikan
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="mt-1">
            <p className="mb-2.5 text-[12.5px]">
              {live.status === 'waiting' ? 'Mencari posisimu…' : 'Lokasi belum aktif, koordinat belum bisa dikirim.'}
            </p>
            {live.status !== 'waiting' && live.status !== 'unavailable' && (
              <button type="button" onClick={onStartLive} className="rounded-full bg-pine px-4 py-2 text-[12.5px] font-semibold text-white">
                Aktifkan lokasi
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-mute">Nomor darurat resmi</p>
        {/* sengaja hanya peringatan, tanpa dialog konfirmasi: saat darurat sungguhan tiap ketukan berharga,
            dan HP sendiri masih meminta tombol panggil ditekan sebelum tersambung */}
        <p className="flex items-start gap-2 rounded-xl bg-warnbg px-3 py-2.5 text-[11.5px] leading-snug text-warn">
          <TriangleAlert size={14} className="mt-px shrink-0" />
          <span>
            Hanya untuk keadaan yang mengancam nyawa: cedera berat, tersesat, atau cuaca berbahaya. Panggilan yang tidak
            darurat menyita petugas yang sedang menolong orang lain. Bila masih aman, hubungi basecamp dulu.
          </span>
        </p>
        <CallRow href="tel:112" icon={Phone} tone="danger" title="Telepon 112" text="Darurat nasional (polisi, ambulans, damkar)" />
        <CallRow href="tel:115" icon={Phone} tone="danger" title="Basarnas 115" text="Badan SAR Nasional, pencarian dan pertolongan" />
        {(contact?.phone || position) && <p className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-mute">Basecamp dan kerabat</p>}
        {contact?.phone && <CallRow href={`tel:${contact.phone}`} icon={Phone} title={`Telepon ${contact.name ?? 'basecamp'}`} text={contact.phone} />}
        {position && (
          <CallRow
            href={`sms:${contact?.phone ?? ''}?&body=${encodeURIComponent(message)}`}
            icon={MessageSquare}
            title="Kirim lokasi lewat SMS"
            text="SMS sering tetap terkirim walau internet mati"
          />
        )}
        {wa && position && (
          <CallRow
            href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`}
            icon={MessageSquare}
            title={`WhatsApp ${contact.name ?? 'basecamp'}`}
            text="Butuh koneksi internet"
          />
        )}
      </div>
    </BottomSheet>
  )
}

// ---- Selesai: ringkasan dan simpan ke Logbook ----
export function FinishSheet({ summary, isLoggedIn, saving, onSaveLogbook, onClose }) {
  const duration = summary.finishedAt - summary.startedAt
  const draft = summary.draft

  let logbook
  if (!summary.summitAt) {
    logbook = (
      <p className="text-[12.5px] leading-snug text-mute">
        Puncak belum tercatat oleh GPS, jadi pendakian ini tidak masuk Logbook otomatis. Kamu tetap bisa
        menambahkannya lewat <b>Tambah Manual</b> di Logbook.
      </p>
    )
  } else if (!isLoggedIn) {
    logbook = (
      <p className="text-[12.5px] leading-snug text-mute">
        <Link to="/login" className="font-semibold text-leaf-deep">
          Masuk
        </Link>{' '}
        untuk menyimpan pendakian ke Logbook berikutnya.
      </p>
    )
  } else if (draft?.status === 'confirmed') {
    logbook = <p className="text-[12.5px] text-mute">Pendakian ini sudah tercatat di Logbook.</p>
  } else if (draft?.status === 'draft') {
    logbook = (
      <p className="text-[12.5px] leading-snug text-mute">
        Tersimpan sebagai draf. Simpan sekarang supaya masuk riwayat dengan lencana <b>Terverifikasi</b>.
      </p>
    )
  } else {
    logbook = (
      <p className="text-[12.5px] leading-snug text-mute">
        Draf belum terkirim karena tidak ada sinyal. Akan dikirim otomatis saat halaman peta dibuka lagi dalam keadaan online.
      </p>
    )
  }

  return (
    <BottomSheet
      open
      modal
      title="Pendakian selesai"
      onClose={onClose}
      footer={
        draft?.status === 'draft' && isLoggedIn ? (
          <div className="flex gap-2.5">
            <button type="button" onClick={onClose} className="flex-1 rounded-2xl bg-stone py-3.5 text-[13px] font-semibold">
              Nanti saja
            </button>
            <button type="button" onClick={onSaveLogbook} disabled={saving} className={`${primary} flex-[1.4]`}>
              {saving ? 'Menyimpan…' : 'Simpan ke Logbook'}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onClose} className={primary}>
            Tutup
          </button>
        )
      }
    >
      <p className="mb-3 text-[12.5px] text-mute">
        {summary.mountainName} via {summary.route}
      </p>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        {[
          ['Durasi', formatClock(duration)],
          ['Jejak', summary.walked ? formatDistance(summary.walked) : '—'],
          ['Puncak', summary.summitAt ? timeOf(summary.summitAt) : 'Belum'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-stone px-2 py-3">
            <div className="font-heading text-[17px] font-bold">{value}</div>
            <div className="text-[11px] text-mute">{label}</div>
          </div>
        ))}
      </div>
      <div className="pb-3">{logbook}</div>
    </BottomSheet>
  )
}

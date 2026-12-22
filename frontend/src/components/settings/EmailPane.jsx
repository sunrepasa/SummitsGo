import { useState } from 'react'
import { SettingRow, SettingsCard } from './SettingsParts'
import Toggle from '../ui/Toggle'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { setEmailReminders } from '../../api/user'

// Pengingat lewat email dikirim server sekali sehari (Vercel Cron), jadi tetap sampai walau
// SummitsGo tidak dibuka. Aktif secara bawaan; sesi lama tanpa field ini dianggap aktif.
export default function EmailPane() {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const enabled = user.emailReminders ?? true

  const change = async (next) => {
    if (saving) return
    setSaving(true)
    updateUser({ emailReminders: next })
    try {
      await setEmailReminders(next)
      toast.success(next ? 'Pengingat email diaktifkan' : 'Pengingat email dimatikan')
    } catch {
      updateUser({ emailReminders: !next })
      toast.error('Gagal mengubah pengaturan email. Coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsCard title="Notifikasi Email" desc={`Dikirim ke ${user.email}. Notifikasi di dalam aplikasi tetap muncul seperti biasa.`}>
      <SettingRow
        title="Pengingat lewat email"
        desc="Rencana pendakian 3 hari sebelum berangkat, dan masa Pro yang tinggal 3 hari"
      >
        <Toggle checked={enabled} disabled={saving} onChange={change} label="Pengingat lewat email" />
      </SettingRow>
      <p className="rounded-[10px] bg-stone px-3 py-2.5 text-[11.5px] leading-normal text-mute">
        Ingin alarm di HP? Buka checklist yang punya tanggal rencana, lalu tekan <b>Tambah ke Kalender</b>.
      </p>
    </SettingsCard>
  )
}

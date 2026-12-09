import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Cover } from './MountainBits'
import BusyLabel from '../../ui/BusyLabel'
import { Input } from '../../ui/FormControls'
import { useToast } from '../../../context/ToastContext'
import { uploadMountainCover } from '../../../api/admin'
import { errorText } from '../../../utils/errors'
import { previewableCover } from './mountainFormat'

const MAX_BYTES = 20 * 1024 * 1024 // sebelum dikompres; hasil kompres dikirim jauh di bawah 5 MB

// Foto sampul: unggah dari perangkat (disimpan di server) atau tempel tautan gambar langsung.
export default function CoverField({ value, onChange, inputProps }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const url = value.trim()

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // supaya berkas yang sama bisa dipilih lagi
    if (!file) return
    if (!file.type.startsWith('image/')) return toast.error('Pilih berkas gambar (JPG, PNG, atau WEBP).')
    if (file.size > MAX_BYTES) return toast.error('Ukuran foto maksimal 20 MB.')
    setUploading(true)
    try {
      const { url: uploaded } = await uploadMountainCover(file)
      onChange(uploaded)
      toast.success('Foto terunggah. Simpan gunung untuk memakainya.')
    } catch (err) {
      toast.error(errorText(err, 'Gagal mengunggah foto. Coba lagi.'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-2.5">
        <Cover url={previewableCover(url) ? url : null} className="size-[46px] shrink-0 rounded-[11px]" iconSize={18} />
        <Input inputMode="url" placeholder="https://... atau unggah foto" {...inputProps} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-paper px-3 py-2 text-[12px] font-semibold text-pine hover:bg-[#F3F6F1] disabled:opacity-60"
        >
          <ImagePlus size={15} />
          <BusyLabel busy={uploading} busyText="Mengunggah...">
            {url ? 'Ganti dengan foto dari perangkat' : 'Unggah foto dari perangkat'}
          </BusyLabel>
        </button>
        {url && !uploading && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-semibold text-warn hover:bg-warnbg"
          >
            <Trash2 size={14} />
            Hapus foto
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="hidden" onChange={pick} />
    </div>
  )
}

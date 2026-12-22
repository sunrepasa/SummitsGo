import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Input, PasswordInput } from '../ui/FormControls'
import { FormError, SubmitButton, SwitchPrompt } from './AuthParts'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { loginRequest } from '../../api/auth'
import { disabledMessage, requestErrorMessage } from '../../utils/accountReasons'

export default function LoginForm({ onSwitch }) {
  const { login, sessionNotice, clearSessionNotice } = useAuth()
  const toast = useToast()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [showReset, setShowReset] = useState(false)
  // pesan saat sesi berakhir sendiri (token kedaluwarsa / akun dinonaktifkan), sampai pengguna mencoba masuk lagi
  const notice =
    sessionNotice?.code === 'ACCOUNT_DISABLED'
      ? disabledMessage(sessionNotice)
      : sessionNotice?.code === 'SESSION_EXPIRED'
        ? 'Sesi kamu sudah berakhir. Silakan masuk lagi.'
        : ''

  const problems = {
    identifier: identifier.trim() ? '' : 'Isi username atau email',
    password: password ? '' : 'Isi kata sandi',
  }
  const errors = showErrors ? problems : {}

  const submit = async (e) => {
    e.preventDefault()
    setShowErrors(true)
    if (problems.identifier || problems.password) return

    setSaving(true)
    setSubmitError('')
    clearSessionNotice()
    try {
      const session = await loginRequest({ identifier, password })
      login(session)
      toast.success(`Selamat datang, ${session.user.name}`)
    } catch (err) {
      setSaving(false)
      setSubmitError(
        err.code === 'INVALID_CREDENTIALS'
          ? 'Username/email atau kata sandi salah'
          : err.code === 'ACCOUNT_DISABLED'
            ? disabledMessage(err)
            : requestErrorMessage(err, 'Gagal masuk. Coba lagi.'),
      )
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Username atau Email" htmlFor="login-identifier" error={errors.identifier}>
        <Input
          id="login-identifier"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="username atau nama@email.com"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(errors.identifier)}
        />
      </Field>

      <Field label="Kata Sandi" htmlFor="login-password" error={errors.password}>
        <PasswordInput
          id="login-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
        />
      </Field>

      {/* atur ulang lewat email belum tersedia (butuh layanan pengirim email); sementara diarahkan ke halaman Kontak */}
      <div className="-mt-1 mb-4 text-right md:mb-5">
        <button
          type="button"
          onClick={() => setShowReset((v) => !v)}
          aria-expanded={showReset}
          aria-controls="login-reset-help"
          className="text-[11px] font-semibold text-pine-deep md:text-[12.5px]"
        >
          Lupa kata sandi?
        </button>
        {showReset && (
          <p
            id="login-reset-help"
            role="status"
            className="mt-2 rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink"
          >
            Atur ulang kata sandi lewat email belum tersedia. Hubungi kami lewat{' '}
            <Link to="/contact" className="font-semibold text-pine-deep underline">
              halaman Kontak
            </Link>{' '}
            memakai email yang terdaftar di akunmu, lalu kami bantu atur ulang setelah memastikan akun itu milikmu.
          </p>
        )}
      </div>

      <FormError message={submitError || notice} />
      <SubmitButton busy={saving} busyLabel="Masuk...">
        Masuk
      </SubmitButton>
      <SwitchPrompt text="Belum punya akun?" action="Daftar di sini" onClick={onSwitch} />
    </form>
  )
}
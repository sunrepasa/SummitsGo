import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AUTH_STORAGE_KEY } from '../config'
import { SESSION_ENDED_EVENT } from '../api/client'
import { getMyPlan } from '../api/billing'

const AuthContext = createContext(null)

function readStored() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStored)
  // alasan sesi berakhir sendiri ({ code, reason, note }); ditampilkan sekali di halaman Masuk
  const [sessionNotice, setSessionNotice] = useState(null)
  const navigate = useNavigate()
  const location = useLocation()

  const login = useCallback((data) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data))
    setAuth(data)
    setSessionNotice(null)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    setAuth(null)
  }, [])

  const updateUser = useCallback((patch) => {
    const stored = readStored()
    if (!stored) return
    const next = { ...stored, user: { ...stored.user, ...patch } }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next))
    setAuth(next)
  }, [])

  const clearSessionNotice = useCallback(() => setSessionNotice(null), [])

  // token kedaluwarsa atau akun dinonaktifkan Admin: keluar otomatis (lihat interceptor di api/client.js)
  useEffect(() => {
    const onEnded = (e) => {
      if (!readStored()) return
      logout()
      setSessionNotice(e.detail)
      // kembali ke halaman ini setelah masuk lagi
      navigate('/login', { replace: true, state: { from: location.pathname + location.search } })
    }
    window.addEventListener(SESSION_ENDED_EVENT, onEnded)
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded)
  }, [logout, navigate, location])

  // Status Pro bisa berubah tanpa login ulang (bayar, diberi/dicabut Admin, masa habis), jadi dibaca ulang
  // setiap aplikasi dibuka. Sekaligus memeriksa token: token yang sudah tidak berlaku langsung keluar.
  const token = auth?.token
  // juga dipanggil halaman Paket Pro, misalnya setelah kembali dari halaman bayar Midtrans
  const refreshPlan = useCallback(
    () =>
      getMyPlan()
        .then((plan) => {
          updateUser({ isPro: plan.isPro, proUntil: plan.proUntil })
          return plan
        })
        .catch(() => null), // gagal jaringan: pakai status yang tersimpan; 401/403 sudah ditangani interceptor
    [updateUser],
  )
  useEffect(() => {
    if (token) refreshPlan()
  }, [token, refreshPlan])

  const value = useMemo(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      role: auth?.user?.role ?? null,
      isLoggedIn: Boolean(auth?.token),
      isPro: Boolean(auth?.user?.isPro),
      sessionNotice,
      clearSessionNotice,
      login,
      logout,
      updateUser,
      refreshPlan,
    }),
    [auth, sessionNotice, clearSessionNotice, login, logout, updateUser, refreshPlan],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook dan provider sengaja satu file
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}

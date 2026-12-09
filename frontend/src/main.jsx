import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import './index.css'
import App from './App.jsx'
import TransitionRouter from './components/TransitionRouter.jsx'
import TopProgress from './components/ui/TopProgress.jsx'
import { startReveal } from './utils/reveal.js'
import { startWheelScroll } from './utils/wheelScroll.js'
import { AuthProvider } from './context/AuthContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* reducedMotion "user": animasi Motion ikut mati bila perangkat memakai "kurangi gerakan" */}
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.8 }}>
      <TransitionRouter>
        <AuthProvider>
          <ToastProvider>
            <TopProgress />
            <App />
          </ToastProvider>
        </AuthProvider>
      </TransitionRouter>
    </MotionConfig>
  </StrictMode>,
)
startReveal()
startWheelScroll()

// Service Worker hanya di build produksi: di mode dev ia akan menyimpan modul lama dan membingungkan hot reload.
// Untuk mencobanya: npm run build lalu npm run preview.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // tanpa Service Worker aplikasi tetap jalan normal, hanya tidak bisa dibuka offline
    })
  })
}

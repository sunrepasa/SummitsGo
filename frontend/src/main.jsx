import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import TransitionRouter from './components/TransitionRouter.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TransitionRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </TransitionRouter>
  </StrictMode>,
)
// Service Worker hanya di build produksi: di mode dev ia akan menyimpan modul lama dan membingungkan hot reload.
// Untuk mencobanya: npm run build lalu npm run preview.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // tanpa Service Worker aplikasi tetap jalan normal, hanya tidak bisa dibuka offline
    })
  })
}

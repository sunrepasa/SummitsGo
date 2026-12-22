import { Routes, Route } from 'react-router-dom'
import UserLayout from './components/layout/UserLayout'
import AuthPage from './pages/auth/AuthPage'
import Home from './pages/user/Home'
import SearchPage from './pages/user/Search'
import Profile from './pages/user/Profile'
import Logbook from './pages/user/Logbook'
import Checklist from './pages/user/Checklist'
import MountainDetail from './pages/user/MountainDetail'
import ChecklistDetail from './pages/user/ChecklistDetail'
import LogbookDetail from './pages/user/LogbookDetail'
import Settings from './pages/user/Settings'
import PublicLogbookSettings from './pages/user/PublicLogbookSettings'
import PublicProfile from './pages/user/PublicProfile'
import PublicEntry from './pages/user/PublicEntry'
import MapPage from './pages/user/MapPage'
import SavedMaps from './pages/user/SavedMaps'
import Dashboard from './pages/user/Dashboard'
import JoinChecklist from './pages/user/JoinChecklist'
import Notifications from './pages/user/Notifications'
import PaymentPage from './pages/user/PaymentPage'
import UpgradePro from './pages/user/UpgradePro'
import Contact from './pages/user/Contact'
import Terms from './pages/user/Terms'
import RefundPolicy from './pages/user/RefundPolicy'
import AdminLayout from './components/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminAccount from './pages/admin/AdminAccount'
import AdminReviews from './pages/admin/AdminReviews'
import AdminUsers from './pages/admin/AdminUsers'
import AdminUserDetail from './pages/admin/AdminUserDetail'
import AdminPublic from './pages/admin/AdminPublic'
import AdminTemplates from './pages/admin/AdminTemplates'
import AdminAnnouncements from './pages/admin/AdminAnnouncements'
import AdminPromotions from './pages/admin/AdminPromotions'
import AdminMountains from './pages/admin/AdminMountains'
import AdminPayments from './pages/admin/AdminPayments'
import NotFound from './pages/user/NotFound'

export default function App() {
  return (
    <Routes>
      {/* satu rute induk: AuthPage tetap terpasang saat pindah Masuk ↔ Daftar, jadi formnya bisa beranimasi */}
      <Route element={<AuthPage />}>
        <Route path="/login" element={null} />
        <Route path="/register" element={null} />
      </Route>
      {/* peta layar penuh tanpa navigasi, dan terbuka untuk guest */}
      <Route path="/mountain/:id/map" element={<MapPage />} />

      <Route element={<UserLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/checklist" element={<Checklist />} />
        <Route path="/checklist/:id" element={<ChecklistDetail />} />
        <Route path="/join/:code" element={<JoinChecklist />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/mountain/:id" element={<MountainDetail />} />
        <Route path="/logbook" element={<Logbook />} />
        <Route path="/logbook/:id" element={<LogbookDetail />} />
        <Route path="/u/:username" element={<PublicProfile />} />
        <Route path="/e/:slug" element={<PublicEntry />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/pro" element={<UpgradePro />} />
        <Route path="/pay/:id" element={<PaymentPage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/public-logbook" element={<PublicLogbookSettings />} />
        <Route path="/settings/:section" element={<Settings />} />
        <Route path="/saved-maps" element={<SavedMaps />} />
        <Route path="/notifications" element={<Notifications />} />
        {/* informasi usaha untuk verifikasi payment gateway; terbuka untuk guest */}
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="account" element={<AdminAccount />} />
        <Route path="reviews" element={<AdminReviews key="pending" mode="pending" />} />
        <Route path="reviews/history" element={<AdminReviews key="history" mode="history" />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserDetail />} />
        <Route path="public/*" element={<AdminPublic />} />
        <Route path="templates/*" element={<AdminTemplates />} />
        <Route path="announcements/*" element={<AdminAnnouncements />} />
        <Route path="promotions/*" element={<AdminPromotions />} />
        <Route path="mountains/*" element={<AdminMountains />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="*" element={<NotFound home="/admin" homeLabel="Ke Dashboard Admin" />} />
      </Route>
    </Routes>
  )
}
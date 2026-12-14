import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './state/auth'
import { StoreProvider } from './state/store'
import { ToastProvider } from './state/toast'
import { isConfigured } from './lib/supabase'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import AuthPage from './pages/AuthPage'
import Home from './pages/Home'
import SessionPage from './pages/SessionPage'
import History from './pages/History'
import Friends from './pages/Friends'
import Challenges from './pages/Challenges'
import ChallengeDetail from './pages/ChallengeDetail'
import MapPage from './pages/MapPage'
import Profile from './pages/Profile'

function Setup() {
  return (
    <div className="mx-auto max-w-md p-8">
      <h1 className="font-display gold-text text-4xl font-bold">PROOF</h1>
      <p className="mt-4 text-[#b8b8c8]">Brakuje konfiguracji. Skopiuj <code>.env.example</code> do <code>.env</code> i wpisz <code>VITE_SUPABASE_URL</code> oraz <code>VITE_SUPABASE_ANON_KEY</code>. Szczegóły w README.</p>
    </div>
  )
}

function Gate() {
  const { auth, loading } = useAuth()
  if (loading) return <Spinner />
  if (!auth) return <AuthPage />
  return (
    <StoreProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="s/:id" element={<SessionPage />} />
          <Route path="history" element={<History />} />
          <Route path="friends" element={<Friends />} />
          <Route path="challenges" element={<Challenges />} />
          <Route path="challenges/:id" element={<ChallengeDetail />} />
          <Route path="map" element={<MapPage />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </StoreProvider>
  )
}

export default function App() {
  if (!isConfigured) return <Setup />
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ToastProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

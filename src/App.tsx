import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './state/auth'
import { StoreProvider, useStore } from './state/store'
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
import Games from './pages/Games'
import GamePlay from './pages/GamePlay'
import JoinParty from './pages/JoinParty'
import PartyList from './pages/Party'
import PartyDetail from './pages/PartyDetail'
import Profile from './pages/Profile'
import NewPassword from './pages/NewPassword'
import Legal from './pages/Legal'

function Setup() {
  return (
    <div className="mx-auto max-w-md p-8">
      <h1 className="font-display gold-text text-4xl font-bold">Heavly</h1>
      <p className="mt-4 text-[#b8b8c8]">Brakuje konfiguracji. Skopiuj <code>.env.example</code> do <code>.env</code> i wpisz <code>VITE_SUPABASE_URL</code> oraz <code>VITE_SUPABASE_ANON_KEY</code>. Szczegóły w README.</p>
    </div>
  )
}

function DbError() {
  const { error, reload } = useStore()
  if (!error) return null
  const missing = /relation|schema cache|does not exist|Could not find/i.test(error)
  return (
    <div className="mx-auto max-w-lg p-4">
      <div className="glass space-y-3 p-5" style={{ borderColor: 'rgba(255,92,108,.5)' }}>
        <div className="font-display text-lg font-semibold">Nie mogę połączyć się z bazą</div>
        <p className="text-sm text-[#b8b8c8]">{missing ? 'Wygląda na to, że tabel jeszcze nie ma. Wklej migracje 0001, 0002 i 0003 z folderu supabase/migrations w SQL Editor w Supabase.' : 'Sprawdź połączenie i klucze w ustawieniach.'}</p>
        <code className="block break-words rounded-lg bg-black/40 p-2 text-xs text-[#ff9aa5]">{error}</code>
        <button className="btn btn-sm" onClick={() => void reload()}>Spróbuj ponownie</button>
      </div>
    </div>
  )
}

function Routed() {
  const { error, loading } = useStore()
  if (loading) return <Spinner />
  if (error) return <DbError />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="s/:id" element={<SessionPage />} />
        <Route path="history" element={<History />} />
        <Route path="friends" element={<Friends />} />
        <Route path="challenges" element={<Challenges />} />
        <Route path="challenges/:id" element={<ChallengeDetail />} />
        <Route path="map" element={<MapPage />} />
        <Route path="games" element={<Games />} />
        <Route path="games/:id" element={<GamePlay />} />
        <Route path="party" element={<PartyList />} />
        <Route path="join/:code" element={<JoinParty />} />
        <Route path="party/:id" element={<PartyDetail />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function Gate() {
  const { auth, loading, recovery } = useAuth()
  if (loading) return <Spinner />
  if (!auth) return <AuthPage />
  if (recovery) return <NewPassword />
  return (
    <StoreProvider>
      <Routed />
    </StoreProvider>
  )
}

export default function App() {
  if (!isConfigured) return <Setup />
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Routes>
        <Route path="legal/:page" element={<Legal />} />
        <Route path="*" element={
          <ToastProvider>
            <AuthProvider>
              <Gate />
            </AuthProvider>
          </ToastProvider>
        } />
      </Routes>
    </BrowserRouter>
  )
}

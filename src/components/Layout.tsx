import { NavLink, Outlet, Link } from 'react-router-dom'
import { Flame, History, MapPin, Trophy, Users } from 'lucide-react'
import { Avatar } from './Avatar'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { useNotifications } from '../lib/useNotifications'

const TABS = [
  { to: '/', label: 'Start', icon: Flame, end: true },
  { to: '/history', label: 'Historia', icon: History },
  { to: '/challenges', label: 'Wyzwania', icon: Trophy },
  { to: '/map', label: 'Mapa', icon: MapPin },
  { to: '/friends', label: 'Ekipa', icon: Users },
]

export function Layout() {
  const { profile, auth } = useAuth()
  const notifs = useNotifications(auth?.user.id)
  const { pendingCount } = useStore()
  return (
    <div className="mx-auto min-h-full max-w-lg pb-28">
      <header className="flex items-center justify-between px-5 pb-2 pt-[max(1.2rem,env(safe-area-inset-top))]">
        <div className="font-display text-2xl font-bold tracking-tight"><span className="gold-text">Heavly</span></div>
        <Link to="/profile" aria-label="Profil" className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-3 pr-1 text-sm">
          {profile?.nickname}
          <Avatar nickname={profile?.nickname} color={profile?.color} url={profile?.avatar_url} size={28} />
        </Link>
      </header>
      {pendingCount > 0 && (
        <div role="status" className="mx-4 mb-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-[#ffcf99]">
          Brak połączenia: {pendingCount} {pendingCount === 1 ? 'drink czeka' : 'drinków czeka'} na wysłanie. Wyślą się same, gdy wróci sieć.
        </div>
      )}
      <main className="px-4"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg px-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <div className="glass flex justify-around p-1.5" style={{ background: 'rgba(13,13,20,.85)' }}>
          {TABS.map(({ to, label, icon: Icon, end }) => {
            const count = to === '/friends' ? notifs.friends : to === '/map' ? notifs.map : 0
            return (
            <NavLink key={to} to={to} end={end} aria-label={label}
              className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] transition ${isActive ? 'bg-gold-400/15 text-gold-300' : 'text-[#7d7d92]'}`}>
              <span className="relative">
                <Icon size={20} />
                {count > 0 && <span aria-label={`${count} nowych`} className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{count > 9 ? '9+' : count}</span>}
              </span>
              {label}
            </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

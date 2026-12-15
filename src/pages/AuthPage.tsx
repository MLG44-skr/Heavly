import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../state/toast'

export default function AuthPage() {
  const toast = useToast()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const [accepted, setAccepted] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + import.meta.env.BASE_URL })
        if (error) throw error
        toast('Jeśli to konto istnieje, wysłaliśmy link. Sprawdź też spam.')
        setMode('in')
      } else if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw error
      } else {
        if (nick.trim().length < 2) throw new Error('Nick min. 2 znaki')
        if (!accepted) throw new Error('Zaakceptuj regulamin i politykę prywatności')
        const { data, error } = await supabase.auth.signUp({ email, password: pass, options: { data: { nickname: nick.trim(), accepted_terms_at: new Date().toISOString() } } })
        if (error) throw error
        if (!data.session) toast('Sprawdź maila i potwierdź konto', 'ok')
      }
    } catch (err) {
      const m = (err as Error).message
      toast(m.includes('Invalid login') ? 'Zły mail lub hasło' : m, 'error')
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6 py-10">
      <div className="rise mb-8 text-center">
        <div className="font-display gold-text text-6xl font-bold tracking-tight">Heavly</div>
        <p className="mt-2 text-[#8d8da3]">Melanże z głową. Streak, ekipa, promile.</p>
      </div>
      <form onSubmit={submit} className="glass rise space-y-4 p-6">
        {mode === 'up' && <div><label className="label" htmlFor="an">Nick</label><input id="an" className="input" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} autoComplete="nickname" /></div>}
        <div><label className="label" htmlFor="ae">E-mail</label><input id="ae" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
        {mode !== 'reset' && <div><label className="label" htmlFor="ap">Hasło</label><input id="ap" type="password" required minLength={6} className="input" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>}
        {mode === 'up' && (
          <label className="flex items-start gap-2 text-xs text-[#b8b8c8]">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#f5b84b]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>Akceptuję <Link to="/legal/terms" className="text-gold-400 underline">regulamin</Link> i <Link to="/legal/privacy" className="text-gold-400 underline">politykę prywatności</Link> oraz zgadzam się na przetwarzanie danych o wadze, płci i spożyciu alkoholu, żeby aplikacja mogła liczyć promile i statystyki.</span>
          </label>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? '…' : mode === 'in' ? 'Zaloguj' : mode === 'up' ? 'Załóż konto' : 'Wyślij link do resetu'}</button>
        {mode === 'in' && <button type="button" className="w-full text-sm text-[#8d8da3]" onClick={() => setMode('reset')}>Zapomniałem hasła</button>}
        <button type="button" className="w-full text-sm text-[#8d8da3]" onClick={() => setMode(mode === 'up' || mode === 'reset' ? 'in' : 'up')}>
          {mode === 'in' ? 'Nie masz konta? Załóż' : 'Wróć do logowania'}
        </button>
      </form>
      <p className="mt-6 text-center text-xs text-[#6b6b80]">Aplikacja nie zachęca do picia. Pij odpowiedzialnie, tylko 18+.</p>
    </div>
  )
}

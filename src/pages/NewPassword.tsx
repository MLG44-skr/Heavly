import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'

/** Ekran po kliknięciu w link z maila „zapomniałem hasła”. */
export default function NewPassword() {
  const { endRecovery } = useAuth()
  const toast = useToast()
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6 py-10">
      <h1 className="font-display gold-text mb-6 text-center text-4xl font-bold">Nowe hasło</h1>
      <form className="glass space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true)
        const { error } = await supabase.auth.updateUser({ password: pass })
        setBusy(false)
        if (error) return toast(error.message, 'error')
        toast('Hasło zmienione'); endRecovery()
      }}>
        <div><label className="label" htmlFor="np">Nowe hasło (min. 6 znaków)</label><input id="np" type="password" minLength={6} required className="input" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" /></div>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? '…' : 'Ustaw hasło'}</button>
      </form>
    </div>
  )
}

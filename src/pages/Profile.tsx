import { useEffect, useState } from 'react'
import { ArrowLeft, Camera, LogOut, Trash2 } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { Badges } from '../components/Badges'
import { removeAvatar, uploadAvatar } from '../lib/avatar'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { parseNum } from '../components/ui'
import type { Sex } from '../lib/alcohol'

const COLORS = ['#f5b84b', '#ff7a59', '#ff5c8a', '#b574ff', '#5b8cff', '#3ddc97', '#4dd0e1', '#e0e0e8']

export default function Profile() {
  const { auth, profile, body, emergencyPhone, refreshProfile } = useAuth()
  const toast = useToast()
  const [nick, setNick] = useState('')
  const [color, setColor] = useState('#f5b84b')
  const [weight, setWeight] = useState('')
  const [sex, setSex] = useState<Sex | ''>('')
  const [upBusy, setUpBusy] = useState(false)
  const [share, setShare] = useState(true)
  const [phone, setPhone] = useState('')

  const onFile = async (f?: File) => {
    if (!f) return
    setUpBusy(true)
    try { await uploadAvatar(auth!.user.id, f); await refreshProfile(); toast('Awatar ustawiony') }
    catch (e) { toast((e as Error).message, 'error') } finally { setUpBusy(false) }
  }

  useEffect(() => {
    if (profile) { setNick(profile.nickname); setColor(profile.color); setShare(profile.share_stats ?? true) }
    setPhone(emergencyPhone ?? '')
    if (body) { setWeight(String(body.weightKg).replace('.', ',')); setSex(body.sex) }
  }, [profile, body, emergencyPhone])

  const save = async () => {
    const uid = auth!.user.id
    const w = parseNum(weight)
    if (nick.trim().length < 2) return toast('Nick min. 2 znaki', 'error')
    if (weight && !(w >= 30 && w <= 300)) return toast('Waga 30–300 kg', 'error')
    const a = await supabase.from('profiles').update({ nickname: nick.trim(), color, share_stats: share }).eq('id', uid)
    if (a.error) return toast(a.error.code === '23505' ? 'Ten nick jest zajęty' : a.error.message, 'error')
    const b = await supabase.from('body_stats').upsert({ user_id: uid, weight_kg: weight ? w : null, sex: sex || null, emergency_phone: phone.trim() || null, updated_at: new Date().toISOString() })
    if (b.error) return toast(b.error.message, 'error')
    await refreshProfile(); toast('Zapisano')
  }

  return (
    <div className="space-y-4">
      <Link to="/" className="btn btn-sm w-fit" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
      <Badges />
      <section className="glass space-y-4 p-5">
        <div className="flex items-center gap-4">
          <Avatar nickname={nick} color={color} url={profile?.avatar_url} size={80} />
          <div className="flex flex-col gap-2">
            <label className="btn btn-sm cursor-pointer">
              <Camera size={14} /> {upBusy ? 'Wgrywam…' : 'Zmień zdjęcie'}
              <input type="file" accept="image/*" className="sr-only" disabled={upBusy} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            {profile?.avatar_url && (
              <button className="btn btn-sm btn-danger" onClick={async () => { try { await removeAvatar(auth!.user.id); await refreshProfile(); toast('Awatar usunięty') } catch (e) { toast((e as Error).message, 'error') } }}><Trash2 size={14} /> Usuń</button>
            )}
          </div>
        </div>
        <div><label className="label" htmlFor="pn">Nick</label><input id="pn" className="input" value={nick} maxLength={24} onChange={(e) => setNick(e.target.value)} /></div>
        <div>
          <div className="label">Kolor (gdy brak zdjęcia)</div>
          <div className="flex gap-2">{COLORS.map((c) => <button key={c} aria-label={`Kolor ${c}`} onClick={() => setColor(c)} className="h-8 w-8 rounded-full" style={{ background: c, outline: color === c ? '2px solid #fff' : 'none', outlineOffset: 2 }} />)}</div>
        </div>
      </section>
      <section className="glass p-5">
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="font-display block text-lg font-semibold">Pokazuj moje statystyki ekipie</span>
            <span className="text-xs text-[#8d8da3]">Znajomi widzą tylko sumy jednostek, serię i liczbę melanży, nigdy pojedyncze drinki, wagę ani promile.</span>
          </span>
          <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#f5b84b]" checked={share} onChange={(e) => setShare(e.target.checked)} aria-label="Pokazuj moje statystyki ekipie" />
        </label>
      </section>
      <section className="glass space-y-4 p-5">
        <div>
          <div className="font-display text-lg font-semibold">Do liczenia promili</div>
          <p className="text-xs text-[#8d8da3]">Waga i płeć są widoczne tylko dla Ciebie (RLS w bazie), nikt z ekipy tego nie zobaczy.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="pw">Waga (kg)</label><input id="pw" className="input" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
          <div><div className="label">Płeć</div>
            <div className="flex gap-2"><button className="chip flex-1" data-on={sex === 'male'} onClick={() => setSex('male')}>Facet</button><button className="chip flex-1" data-on={sex === 'female'} onClick={() => setSex('female')}>Kobieta</button></div></div>
        </div>
        <div><label className="label" htmlFor="pph">Numer awaryjny (kogoś zaufanego)</label><input id="pph" className="input" inputMode="tel" placeholder="+48…" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /><p className="mt-1 text-xs text-[#8d8da3]">Przy wysokich promilach pojawi się przycisk „Zadzwoń po pomoc”. Numer widzisz tylko Ty.</p></div>
        <p className="rounded-xl bg-white/5 p-3 text-xs text-[#b8b8c8]">Promile to szacunek (wzór Widmarka, eliminacja 0,15‰/h) z błędem ±25%. Zależą od jedzenia, tempa, zdrowia, leków. <b>Nigdy nie służą do decyzji, czy możesz prowadzić.</b></p>
      </section>
      <button className="btn btn-primary w-full" onClick={save}>Zapisz</button>
      <button className="btn w-full" onClick={async () => {
        const p = prompt('Nowe hasło (min. 6 znaków):')
        if (!p) return
        const { error } = await supabase.auth.updateUser({ password: p })
        toast(error ? error.message : 'Hasło zmienione', error ? 'error' : 'ok')
      }}>Zmień hasło</button>
      <button className="btn w-full" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Wyloguj</button>
      <p className="text-center text-xs text-[#6b6b80]">{auth?.user.email}</p>
    </div>
  )
}

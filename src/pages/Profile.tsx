import { useEffect, useState } from 'react'
import { ArrowLeft, Camera, LogOut, Trash2 } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { Badges } from '../components/Badges'
import { removeAvatar, uploadAvatar } from '../lib/avatar'
import { useStore } from '../state/store'
import { makeBackup, newSessionsOnly, parseBackup } from '../lib/backup'
import { localDateStr } from '../lib/dates'
import { disableNotify, enableNotify, notifyEnabled, notifySupported } from '../lib/notify'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { parseNum } from '../components/ui'
import { THEMES, getTheme, setTheme } from '../lib/theme'
import { deleteMyAccount } from '../lib/account'
import type { Sex } from '../lib/alcohol'

const COLORS = ['#f5b84b', '#ff7a59', '#ff5c8a', '#b574ff', '#5b8cff', '#3ddc97', '#4dd0e1', '#e0e0e8']

export default function Profile() {
  const { auth, profile, body, emergencyPhone, refreshProfile } = useAuth()
  const toast = useToast()
  const { sessions, reload } = useStore()
  const [restoring, setRestoring] = useState(false)
  const [theme, setThemeState] = useState(getTheme())
  const [notif, setNotif] = useState(notifyEnabled())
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

    // Każdy zapis osobno: brak jednej kolumny w bazie nie może blokować reszty (zwłaszcza wagi).
    const problems: string[] = []

    // 1) waga i płeć (najważniejsze, bez numeru telefonu)
    const body = await supabase.from('body_stats').upsert({ user_id: uid, weight_kg: weight ? w : null, sex: sex || null, updated_at: new Date().toISOString() })
    if (body.error) return toast(`Nie zapisano wagi: ${body.error.message}`, 'error')

    // 2) numer awaryjny: tylko gdy się zmienił
    if (phone.trim() !== (emergencyPhone ?? '')) {
      const ph = await supabase.from('body_stats').update({ emergency_phone: phone.trim() || null }).eq('user_id', uid)
      if (ph.error) problems.push(/emergency_phone|schema cache/i.test(ph.error.message) ? 'numer awaryjny (uruchom migrację 0005)' : `numer awaryjny: ${ph.error.message}`)
    }

    // 3) nick i kolor
    const prof = await supabase.from('profiles').update({ nickname: nick.trim(), color }).eq('id', uid)
    if (prof.error) problems.push(prof.error.code === '23505' ? 'nick jest zajęty' : `nick/kolor: ${prof.error.message}`)

    // 4) przełącznik statystyk ekipy: tylko gdy się zmienił
    if (share !== (profile?.share_stats ?? true)) {
      const sh = await supabase.from('profiles').update({ share_stats: share }).eq('id', uid)
      if (sh.error) problems.push(/share_stats|schema cache/i.test(sh.error.message) ? 'przełącznik statystyk (uruchom migrację 0004)' : `statystyki: ${sh.error.message}`)
    }

    await refreshProfile()
    if (problems.length) toast(`Waga zapisana. Nie udało się: ${problems.join('; ')}`, 'error')
    else toast('Zapisano')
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
            <span className="text-xs text-[#8d8da3]">Znajomi widzą tylko sumy wypitego czystego alkoholu, serię i liczbę melanży, nigdy pojedyncze drinki, wagę ani promile.</span>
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
      <section className="glass space-y-3 p-5">
        <div className="font-display text-lg font-semibold">Motyw</div>
        <div className="flex flex-wrap gap-2">
          {THEMES.map((t) => (
            <button key={t.id} className="chip flex items-center gap-2" data-on={theme === t.id} onClick={() => { setTheme(t.id); setThemeState(t.id) }}>
              <i className="inline-block h-3 w-3 rounded-full" style={{ background: `linear-gradient(135deg,${t.c300},${t.c500})` }} />{t.name}
            </button>
          ))}
        </div>
      </section>
      <section className="glass space-y-3 p-5">
        <div className="font-display text-lg font-semibold">Powiadomienia</div>
        {notifySupported() ? (
          <>
            <p className="text-xs text-[#8d8da3]">Zaproszenia do ekipy i lokalizacje znajomych. Działają, gdy apka jest otwarta albo działa w tle. Zamknięta na amen może nie dostać nic (to ograniczenie wersji bez serwera push). Na iPhonie najpierw dodaj apkę do ekranu głównego.</p>
            <button className={notif ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-primary'} onClick={async () => {
              if (notif) { disableNotify(); setNotif(false); toast('Powiadomienia wyłączone'); return }
              const ok = await enableNotify(); setNotif(ok)
              toast(ok ? 'Powiadomienia włączone' : 'Brak zgody. Zezwól w ustawieniach przeglądarki', ok ? 'ok' : 'error')
            }}>{notif ? 'Wyłącz powiadomienia' : 'Włącz powiadomienia'}</button>
          </>
        ) : <p className="text-xs text-[#8d8da3]">Ta przeglądarka nie obsługuje powiadomień. Na iPhonie dodaj apkę do ekranu głównego i otwórz ją stamtąd.</p>}
      </section>
      <section className="glass space-y-3 p-5">
        <div className="font-display text-lg font-semibold">Kopia zapasowa</div>
        <p className="text-xs text-[#8d8da3]">Pobierz wszystkie swoje melanże do pliku i trzymaj go u siebie. Gdy coś się stanie z bazą, wczytasz je z powrotem.</p>
        <div className="flex gap-2">
          <button className="btn btn-sm flex-1" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup(sessions), null, 2)], { type: 'application/json' }))
            Object.assign(document.createElement('a'), { href: url, download: `heavly-kopia-${localDateStr(new Date())}.json` }).click()
            URL.revokeObjectURL(url)
          }}>Pobierz kopię</button>
          <label className="btn btn-sm flex-1 cursor-pointer">{restoring ? 'Wczytuję…' : 'Wczytaj kopię'}
            <input type="file" accept="application/json,.json" className="sr-only" disabled={restoring} onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = ''
              if (!f) return
              setRestoring(true)
              try {
                const { sessions: inc, skipped } = parseBackup(await f.text())
                const fresh = newSessionsOnly(inc, sessions)
                for (const s of fresh) {
                  const ins = await supabase.from('sessions').insert({ user_id: auth!.user.id, title: s.title, started_at: s.started_at, ended_at: s.ended_at }).select('id').single()
                  if (ins.error) throw ins.error
                  if (s.drinks.length) {
                    const d = await supabase.from('drinks').insert(s.drinks.map((x) => ({ ...x, session_id: ins.data.id, user_id: auth!.user.id })))
                    if (d.error) throw d.error
                  }
                }
                await reload()
                toast(`Wczytano ${fresh.length} melanży${inc.length - fresh.length ? `, ${inc.length - fresh.length} już było` : ''}${skipped ? `, pominięto ${skipped} błędnych wpisów` : ''}`)
              } catch (err) { toast((err as Error).message, 'error') } finally { setRestoring(false) }
            }} />
          </label>
        </div>
      </section>
      <button className="btn w-full" onClick={async () => {
        const p = prompt('Nowe hasło (min. 6 znaków):')
        if (!p) return
        const { error } = await supabase.auth.updateUser({ password: p })
        toast(error ? error.message : 'Hasło zmienione', error ? 'error' : 'ok')
      }}>Zmień hasło</button>
      <button className="btn w-full" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Wyloguj</button>
      <section className="glass space-y-3 border-danger/30 p-5">
        <div className="font-display text-lg font-semibold text-[#ff9aa5]">Usuń konto</div>
        <p className="text-xs text-[#b8b8c8]">Kasuje konto i wszystkie dane: drinki, sesje, zdjęcia, lokalizacje i znajomości. Tego nie cofniesz. Najpierw pobierz kopię zapasową, jeśli chcesz coś zachować.</p>
        <button className="btn btn-danger w-full" onClick={async () => {
          if (prompt('Wpisz USUŃ, żeby na pewno skasować konto i wszystkie dane:')?.trim().toUpperCase() !== 'USUŃ') return
          try { await deleteMyAccount(auth!.user.id); toast('Konto usunięte') } catch (e) { toast((e as Error).message, 'error') }
        }}><Trash2 size={16} /> Usuń moje konto</button>
      </section>
      <p className="text-center text-xs text-[#6b6b80]"><Link to="/legal/privacy" className="underline">Prywatność</Link> · <Link to="/legal/terms" className="underline">Regulamin</Link> · <Link to="/legal/delete-account" className="underline">Usuwanie konta</Link></p>
      <p className="text-center text-xs text-[#6b6b80]">{auth?.user.email}</p>
    </div>
  )
}

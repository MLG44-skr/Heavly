import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../state/auth'
import { useGameSettings } from '../lib/usePlayers'
import { makeDeck, pickPlayer, sipsLabel, spinWheel } from '../lib/games'
import { DARE, NEVER, TRUTH, WHO, type WheelEvent } from '../games/data'
import { SafetyCard } from '../components/SafetyCard'
import { GAMES, useForcedSoft } from './Games'

const Card = ({ children, tone = 'gold' }: { children: React.ReactNode; tone?: 'gold' | 'red' }) => (
  <div className="glass rise flex min-h-[240px] flex-col items-center justify-center gap-3 p-6 text-center"
    style={{ borderColor: tone === 'red' ? 'rgba(255,92,108,.4)' : 'rgba(245,184,75,.35)', boxShadow: `0 0 60px -20px ${tone === 'red' ? 'rgba(255,92,108,.5)' : 'rgba(245,184,75,.45)'}` }}>
    {children}
  </div>
)

export default function GamePlay() {
  const { id } = useParams()
  const game = GAMES.find((g) => g.id === id)
  const { profile } = useAuth()
  const { players, soft } = useGameSettings(profile?.nickname)
  const { forced, bac, active, now } = useForcedSoft()
  const isSoft = soft || forced
  const sips = (n: number) => sipsLabel(n, isSoft)

  const decks = useRef({ never: makeDeck(NEVER), who: makeDeck(WHO), truth: makeDeck(TRUTH), dare: makeDeck(DARE) })

  const [card, setCard] = useState<string>('')
  const [count, setCount] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [current, setCurrent] = useState<string | null>(null)
  const [kind, setKind] = useState<'truth' | 'dare' | null>(null)
  const [spin, setSpin] = useState<{ shown: string; result?: { event: WheelEvent; player?: string } } | null>(null)
  const prevPlayer = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)

  useEffect(() => () => clearInterval(timer.current), [])

  const nextNever = () => setCard(decks.current.never.next())
  const nextWho = () => { setCard(decks.current.who.next()); setCount(null); setRevealed(false) }
  const nextTurn = () => { const p = pickPlayer(players, prevPlayer.current); prevPlayer.current = p; setCurrent(p); setKind(null); setCard('') }

  useEffect(() => {
    if (id === 'never') nextNever()
    if (id === 'who') nextWho()
    if (id === 'truth' && players.length) nextTurn()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const countdown = () => {
    let n = 3
    setCount(n); setRevealed(false)
    clearInterval(timer.current)
    timer.current = setInterval(() => {
      n--
      if (n > 0) setCount(n)
      else { clearInterval(timer.current); setCount(null); setRevealed(true); navigator.vibrate?.(80) }
    }, 900)
  }

  const runWheel = () => {
    if (spin && !spin.result) return
    let i = 0
    setSpin({ shown: players[0] })
    clearInterval(timer.current)
    const result = spinWheel(players, prevPlayer.current)
    timer.current = setInterval(() => {
      i++
      if (i < 14) setSpin({ shown: players[i % players.length] })
      else { clearInterval(timer.current); if (result.player) prevPlayer.current = result.player; setSpin({ shown: result.player ?? '', result }); navigator.vibrate?.(80) }
    }, 90 + i * 12)
  }

  const playersOk = useMemo(() => !game || players.length >= game.min, [game, players.length])
  if (!game) return <div className="glass p-6 text-center">Nie ma takiej gry. <Link to="/games" className="text-gold-400 underline">Wróć</Link></div>
  if (!playersOk) return <div className="glass p-6 text-center">Ta gra potrzebuje min. {game.min} graczy. <Link to="/games" className="text-gold-400 underline">Dodaj graczy</Link></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link to="/games" className="btn btn-sm" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
        <div className="font-display text-lg font-semibold">{game.emoji} {game.title}</div>
        <span className="w-9" />
      </div>
      {active && <SafetyCard bac={bac} drinks={active.drinks} now={now} />}
      {isSoft && <div className="text-center text-xs text-[#8d8da3]">Tryb wody: kary to łyki wody lub soku 💧</div>}

      {id === 'never' && (
        <>
          <Card><div className="text-sm uppercase tracking-widest text-[#8d8da3]">Nigdy przenigdy nie…</div><div className="font-display text-2xl font-semibold leading-snug">{card}</div>
            <div className="text-sm text-gold-300">Kto to robił: {sips(1)}</div></Card>
          <button className="btn btn-primary w-full !py-4" onClick={nextNever}>Następna</button>
        </>
      )}

      {id === 'who' && (
        <>
          <Card>
            <div className="text-sm uppercase tracking-widest text-[#8d8da3]">Kto z nas…</div>
            <div className="font-display text-2xl font-semibold leading-snug">{card}?</div>
            {count !== null && <div className="font-display gold-text text-8xl font-bold">{count}</div>}
            {revealed && <div className="font-display text-3xl font-bold text-gold-300">WSKAŻCIE! 👆<div className="mt-2 text-sm font-normal text-[#b8b8c8]">Najwięcej wskazań: {sips(2)}</div></div>}
          </Card>
          <div className="flex gap-2">
            <button className="btn btn-primary flex-1 !py-4" onClick={countdown} disabled={count !== null}>Odliczanie 3-2-1</button>
            <button className="btn !py-4" onClick={nextWho}>Następna</button>
          </div>
        </>
      )}

      {id === 'truth' && current && (
        <>
          <Card>
            <div className="text-sm uppercase tracking-widest text-[#8d8da3]">Kolej na</div>
            <div className="font-display gold-text text-4xl font-bold">{current}</div>
            {kind && <><div className="mt-2 text-sm uppercase tracking-widest text-gold-300">{kind === 'truth' ? 'Prawda' : 'Wyzwanie'}</div><div className="font-display text-xl font-semibold leading-snug">{card}</div></>}
          </Card>
          {!kind ? (
            <div className="flex gap-2">
              <button className="btn btn-primary flex-1 !py-4" onClick={() => { setKind('truth'); setCard(decks.current.truth.next()) }}>Prawda</button>
              <button className="btn flex-1 !py-4" onClick={() => { setKind('dare'); setCard(decks.current.dare.next()) }}>Wyzwanie</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button className="btn btn-primary flex-1 !py-4" onClick={nextTurn}>Zrobione</button>
              <button className="btn btn-danger flex-1 !py-4" onClick={nextTurn}>Pasuję: {sips(2)}</button>
            </div>
          )}
        </>
      )}

      {id === 'wheel' && (
        <>
          <Card tone={spin?.result ? 'red' : 'gold'}>
            {!spin && <div className="font-display text-xl">Kręć, a ruletka wybierze.</div>}
            {spin && !spin.result && <div className="font-display gold-text text-5xl font-bold">{spin.shown}</div>}
            {spin?.result && (spin.result.event.kind === 'player'
              ? <><div className="font-display gold-text text-5xl font-bold">{spin.result.player}</div><div className="text-xl">pije {sips(spin.result.event.sips)}</div></>
              : <div className="font-display text-2xl font-semibold leading-snug">{spin.result.event.kind === 'all' || spin.result.event.kind === 'choose' || spin.result.event.kind === 'safe' ? (isSoft ? spin.result.event.text.replace(/łyk(i|ów)?/g, 'łyk$1 wody lub soku') : spin.result.event.text) : ''}</div>)}
          </Card>
          <button className="btn btn-primary w-full !py-4" onClick={runWheel} disabled={!!spin && !spin.result}>{spin ? 'Kręć jeszcze raz' : 'Kręć!'}</button>
        </>
      )}
    </div>
  )
}

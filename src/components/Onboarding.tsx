import { useState } from 'react'
import { Sheet } from './ui'

const KEY = 'heavly:onboarded'
const STEPS = [
  { e: '🍻', t: 'Zacznij melanż', d: 'Dodawaj drinki z presetów albo zeskanuj kod kreskowy piwa. Heavly liczy promile na żywo.' },
  { e: '🔥', t: 'Streak i odznaki', d: 'Streak alkoholowy na starcie, 12 odznak i rekordy do bicia.' },
  { e: '👯', t: 'Ekipa i imprezy', d: 'Dodaj znajomych, załóż imprezę, rzuć kod albo QR i patrzcie na ranking na żywo. Do tego zdjęcia, mapa i gry.' },
  { e: '💧', t: 'Pij z głową', d: 'Promile to szacunek, nie wyrocznia. Rano oceń kaca, a Heavly nauczy się Twojego limitu.' },
]

/** Krótkie powitanie przy pierwszym uruchomieniu. */
export function Onboarding() {
  const [open, setOpen] = useState(() => !localStorage.getItem(KEY))
  const [i, setI] = useState(0)
  const done = () => { localStorage.setItem(KEY, '1'); setOpen(false) }
  const s = STEPS[i]
  return (
    <Sheet open={open} onClose={done} title="Witaj w Heavly">
      <div className="space-y-5 text-center">
        <div className="text-6xl">{s.e}</div>
        <div className="font-display text-2xl font-semibold">{s.t}</div>
        <p className="text-sm text-[#b8b8c8]">{s.d}</p>
        <div className="flex justify-center gap-1.5">{STEPS.map((_, k) => <i key={k} className="h-1.5 w-6 rounded-full" style={{ background: k === i ? 'var(--color-gold-400)' : 'rgba(255,255,255,.15)' }} />)}</div>
        <button className="btn btn-primary w-full" onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : done())}>{i < STEPS.length - 1 ? 'Dalej' : 'Jedziemy'}</button>
      </div>
    </Sheet>
  )
}

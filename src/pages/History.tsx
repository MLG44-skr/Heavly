import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, Plus, Sparkles } from 'lucide-react'
import { WrappedSheet } from '../components/WrappedSheet'
import { yearWrapped, type Wrapped } from '../lib/wrapped'
import { hangoverInsight, HANGOVER_EMOJI } from '../lib/hangover'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { addDays, formatDuration, localDateStr, toLocalInput } from '../lib/dates'
import { fmt, lastNDays, money, sessionEnd, sessionTotals, sessionsToCsv, typeRanking, unitsByDay } from '../lib/stats'
import { TYPE_META } from '../components/presets'
import { Empty, Sheet, Spinner, Stat } from '../components/ui'

function Heatmap({ byDay }: { byDay: Map<string, number> }) {
  const today = localDateStr(new Date())
  const dow = (new Date().getDay() + 6) % 7 // pon=0
  const start = addDays(today, -dow - 11 * 7) // poniedziałek sprzed 11 tygodni
  const cells = Array.from({ length: 84 }, (_, i) => addDays(start, i))
  const shade = (u: number | undefined, future: boolean) => {
    if (future) return 'transparent'
    if (!u) return 'rgba(61,220,151,.28)' // trzeźwy dzień = zielony (to jest sukces)
    return u < 5 ? 'rgba(245,184,75,.5)' : u < 12 ? 'rgba(255,169,77,.8)' : 'rgba(255,92,108,.9)'
  }
  return (
    <div>
      <div className="grid grid-flow-col gap-1" style={{ gridTemplateRows: 'repeat(7, 15px)', gridAutoColumns: '1fr' }}>
        {cells.map((d) => (
          <div key={d} title={`${d}: ${fmt(byDay.get(d) ?? 0)} j.`} className="rounded-[4px]" style={{ background: shade(byDay.get(d), d > today) }} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-[#8d8da3]">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: 'rgba(61,220,151,.5)' }} />trzeźwo</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: 'rgba(245,184,75,.7)' }} />lekko</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: 'rgba(255,92,108,.9)' }} />mocno</span>
      </div>
    </div>
  )
}

function Bars({ byDay }: { byDay: Map<string, number> }) {
  const days = lastNDays(14)
  const max = Math.max(5, ...days.map((d) => byDay.get(d) ?? 0))
  return (
    <div className="flex h-24 items-end gap-1" role="img" aria-label="Jednostki z ostatnich 14 dni">
      {days.map((d) => {
        const u = byDay.get(d) ?? 0
        return <div key={d} title={`${d}: ${fmt(u)} j.`} className="flex-1 rounded-t-md" style={{ height: `${Math.max(4, (u / max) * 100)}%`, background: u ? 'linear-gradient(#f5b84b,#e8962a)' : 'rgba(61,220,151,.3)' }} />
      })}
    </div>
  )
}

export default function History() {
  const { sessions, loading, startSession } = useStore()
  const toast = useToast()
  const [wrapped, setWrapped] = useState<Wrapped | null>(null)
  const nav = useNavigate()
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('Melanż')
  const [start, setStart] = useState(toLocalInput(Date.now() - 86_400_000))
  const [end, setEnd] = useState(toLocalInput(Date.now() - 86_400_000 + 4 * 3_600_000))

  if (loading) return <Spinner />

  const done = sessions.filter((s) => s.ended_at)
  const byDay = unitsByDay(sessions)
  const all = sessions.map((s) => ({ s, t: sessionTotals(s) }))
  const sum = all.reduce((a, x) => ({ u: a.u + x.t.units, k: a.k + x.t.kcal, m: a.m + x.t.spent }), { u: 0, k: 0, m: 0 })
  const longest = done.reduce<(typeof done)[number] | null>((b, s) => (!b || sessionEnd(s) - +new Date(s.started_at) > sessionEnd(b) - +new Date(b.started_at) ? s : b), null)
  const strongest = all.reduce<(typeof all)[number] | null>((b, x) => (!b || x.t.units > b.t.units ? x : b), null)
  const avgMs = done.length ? done.reduce((a, s) => a + sessionEnd(s) - +new Date(s.started_at), 0) / done.length : 0
  const ranking = typeRanking(sessions)

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([sessionsToCsv(sessions)], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `heavly-${localDateStr(new Date())}.csv` })
    a.click(); URL.revokeObjectURL(url)
  }

  const addPast = async () => {
    const st = new Date(start), en = new Date(end)
    if (!(en > st)) { toast('Koniec musi być po starcie', 'error'); return }
    try { const id = await startSession(title.trim() || 'Melanż', st, en); setAdding(false); toast('Dodano – wpisz teraz drinki'); nav(`/s/${id}`) }
    catch (e) { toast((e as Error).message, 'error') }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" onClick={() => setAdding(true)}><Plus size={18} /> Zaległy melanż</button>
        <button className="btn" aria-label="Twój rok" disabled={!sessions.length} onClick={() => {
          const y = new Date().getFullYear()
          const w = yearWrapped(sessions, y)
          if (!w) return toast('W tym roku jeszcze nic nie ma', 'error')
          setWrapped(w)
        }}><Sparkles size={18} /></button>
        <button className="btn" aria-label="Eksport CSV" onClick={exportCsv} disabled={!sessions.length}><Download size={18} /></button>
      </div>
      <WrappedSheet open={!!wrapped} onClose={() => setWrapped(null)} data={wrapped} />
      {(() => {
        const h = hangoverInsight(sessions)
        if (!h) return null
        return (
          <section className="glass space-y-1 p-4">
            <div className="label !mb-1">Dzień po · {h.rated} ocen</div>
            <div className="text-sm text-[#cfcfdc]">
              {h.okUnits != null && <>Bez kaca kończyło się do ok. <b className="text-white">{fmt(h.okUnits)} j.</b> {HANGOVER_EMOJI[1]}. </>}
              {h.badUnits != null && <>Przy ok. <b className="text-white">{fmt(h.badUnits)} j.</b> robi się źle {HANGOVER_EMOJI[4]}.</>}
              {h.okUnits == null && h.badUnits == null && <>Średnia ocena: <b className="text-white">{h.avg.toFixed(1).replace('.', ',')}</b> / 5.</>}
            </div>
          </section>
        )
      })()}

      {sessions.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Razem" value={fmt(sum.u, 0)} sub="jednostek" />
            <Stat label="Razem" value={Math.round(sum.k)} sub="kcal" />
            <Stat label="Razem" value={money(sum.m)} sub="wydane" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Średni melanż" value={formatDuration(avgMs)} />
            <Stat label="Najmocniejszy" value={strongest ? `${fmt(strongest.t.units)} j.` : '–'} sub={strongest?.s.title} />
          </div>
          {longest && <Stat label="Najdłuższy" value={formatDuration(sessionEnd(longest) - +new Date(longest.started_at))} sub={longest.title} />}
          <section className="glass p-4"><div className="label">12 tygodni</div><Heatmap byDay={byDay} /></section>
          <section className="glass p-4"><div className="label">Ostatnie 14 dni</div><Bars byDay={byDay} /></section>
          {ranking.length > 0 && (
            <section className="glass p-4">
              <div className="label">Co pijesz najczęściej</div>
              {ranking.map(([type, n]) => (
                <div key={type} className="flex items-center justify-between py-1.5">
                  <span>{TYPE_META[type as keyof typeof TYPE_META]?.emoji} {TYPE_META[type as keyof typeof TYPE_META]?.label}</span>
                  <b>{n}×</b>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <section className="space-y-2">
        <div className="label px-1">Sesje</div>
        {sessions.length === 0 && <Empty>Jeszcze żadnego melanżu. Czysta karta 💪</Empty>}
        {all.map(({ s, t }) => (
          <Link key={s.id} to={`/s/${s.id}`} className="glass flex items-center justify-between p-4">
            <div>
              <div className="flex items-center gap-2 font-medium">{!s.ended_at && <span className="live-dot" />}{s.title}</div>
              <div className="text-xs text-[#8d8da3]">{new Date(s.started_at).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' })} · {formatDuration(sessionEnd(s) - +new Date(s.started_at))}</div>
            </div>
            <div className="text-right"><div className="font-display text-lg font-semibold">{fmt(t.units)} j.</div><div className="text-xs text-[#8d8da3]">{t.count} drinków</div></div>
          </Link>
        ))}
      </section>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Zaległy melanż">
        <div className="space-y-4">
          <div><label className="label" htmlFor="pt">Nazwa</label><input id="pt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label className="label" htmlFor="ps">Start</label><input id="ps" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div><label className="label" htmlFor="pe">Koniec</label><input id="pe" type="datetime-local" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          <button className="btn btn-primary w-full" onClick={addPast}>Dodaj i wpisz drinki</button>
        </div>
      </Sheet>
    </div>
  )
}

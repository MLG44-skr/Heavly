import { useCallback, useEffect, useState } from 'react'
import { Minus, Plus, ScanBarcode } from 'lucide-react'
import { Sheet, parseNum } from './ui'
import { Scanner } from './Scanner'
import { PRESETS } from './presets'
import { lookupBarcode } from '../lib/openfoodfacts'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { toLocalInput } from '../lib/dates'
import { alcoholUnits } from '../lib/alcohol'
import type { Drink, DrinkType } from '../lib/types'
import type { DrinkInput } from '../state/store'

import { buzz } from '../lib/haptics'

export function DrinkSheet({ open, onClose, initial, onSave, minTime }: {
  open: boolean
  onClose: () => void
  initial?: Drink | null
  onSave: (d: DrinkInput) => Promise<void>
  /** domyślny czas dla nowego drinka (np. w zakończonej sesji) */
  minTime?: Date
}) {
  const toast = useToast()
  const { auth } = useAuth()
  const [type, setType] = useState<DrinkType>('beer')
  const [name, setName] = useState('')
  const [vol, setVol] = useState('500')
  const [abv, setAbv] = useState('5')
  const [qty, setQty] = useState(1)
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [time, setTime] = useState(toLocalInput(new Date()))
  const [barcode, setBarcode] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [needsSaveProduct, setNeedsSaveProduct] = useState(false)

  useEffect(() => {
    if (!open) return
    setScanning(false); setNeedsSaveProduct(false)
    if (initial) {
      setType(initial.type); setName(initial.name ?? ''); setVol(String(initial.volume_ml).replace('.', ','))
      setAbv(String(initial.abv).replace('.', ',')); setQty(initial.qty); setPrice(initial.price != null ? String(initial.price).replace('.', ',') : '')
      setNote(initial.note ?? ''); setTime(toLocalInput(initial.consumed_at)); setBarcode(initial.barcode)
    } else {
      setType('beer'); setName(''); setVol('500'); setAbv('5'); setQty(1); setPrice(''); setNote('')
      setTime(toLocalInput(minTime ?? new Date())); setBarcode(null)
    }
  }, [open, initial, minTime])

  const pick = (p: (typeof PRESETS)[number]) => {
    setType(p.type); setVol(String(p.volume)); setAbv(String(p.abv).replace('.', ','))
    if (!name) setName('')
  }

  const onCode = useCallback(async (code: string) => {
    setScanning(false)
    toast('Szukam produktu…')
    const p = await lookupBarcode(code)
    setBarcode(code)
    if (!p) { toast('Nie znam tego kodu – uzupełnij ręcznie, zapamiętam go dla wszystkich', 'error'); setNeedsSaveProduct(true); return }
    setName(p.name); setType(p.type)
    if (p.volume_ml) setVol(String(p.volume_ml).replace('.', ','))
    if (p.abv != null) { setAbv(String(p.abv).replace('.', ',')); toast(`Znaleziono: ${p.name}`) }
    else { toast('Jest produkt, ale brak % – wpisz ręcznie (zapamiętam)', 'error'); setNeedsSaveProduct(true) }
  }, [toast])

  const v = parseNum(vol), a = parseNum(abv)
  const valid = v > 0 && v <= 5000 && a >= 0 && a <= 96
  const total = valid ? alcoholUnits(v, a, qty) : 0

  async function save() {
    if (!valid) return
    setBusy(true)
    try {
      const p = parseNum(price)
      await onSave({
        name: name.trim() || null, type, volume_ml: v, abv: a, qty,
        price: Number.isFinite(p) ? p : null, note: note.trim() || null, barcode,
        consumed_at: new Date(time).toISOString(),
      })
      if (needsSaveProduct && barcode && name.trim() && auth) {
        await supabase.from('products').upsert({ barcode, name: name.trim(), abv: a, volume_ml: v, type, created_by: auth.user.id }, { ignoreDuplicates: true })
      }
      buzz(18)
      toast(initial ? 'Zapisano zmiany' : `Dodano: ${qty}× ${name.trim() || 'drink'}${total >= 2.5 ? ' · 💧 dołóż wodę' : ''}`)
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Edytuj drinka' : 'Dodaj drinka'}>
      {scanning ? (
        <>
          <Scanner onDetect={onCode} />
          <button className="btn mt-3 w-full" onClick={() => setScanning(false)}>Wróć do formularza</button>
        </>
      ) : (
        <div className="space-y-4">
          <button className="btn btn-primary w-full" onClick={() => setScanning(true)}>
            <ScanBarcode size={18} /> Zeskanuj kod kreskowy
          </button>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p.type} className="chip !rounded-2xl !py-3 text-center" data-on={type === p.type} onClick={() => pick(p)}>
                <div className="text-2xl">{p.emoji}</div>{p.label}
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="dn">Nazwa (opcjonalnie)</label>
            <input id="dn" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Tyskie" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="dv">Objętość (ml)</label>
              <input id="dv" className="input" inputMode="decimal" value={vol} onChange={(e) => setVol(e.target.value)} /></div>
            <div><label className="label" htmlFor="da">Moc (%)</label>
              <input id="da" className="input" inputMode="decimal" value={abv} onChange={(e) => setAbv(e.target.value)} /></div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="label !mb-0">Ilość</div>
              <div className="text-xs text-[#8d8da3]">{total.toFixed(1).replace('.', ',')} jedn. łącznie</div>
            </div>
            <div className="flex items-center gap-4">
              <button aria-label="Mniej" className="btn btn-sm" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
              <span className="font-display w-8 text-center text-2xl font-semibold">{qty}</span>
              <button aria-label="Więcej" className="btn btn-sm" onClick={() => setQty(Math.min(50, qty + 1))}><Plus size={16} /></button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="dp">Cena / szt. (zł)</label>
              <input id="dp" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" /></div>
            <div><label className="label" htmlFor="dt">Kiedy</label>
              <input id="dt" type="datetime-local" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></div>
          </div>
          <div><label className="label" htmlFor="dnote">Notatka</label>
            <input id="dnote" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <button className="btn btn-primary w-full" disabled={!valid || busy} onClick={save}>{busy ? 'Zapisuję…' : 'Zapisz'}</button>
        </div>
      )}
    </Sheet>
  )
}

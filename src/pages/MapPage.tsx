import { useEffect, useRef, useState } from 'react'
import { ExternalLink, MapPin, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { loadGoogleMaps, mapsEnabled, mapsLink } from '../lib/maps'
import { Empty, Spinner } from '../components/ui'
import type { LocationRow } from '../lib/types'

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  return m < 1 ? 'teraz' : m < 60 ? `${m} min temu` : `${Math.floor(m / 60)} h temu`
}

export default function MapPage() {
  const { auth, profile } = useAuth()
  const uid = auth!.user.id
  const toast = useToast()
  const el = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [mapErr, setMapErr] = useState('')

  const { data, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('locations').select('*, profiles(nickname,color)').order('created_at', { ascending: false }).limit(200)
    if (error) throw error
    const latest = new Map<string, LocationRow>()
    for (const r of (data ?? []) as LocationRow[]) if (!latest.has(r.user_id)) latest.set(r.user_id, r)
    return [...latest.values()]
  }, [uid])

  useEffect(() => { const i = setInterval(() => void reload(), 30_000); return () => clearInterval(i) }, [reload])

  // rysowanie mapy
  const map = useRef<google.maps.Map | null>(null)
  const markers = useRef<google.maps.Marker[]>([])
  useEffect(() => {
    if (!mapsEnabled || !data || !el.current) return
    let dead = false
    loadGoogleMaps().then((m) => {
      if (dead || !el.current) return
      map.current ??= new m.Map(el.current, { center: { lat: 52.23, lng: 21.01 }, zoom: 12, disableDefaultUI: true, backgroundColor: '#0d0d14', styles: DARK })
      markers.current.forEach((x) => x.setMap(null))
      const bounds = new m.LatLngBounds()
      markers.current = data.map((r) => {
        const pos = { lat: r.lat, lng: r.lng }
        bounds.extend(pos)
        const mk = new m.Marker({ map: map.current!, position: pos, title: r.profiles?.nickname, label: { text: (r.profiles?.nickname ?? '?')[0].toUpperCase(), color: '#1a1203', fontWeight: '700' },
          icon: { path: m.SymbolPath.CIRCLE, scale: 16, fillColor: r.profiles?.color ?? '#f5b84b', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } })
        return mk
      })
      if (data.length) { map.current.fitBounds(bounds, 60); if (data.length === 1) map.current.setZoom(15) }
    }).catch((e: Error) => setMapErr(e.message))
    return () => { dead = true }
  }, [data])

  const share = () => {
    if (!navigator.geolocation) return toast('Ta przeglądarka nie ma geolokalizacji', 'error')
    setBusy(true)
    navigator.geolocation.getCurrentPosition(async (p) => {
      const { error } = await supabase.from('locations').insert({ user_id: uid, lat: p.coords.latitude, lng: p.coords.longitude, accuracy_m: p.coords.accuracy, note: note.trim() || null })
      setBusy(false)
      if (error) return toast(error.message, 'error')
      setNote(''); toast('Ekipa widzi, gdzie jesteś (3 h)'); void reload()
    }, (e) => { setBusy(false); toast(e.code === 1 ? 'Brak zgody na lokalizację' : 'Nie mogę ustalić pozycji', 'error') }, { enableHighAccuracy: true, timeout: 15_000 })
  }

  const clear = async () => { await supabase.from('locations').delete().eq('user_id', uid); toast('Usunięto Twoje lokalizacje'); void reload() }

  if (loading) return <Spinner />
  const mine = data?.find((r) => r.user_id === uid)

  return (
    <div className="space-y-4">
      {mapsEnabled ? (
        <div className="glass overflow-hidden"><div ref={el} className="h-72 w-full" aria-label="Mapa ekipy" />{mapErr && <p className="p-3 text-sm text-danger">{mapErr}</p>}</div>
      ) : (
        <Empty>Mapa wyłączona: brak <code>VITE_GOOGLE_MAPS_API_KEY</code>. Lokalizacje działają, są poniżej jako linki.</Empty>
      )}

      <section className="glass space-y-3 p-4">
        <input className="input" placeholder="Dopisek (np. „bar na rogu”)" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Dopisek do lokalizacji" />
        <button className="btn btn-primary w-full" onClick={share} disabled={busy}><MapPin size={18} /> {busy ? 'Ustalam pozycję…' : 'Wyślij moją lokalizację'}</button>
        <p className="text-xs text-[#8d8da3]">Widzą ją tylko Twoi znajomi i tylko przez 3 godziny. Nic nie śledzimy w tle, wysyłasz tylko wtedy, kiedy klikniesz.</p>
        {mine && <button className="btn btn-sm btn-danger" onClick={clear}><Trash2 size={14} /> Usuń moje lokalizacje</button>}
      </section>

      <section className="space-y-2">
        <div className="label px-1">Ostatnio w ekipie</div>
        {!data?.length && <Empty>Nikt nic nie wysłał.</Empty>}
        {data?.map((r) => (
          <a key={r.id} href={mapsLink(r.lat, r.lng)} target="_blank" rel="noreferrer" className="glass flex items-center gap-3 p-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full font-semibold text-[#1a1203]" style={{ background: r.profiles?.color ?? '#f5b84b' }}>{(r.profiles?.nickname ?? profile?.nickname ?? '?')[0].toUpperCase()}</span>
            <div className="flex-1"><div className="font-medium">{r.user_id === uid ? 'Ty' : r.profiles?.nickname}</div><div className="text-xs text-[#8d8da3]">{ago(r.created_at)}{r.note ? ` · ${r.note}` : ''}</div></div>
            <ExternalLink size={16} className="text-[#8d8da3]" />
          </a>
        ))}
      </section>
    </div>
  )
}

const DARK: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0d0d14' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8d8da3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0d0d14' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1f1f2c' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#07070b' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
]

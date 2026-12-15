import { useEffect, useRef, useState } from 'react'
import { ExternalLink, MapPin, Radio, Trash2 } from 'lucide-react'
import { LIVE_OPTIONS, liveUntil, onLiveChange, resumeLive, startLive, stopLive } from '../lib/liveShare'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { loadGoogleMaps, mapsEnabled, mapsLink } from '../lib/maps'
import { Empty, Spinner } from '../components/ui'
import { Avatar } from '../components/Avatar'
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
  const [until, setUntil] = useState(liveUntil())
  const [starting, setStarting] = useState(false)

  useEffect(() => { resumeLive(); setUntil(liveUntil()); return onLiveChange(() => setUntil(liveUntil())) }, [])

  const { data, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('locations').select('*, profiles(nickname,color,avatar_url)').order('created_at', { ascending: false }).limit(200)
    if (error) throw error
    const latest = new Map<string, LocationRow>()
    for (const r of (data ?? []) as LocationRow[]) if (!latest.has(r.user_id)) latest.set(r.user_id, r)
    return [...latest.values()]
  }, [uid])

  useEffect(() => { const i = setInterval(() => void reload(), 15_000); return () => clearInterval(i) }, [reload])

  // rysowanie mapy
  const map = useRef<google.maps.Map | null>(null)
  const markers = useRef<google.maps.Marker[]>([])
  const lmap = useRef<import('leaflet').Map | null>(null)
  const lgroup = useRef<import('leaflet').LayerGroup | null>(null)

  // mapa bez klucza: OpenStreetMap (Leaflet)
  useEffect(() => {
    if (mapsEnabled || !data || !el.current) return
    let dead = false
    ;(async () => {
      const L = (await import('leaflet')).default
      await import('leaflet/dist/leaflet.css')
      if (dead || !el.current) return
      if (!lmap.current) {
        lmap.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([52.23, 21.01], 12)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm-dark', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(lmap.current)
        lgroup.current = L.layerGroup().addTo(lmap.current)
      }
      lgroup.current!.clearLayers()
      const pts: [number, number][] = []
      for (const r of data) {
        const node = document.createElement('div')
        node.style.cssText = `width:34px;height:34px;border-radius:50%;border:2px solid #fff;overflow:hidden;display:flex;align-items:center;justify-content:center;font:700 14px Inter,sans-serif;color:#1a1203;background:${/^#[0-9a-f]{3,8}$/i.test(r.profiles?.color ?? '') ? r.profiles!.color : '#f5b84b'}`
        if (r.profiles?.avatar_url) { const im = document.createElement('img'); im.src = r.profiles.avatar_url; im.style.cssText = 'width:100%;height:100%;object-fit:cover'; node.appendChild(im) }
        else node.textContent = (r.profiles?.nickname ?? '?')[0].toUpperCase()
        L.marker([r.lat, r.lng], { icon: L.divIcon({ html: node, className: '', iconSize: [34, 34], iconAnchor: [17, 17] }), title: r.profiles?.nickname }).addTo(lgroup.current!)
        pts.push([r.lat, r.lng])
      }
      if (pts.length) lmap.current.fitBounds(pts, { padding: [50, 50], maxZoom: 16 })
    })()
    return () => { dead = true }
  }, [data])

  useEffect(() => () => { lmap.current?.remove(); lmap.current = null }, [])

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
      <div className="glass overflow-hidden"><div ref={el} className="h-72 w-full" aria-label="Mapa ekipy" />{mapErr && <p className="p-3 text-sm text-danger">{mapErr}</p>}</div>

      <section className="glass space-y-3 p-4">
        <div className="flex items-center gap-2"><Radio size={18} className="text-gold-400" /><div className="font-display text-lg font-semibold">Na żywo</div>{until > 0 && <span className="live-dot ml-1" />}</div>
        {until > 0 ? (
          <>
            <p className="text-sm text-[#b8b8c8]">Ekipa widzi Cię na bieżąco do {new Date(until).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}. Trzymaj apkę otwartą, ekran sam się nie wygasi.</p>
            <button className="btn btn-danger w-full" onClick={async () => { await stopLive(); toast('Przestałeś udostępniać'); void reload() }}>Zakończ udostępnianie</button>
          </>
        ) : (
          <>
            <div className="flex gap-2">
              {LIVE_OPTIONS.map((o) => (
                <button key={o.h} className="btn btn-primary flex-1 !px-2" disabled={starting} onClick={async () => {
                  setStarting(true)
                  try { await startLive(o.h); toast(`Udostępniasz na żywo (${o.label})`); void reload() } catch (e) { toast((e as Error).message, 'error') }
                  setStarting(false)
                }}>{o.label}</button>
              ))}
            </div>
            <p className="text-xs text-[#8d8da3]">Pozycja odświeża się co ok. 40 s, dopóki apka jest otwarta. Po zablokowaniu ekranu przeglądarka wstrzymuje lokalizację, wtedy znajomi widzą ostatnią znaną.</p>
          </>
        )}
      </section>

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
            <Avatar nickname={r.profiles?.nickname ?? profile?.nickname} color={r.profiles?.color} url={r.profiles?.avatar_url} />
            <div className="flex-1"><div className="font-medium">{r.user_id === uid ? 'Ty' : r.profiles?.nickname}</div><div className="text-xs text-[#8d8da3]">{r.live && Date.now() - new Date(r.created_at).getTime() < 180_000 ? <span className="text-ok">● na żywo</span> : ago(r.created_at)}{r.note ? ` · ${r.note}` : ''}</div></div>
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

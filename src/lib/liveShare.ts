import { supabase } from './supabase'

const KEY = 'heavly:live'
export const LIVE_OPTIONS = [{ h: 1, label: '1 godz.' }, { h: 3, label: '3 godz.' }, { h: 8, label: '8 godz.' }] as const
const PUSH_EVERY_MS = 40_000

export const liveUntil = (): number => { const v = Number(localStorage.getItem(KEY)); return Number.isFinite(v) && v > Date.now() ? v : 0 }

let watchId: number | null = null
let timer: ReturnType<typeof setInterval> | null = null
let wake: WakeLockSentinel | null = null
let lastPush = 0
let last: GeolocationPosition | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())
export const onLiveChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

async function push(p: GeolocationPosition) {
  lastPush = Date.now()
  const { error } = await supabase.rpc('push_live_location', { p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_acc: p.coords.accuracy })
  if (error) console.warn('live location', error.message)
}

async function takeWake() {
  try { wake = (await navigator.wakeLock?.request('screen')) ?? null; wake?.addEventListener('release', () => { wake = null }) } catch { /* brak wsparcia */ }
}

/** Włącza udostępnianie na żywo na `hours` godzin. Działa tylko, gdy apka jest na wierzchu. */
export async function startLive(hours: number): Promise<void> {
  if (!navigator.geolocation) throw new Error('Ta przeglądarka nie ma geolokalizacji')
  // pierwsza pozycja od razu, żeby błąd zgody wyszedł od razu
  await new Promise<void>((res, rej) => navigator.geolocation.getCurrentPosition(async (p) => { last = p; await push(p); res() },
    (e) => rej(new Error(e.code === 1 ? 'Brak zgody na lokalizację' : 'Nie mogę ustalić pozycji')), { enableHighAccuracy: true, timeout: 15_000 }))
  localStorage.setItem(KEY, String(Date.now() + hours * 3_600_000))
  attach(); emit()
}

/** Wznawia po powrocie do apki, jeśli czas jeszcze nie minął. */
export function resumeLive() {
  if (liveUntil() && watchId == null) attach()
  else if (!liveUntil() && localStorage.getItem(KEY)) void stopLive()
}

function attach() {
  detach()
  watchId = navigator.geolocation.watchPosition((p) => {
    last = p
    if (Date.now() - lastPush >= PUSH_EVERY_MS) void push(p)
  }, () => { /* chwilowy brak sygnału, czekamy na kolejną pozycję */ }, { enableHighAccuracy: true, maximumAge: 10_000 })
  timer = setInterval(() => {
    if (!liveUntil()) { void stopLive(); return }
    if (last && Date.now() - lastPush >= PUSH_EVERY_MS) void push(last)
  }, 10_000)
  void takeWake()
}

function detach() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId)
  if (timer) clearInterval(timer)
  watchId = null; timer = null
  void wake?.release(); wake = null
}

export async function stopLive() {
  detach(); localStorage.removeItem(KEY)
  await supabase.rpc('stop_live_location')
  emit()
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !liveUntil()) return
  void takeWake() // blokada ekranu zwalnia się przy ukryciu karty, więc łapiemy ją ponownie
  if (last) void push(last)
})

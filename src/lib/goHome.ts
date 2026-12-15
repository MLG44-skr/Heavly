import { mapsLink } from './maps'

/** "Wracam do domu": wysyła wybranej osobie link do mojej pozycji (SMS/Messenger/WhatsApp przez systemowe udostępnianie). */
export async function HOME_PROMPT(toast: (m: string, t?: 'ok' | 'error') => void) {
  if (!navigator.geolocation) return toast('Ta przeglądarka nie ma geolokalizacji', 'error')
  toast('Ustalam pozycję…')
  navigator.geolocation.getCurrentPosition(async (p) => {
    const link = mapsLink(p.coords.latitude, p.coords.longitude)
    const time = new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
    const text = `Wracam do domu (${time}). Jestem tutaj: ${link}`
    if (navigator.share) { try { await navigator.share({ text }); return } catch { return } }
    await navigator.clipboard?.writeText(text); toast('Skopiowane. Wklej w czacie')
  }, (e) => toast(e.code === 1 ? 'Brak zgody na lokalizację' : 'Nie mogę ustalić pozycji', 'error'), { enableHighAccuracy: true, timeout: 15_000 })
}

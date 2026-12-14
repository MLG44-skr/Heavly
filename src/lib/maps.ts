const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
export const mapsEnabled = Boolean(KEY)

let loader: Promise<typeof google.maps> | null = null

/** Ładuje Google Maps JS API raz, na żądanie (nie obciąża reszty aplikacji). */
export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (!KEY) return Promise.reject(new Error('Brak klucza VITE_GOOGLE_MAPS_API_KEY'))
  if (window.google?.maps) return Promise.resolve(window.google.maps)
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=weekly&loading=async`
    s.async = true
    s.onload = () => resolve(window.google.maps)
    s.onerror = () => { loader = null; reject(new Error('Nie udało się załadować Google Maps')) }
    document.head.appendChild(s)
  })
  return loader
}

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`

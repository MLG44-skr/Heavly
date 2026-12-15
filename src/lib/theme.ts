export interface Theme { id: string; name: string; c300: string; c400: string; c500: string; rgb: string }

export const THEMES: Theme[] = [
  { id: 'gold', name: 'Złoty', c300: '#ffd98f', c400: '#f5b84b', c500: '#e8962a', rgb: '245,184,75' },
  { id: 'neon', name: 'Neon', c300: '#9ff3ff', c400: '#3ddcff', c500: '#7a5cff', rgb: '61,220,255' },
  { id: 'rose', name: 'Róż', c300: '#ffb3d1', c400: '#ff6fa8', c500: '#e0407f', rgb: '255,111,168' },
  { id: 'emerald', name: 'Szmaragd', c300: '#a8f5d0', c400: '#3ddc97', c500: '#1fa86b', rgb: '61,220,151' },
  { id: 'mono', name: 'Mono', c300: '#ffffff', c400: '#d9d9e3', c500: '#9a9ab0', rgb: '217,217,227' },
]
const KEY = 'heavly:theme'

export function applyTheme(id: string) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0]
  const r = document.documentElement.style
  r.setProperty('--color-gold-300', t.c300); r.setProperty('--color-gold-400', t.c400); r.setProperty('--color-gold-500', t.c500); r.setProperty('--accent-rgb', t.rgb)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#07070b')
}
export const getTheme = () => localStorage.getItem(KEY) ?? 'gold'
export function setTheme(id: string) { localStorage.setItem(KEY, id); applyTheme(id) }

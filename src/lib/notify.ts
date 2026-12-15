const KEY = 'heavly:notify'

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window
export const notifyEnabled = () => notifySupported() && Notification.permission === 'granted' && localStorage.getItem(KEY) === '1'

/** Prosi o zgodę i zapamiętuje wybór. Zwraca true, gdy powiadomienia są włączone. */
export async function enableNotify(): Promise<boolean> {
  if (!notifySupported()) return false
  const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (p !== 'granted') return false
  localStorage.setItem(KEY, '1')
  return true
}
export const disableNotify = () => localStorage.removeItem(KEY)

/** Pokazuje powiadomienie systemowe (przez service worker, bo tylko tak działa na Androidzie). */
export async function notify(title: string, body: string, tag: string, url = './') {
  if (!notifyEnabled()) return
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg) { await reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url } }); return }
  } catch { /* spadamy do Notification */ }
  try { new Notification(title, { body, tag, icon: 'icon-192.png' }) } catch { /* nie da się */ }
}

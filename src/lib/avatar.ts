import { supabase } from './supabase'

/** Kadruje do kwadratu, zmniejsza do 256 px i koduje do JPEG (zwykle 15–40 kB). */
export async function resizeToSquare(file: File, size = 256): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const side = Math.min(bmp.width, bmp.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size)
  bmp.close()
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Nie udało się przetworzyć zdjęcia'))), 'image/jpeg', 0.85))
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('To nie jest zdjęcie')
  const blob = await resizeToSquare(file)
  const path = `${uid}/avatar.jpg`
  const up = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
  if (up.error) throw up.error
  const url = `${supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
  const r = await supabase.from('profiles').update({ avatar_url: url }).eq('id', uid)
  if (r.error) throw r.error
  return url
}

export async function removeAvatar(uid: string) {
  await supabase.storage.from('avatars').remove([`${uid}/avatar.jpg`])
  const r = await supabase.from('profiles').update({ avatar_url: null }).eq('id', uid)
  if (r.error) throw r.error
}

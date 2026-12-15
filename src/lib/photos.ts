import { supabase } from './supabase'

export interface Photo {
  id: string
  user_id: string
  session_id: string | null
  party_id: string | null
  path: string
  caption: string | null
  private?: boolean
  created_at: string
  url?: string
}

/** Zmniejsza do max `maxSide` px i koduje do JPEG (zdjęcie z telefonu 4–8 MB → ok. 150–300 kB). */
export async function toJpeg(file: File, maxSide = 1280, quality = 0.8): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Nie udało się przetworzyć zdjęcia'))), 'image/jpeg', quality))
}

export async function uploadPhoto(opts: { uid: string; sessionId: string | null; partyId: string | null; file: File; caption?: string; private?: boolean }): Promise<void> {
  if (!opts.file.type.startsWith('image/')) throw new Error('To nie jest zdjęcie')
  const blob = await toJpeg(opts.file)
  if (blob.size > 1_000_000) throw new Error('Zdjęcie jest za duże nawet po zmniejszeniu')
  const path = `${opts.uid}/${crypto.randomUUID()}.jpg`
  const up = await supabase.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' })
  if (up.error) throw up.error
  // party_id dla zdjęć z sesji ustawia baza (trigger), więc zdjęcie widać też, gdy sesję podepniesz do imprezy później
  const row = { user_id: opts.uid, session_id: opts.sessionId, party_id: opts.sessionId ? null : opts.partyId, path, caption: opts.caption?.trim() || null }
  let ins = await supabase.from('photos').insert({ ...row, private: !!opts.private })
  if (ins.error && /private|schema cache/i.test(ins.error.message)) {
    // baza bez migracji 0007: stary sposób
    ins = await supabase.from('photos').insert({ ...row, party_id: opts.private ? null : opts.partyId })
  }
  if (ins.error) {
    await supabase.storage.from('photos').remove([path]) // nie zostawiamy osieroconego pliku
    throw ins.error
  }
}

export async function listPhotos(filter: { sessionId?: string; partyId?: string }): Promise<Photo[]> {
  let q = supabase.from('photos').select('*').order('created_at', { ascending: false }).limit(100)
  if (filter.sessionId) q = q.eq('session_id', filter.sessionId)
  if (filter.partyId) q = q.eq('party_id', filter.partyId)
  const { data, error } = await q
  if (error) throw error
  const rows = (data ?? []) as Photo[]
  if (!rows.length) return []
  const signed = await supabase.storage.from('photos').createSignedUrls(rows.map((r) => r.path), 3600)
  const urls = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]))
  return rows.map((r) => ({ ...r, url: urls.get(r.path) ?? undefined }))
}

export async function setPhotoPrivate(id: string, value: boolean) {
  const r = await supabase.from('photos').update({ private: value }).eq('id', id)
  if (r.error) throw r.error
}

export async function deletePhoto(p: Pick<Photo, 'id' | 'path'>) {
  await supabase.storage.from('photos').remove([p.path])
  const r = await supabase.from('photos').delete().eq('id', p.id)
  if (r.error) throw r.error
}

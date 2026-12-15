import { supabase } from './supabase'

/** Kasuje konto wraz ze wszystkimi danymi (baza przez cascade, pliki ze Storage sprzątamy tu). */
export async function deleteMyAccount(uid: string): Promise<void> {
  const { data: ph } = await supabase.from('photos').select('path').eq('user_id', uid)
  if (ph?.length) await supabase.storage.from('photos').remove(ph.map((p: { path: string }) => p.path))
  await supabase.storage.from('avatars').remove([`${uid}/avatar.jpg`])
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw new Error(error.message)
  Object.keys(localStorage).filter((k) => k.startsWith('heavly:')).forEach((k) => localStorage.removeItem(k))
  await supabase.auth.signOut()
}

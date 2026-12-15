import { supabase } from './supabase'

export type ReportKind = 'user' | 'photo' | 'party'
export const REPORT_REASONS = ['Spam lub oszustwo', 'Obraźliwe zachowanie', 'Nieodpowiednie zdjęcie', 'Podszywanie się', 'Inne'] as const

export async function report(reporter: string, kind: ReportKind, targetId: string, reason: string) {
  const { error } = await supabase.from('reports').insert({ reporter, kind, target_id: targetId, reason: reason.slice(0, 300) })
  if (error) throw new Error(error.message)
}

/** Blokada: usuwa znajomość, blokuje zaproszenia od tej osoby i chowa jej zdjęcia z imprez. */
export async function blockUser(id: string) {
  const { error } = await supabase.rpc('block_user', { p_user: id })
  if (error) throw new Error(error.message)
}

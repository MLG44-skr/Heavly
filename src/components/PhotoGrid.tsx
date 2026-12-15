import { useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { deletePhoto, listPhotos, uploadPhoto, type Photo } from '../lib/photos'
import { Sheet } from './ui'

/** Galeria: zdjęcia sesji (autor) albo imprezy (uczestnicy). Przycisk aparatu otwiera kamerę w telefonie. */
export function PhotoGrid({ sessionId, partyId, canAdd = true, title = 'Zdjęcia' }: {
  sessionId?: string
  /** impreza, do której przypisujemy NOWE zdjęcia (opcjonalnie) albo z której czytamy galerię */
  partyId?: string | null
  canAdd?: boolean
  title?: string
}) {
  const { auth } = useAuth()
  const toast = useToast()
  const uid = auth!.user.id
  const [busy, setBusy] = useState(false)
  const [share, setShare] = useState(true)
  const [open, setOpen] = useState<Photo | null>(null)

  const { data, loading, reload } = useAsync(
    () => listPhotos(sessionId ? { sessionId } : { partyId: partyId! }),
    [sessionId, partyId],
  )

  const onFile = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const file of Array.from(files).slice(0, 6)) {
        await uploadPhoto({ uid, sessionId: sessionId ?? null, partyId: partyId && share ? partyId : null, file })
      }
      toast(files.length > 1 ? 'Zdjęcia dodane' : 'Zdjęcie dodane')
      await reload()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally { setBusy(false) }
  }

  const photos = data ?? []
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="label !mb-0">{title} {photos.length > 0 && `(${photos.length})`}</div>
        {canAdd && (
          <div className="flex gap-2">
            <label className="btn btn-sm cursor-pointer"><Camera size={14} /> {busy ? 'Wgrywam…' : 'Aparat'}
              <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => { void onFile(e.target.files); e.target.value = '' }} />
            </label>
            <label className="btn btn-sm cursor-pointer">Z galerii
              <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => { void onFile(e.target.files); e.target.value = '' }} />
            </label>
          </div>
        )}
      </div>
      {canAdd && partyId && sessionId && (
        <label className="flex items-center gap-2 px-1 text-xs text-[#8d8da3]">
          <input type="checkbox" className="accent-[#f5b84b]" checked={share} onChange={(e) => setShare(e.target.checked)} />
          Pokaż te zdjęcia uczestnikom imprezy
        </label>
      )}
      {!loading && photos.length === 0 && <div className="glass p-6 text-center text-sm text-[#8d8da3]">Brak zdjęć. Uwiecznij ten wieczór 📸</div>}
      <div className="grid grid-cols-3 gap-1.5">
        {photos.map((p) => (
          <button key={p.id} className="aspect-square overflow-hidden rounded-xl bg-white/5" onClick={() => setOpen(p)} aria-label="Powiększ zdjęcie">
            {p.url && <img src={p.url} alt={p.caption ?? 'Zdjęcie z melanżu'} loading="lazy" className="h-full w-full object-cover" />}
          </button>
        ))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title="Zdjęcie">
        {open?.url && <img src={open.url} alt={open.caption ?? 'Zdjęcie z melanżu'} className="w-full rounded-xl" />}
        <div className="mt-2 text-xs text-[#8d8da3]">{open && new Date(open.created_at).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })}{open?.party_id ? ' · udostępnione na imprezie' : ' · prywatne'}</div>
        {open?.user_id === uid && (
          <button className="btn btn-sm btn-danger mt-3" onClick={async () => {
            if (!confirm('Usunąć to zdjęcie?')) return
            try { await deletePhoto(open); setOpen(null); toast('Zdjęcie usunięte'); await reload() } catch (e) { toast((e as Error).message, 'error') }
          }}><Trash2 size={14} /> Usuń</button>
        )}
      </Sheet>
    </section>
  )
}

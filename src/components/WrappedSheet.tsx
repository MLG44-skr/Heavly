import { useEffect, useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import { drawWrapped, type Wrapped } from '../lib/wrapped'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { Sheet } from './ui'

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src
})

/** Karta do wrzucenia na relację: podgląd + udostępnij / zapisz PNG. */
export function WrappedSheet({ open, onClose, data }: { open: boolean; onClose: () => void; data: Wrapped | null }) {
  const { profile } = useAuth()
  const toast = useToast()
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!open || !data) return
    let off = false, made = ''
    ;(async () => {
      await document.fonts?.ready
      const av = profile?.avatar_url ? await loadImg(profile.avatar_url) : null
      const canvas = drawWrapped(data, av)
      canvas.toBlob((b) => {
        if (off || !b) return
        setBlob(b); made = URL.createObjectURL(b); setUrl(made)
      }, 'image/png')
    })()
    return () => { off = true; if (made) URL.revokeObjectURL(made); setUrl(''); setBlob(null) }
  }, [open, data, profile?.avatar_url])

  const file = () => new File([blob!], `heavly-${data!.kind}.png`, { type: 'image/png' })
  const share = async () => {
    if (!blob) return
    const f = file()
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: 'Heavly' }); return } catch { return } }
    save()
  }
  const save = () => {
    if (!blob) return
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `heavly-${data!.kind}.png`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Zapisane')
  }

  return (
    <Sheet open={open} onClose={onClose} title={data?.kind === 'year' ? 'Twój rok' : 'Podsumowanie'}>
      <div className="space-y-3">
        {url ? <img src={url} alt="Karta podsumowania" className="mx-auto max-h-[60vh] rounded-2xl border border-white/10" /> : <div className="mx-auto h-[50vh] w-2/3 animate-pulse rounded-2xl bg-white/5" />}
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={!blob} onClick={share}><Share2 size={16} /> Udostępnij</button>
          <button className="btn" disabled={!blob} onClick={save} aria-label="Zapisz obraz"><Download size={16} /></button>
        </div>
      </div>
    </Sheet>
  )
}

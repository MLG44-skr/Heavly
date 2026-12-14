import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Zamknij" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="glass rise relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 sm:rounded-b-[22px]"
        style={{ background: 'linear-gradient(180deg,#1a1a26,#10101a)' }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button aria-label="Zamknij" className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Confirm({ open, text, confirmLabel = 'Potwierdź', onYes, onNo }: {
  open: boolean; text: string; confirmLabel?: string; onYes: () => void; onNo: () => void
}) {
  return (
    <Sheet open={open} onClose={onNo} title="Na pewno?">
      <p className="mb-5 text-[#b8b8c8]">{text}</p>
      <div className="flex gap-3">
        <button className="btn flex-1" onClick={onNo}>Anuluj</button>
        <button className="btn btn-danger flex-1" onClick={onYes}>{confirmLabel}</button>
      </div>
    </Sheet>
  )
}

export const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) => (
  <div className="glass p-4">
    <div className="label !mb-1">{label}</div>
    <div className="font-display text-2xl font-semibold">{value}</div>
    {sub && <div className="mt-0.5 text-xs text-[#8d8da3]">{sub}</div>}
  </div>
)

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="glass p-8 text-center text-[#8d8da3]">{children}</div>
)

export const Spinner = () => (
  <div className="flex h-40 items-center justify-center text-[#8d8da3]">Ładuję…</div>
)

export const parseNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

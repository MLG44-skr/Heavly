import { useState } from 'react'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { REPORT_REASONS, report, type ReportKind } from '../lib/moderation'
import { Sheet } from './ui'

/** Okno zgłoszenia użytkownika / zdjęcia. Zgłoszenia trafiają do administratora aplikacji. */
export function ReportSheet({ target, onClose }: { target: { kind: ReportKind; id: string; label: string } | null; onClose: () => void }) {
  const { auth } = useAuth()
  const toast = useToast()
  const [reason, setReason] = useState<string>(REPORT_REASONS[0])
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={!!target} onClose={onClose} title={`Zgłoś: ${target?.label ?? ''}`}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_REASONS.map((r) => <button key={r} className="chip" data-on={reason === r} onClick={() => setReason(r)}>{r}</button>)}
        </div>
        <textarea className="input" rows={3} maxLength={200} placeholder="Opis (opcjonalnie)" value={extra} onChange={(e) => setExtra(e.target.value)} aria-label="Opis zgłoszenia" />
        <button className="btn btn-primary w-full" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await report(auth!.user.id, target!.kind, target!.id, extra.trim() ? `${reason}: ${extra.trim()}` : reason); toast('Dzięki, sprawdzimy to'); onClose(); setExtra('') }
          catch (e) { toast((e as Error).message, 'error') }
          setBusy(false)
        }}>Wyślij zgłoszenie</button>
      </div>
    </Sheet>
  )
}

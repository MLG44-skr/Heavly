import { useCallback, useEffect, useRef, useState } from 'react'

/* BarcodeDetector nie jest w typach TS */
declare global {
  interface Window { BarcodeDetector?: new (o?: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }
}

/** Skaner EAN/UPC. Natywny BarcodeDetector (Chrome/Android), fallback ZXing (Safari/iOS/Firefox). */
export function Scanner({ onDetect, qr = false }: { onDetect: (code: string) => void; qr?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState('')
  const [manual, setManual] = useState('')
  const done = useRef(false)

  const found = useCallback((code: string) => {
    if (done.current) return
    done.current = true
    navigator.vibrate?.(60)
    onDetect(code)
  }, [onDetect])

  useEffect(() => {
    let stopped = false
    let cleanup = () => {}
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) { setErr('Ta przeglądarka nie daje dostępu do kamery (potrzebny HTTPS).'); return }
      const constraints = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }
      try {
        if (window.BarcodeDetector) {
          const stream = await navigator.mediaDevices.getUserMedia(constraints)
          if (stopped) { stream.getTracks().forEach((t) => t.stop()); return }
          const v = video.current!
          v.srcObject = stream
          await v.play()
          const det = new window.BarcodeDetector!({ formats: qr ? ['qr_code'] : ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
          const timer = setInterval(async () => {
            try { const r = await det.detect(v); if (r[0]) found(r[0].rawValue) } catch { /* klatka bez kodu */ }
          }, 200)
          cleanup = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()) }
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser')
          const reader = new BrowserMultiFormatReader()
          const controls = await reader.decodeFromConstraints(constraints, video.current!, (res) => { if (res) found(res.getText()) })
          if (stopped) controls.stop()
          cleanup = () => controls.stop()
        }
      } catch (e) {
        const n = (e as Error).name
        setErr(n === 'NotAllowedError' ? 'Brak zgody na kamerę. Włącz ją w ustawieniach przeglądarki albo wpisz kod ręcznie.' : 'Nie udało się uruchomić kamery. Wpisz kod ręcznie.')
      }
    }
    void start()
    return () => { stopped = true; cleanup() }
  }, [found, qr])

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
        <video ref={video} className="h-full w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-gold-400/80"
          style={{ boxShadow: '0 0 0 999px rgba(0,0,0,.45)' }} />
        {err && <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center text-sm">{err}</div>}
      </div>
      <p className="mt-2 text-center text-xs text-[#8d8da3]">{qr ? 'Nakieruj na kod QR imprezy' : 'Ustaw kod kreskowy w ramce'}</p>
      {!qr && <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) found(manual.trim()) }}>
        <input className="input" inputMode="numeric" placeholder="…albo wpisz kod EAN" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button className="btn btn-primary" disabled={manual.length < 8}>OK</button>
      </form>}
    </div>
  )
}

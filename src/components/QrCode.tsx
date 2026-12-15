import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** Kod QR jako obrazek (biały podkład, żeby skanowały go wszystkie aparaty). */
export function QrCode({ value, size = 260 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let off = false
    QRCode.toDataURL(value, { margin: 2, width: size * 2, errorCorrectionLevel: 'M', color: { dark: '#0b0b12', light: '#ffffff' } })
      .then((u) => { if (!off) setSrc(u) }).catch(() => {})
    return () => { off = true }
  }, [value, size])
  return src ? <img src={src} alt="Kod QR imprezy" width={size} height={size} className="mx-auto rounded-2xl bg-white" /> : <div style={{ width: size, height: size }} className="mx-auto rounded-2xl bg-white/10" />
}

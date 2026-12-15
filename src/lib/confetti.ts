const COLORS = ['#ffd98f', '#f5b84b', '#e8962a', '#ffffff', '#3ddc97', '#7a5cff']

/** Złote konfetti na pełnym ekranie (~2 s). Szanuje "ogranicz ruch". */
export function confetti(count = 110) {
  if (typeof document === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = document.createElement('canvas')
  const dpr = Math.min(devicePixelRatio || 1, 2)
  c.width = innerWidth * dpr; c.height = innerHeight * dpr
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
  document.body.appendChild(c)
  const x = c.getContext('2d')!
  x.scale(dpr, dpr)
  const ps = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.55,
    vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 14 - 4,
    w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }))
  const t0 = performance.now()
  const frame = (t: number) => {
    const el = t - t0
    x.clearRect(0, 0, innerWidth, innerHeight)
    for (const p of ps) {
      p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= 0.99
      x.save(); x.translate(p.x, p.y); x.rotate(p.r)
      x.globalAlpha = Math.max(0, 1 - el / 2200)
      x.fillStyle = p.color; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore()
    }
    if (el < 2200) requestAnimationFrame(frame); else c.remove()
  }
  requestAnimationFrame(frame)
}

interface P { nickname?: string | null; color?: string | null; url?: string | null; size?: number }

/** Zdjęcie, a bez niego kolorowe kółko z inicjałem. */
export function Avatar({ nickname, color, url, size = 36 }: P) {
  const style = { width: size, height: size, fontSize: size * 0.42 }
  if (url) return <img src={url} alt={nickname ?? 'Awatar'} loading="lazy" className="shrink-0 rounded-full object-cover" style={style} />
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold text-[#1a1203]" style={{ ...style, background: color ?? '#f5b84b' }}>
      {(nickname?.[0] ?? '?').toUpperCase()}
    </span>
  )
}

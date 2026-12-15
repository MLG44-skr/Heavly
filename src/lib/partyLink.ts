/** Link zaproszenia do imprezy (otwiera aplikację i od razu dołącza). */
export function partyLink(code: string): string {
  return new URL(`join/${code}`, location.origin + import.meta.env.BASE_URL).toString()
}

/** Wyciąga kod z linku z QR albo z samego kodu wpisanego ręcznie. */
export function parsePartyCode(input: string): string | null {
  const t = input.trim()
  const m = t.match(/\/join\/([a-z0-9]{4,12})(?:[/?#]|$)/i)
  const code = (m ? m[1] : t).toLowerCase()
  return /^[a-z0-9]{4,12}$/.test(code) ? code : null
}

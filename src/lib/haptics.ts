/** Lekka wibracja (Android; iOS Safari tego nie wspiera, więc po cichu nic nie robi). */
export const buzz = (pattern: number | number[] = 12) => { try { navigator.vibrate?.(pattern) } catch { /* brak wsparcia */ } }
export const buzzSuccess = () => buzz([15, 40, 25])

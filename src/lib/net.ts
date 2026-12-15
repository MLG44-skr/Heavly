/** Czy błąd z Supabase to brak sieci (wtedy kolejkujemy), a nie odrzucenie przez bazę. */
export const isNetworkError = (message: string | undefined, online = typeof navigator === 'undefined' ? true : navigator.onLine) =>
  !online || /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(message ?? '')

# Heavly

Tracker melanży w stylu Stravy: sesje, promile (Widmark), skaner kodów kreskowych, znajomi, wyzwania i lokalizacja na mapie. Mobile-first PWA.

**Hero stat to streak alkoholowy** (kolejne dni z piciem, żyje do końca następnego dnia). Streak trzeźwości jest policzony w `store`, ale ukryty w UI. Wyzwania mają też warianty „najmniej" i „trzeźwe dni".

## Stack

Vite + React + TypeScript + Tailwind v4 · Supabase (Auth, Postgres, RLS) · Google Maps JS API · OpenFoodFacts · ZXing (fallback skanera).

## Start

```bash
npm install
cp .env.example .env     # uzupełnij klucze
npm run dev
```

1. **Supabase**: utwórz projekt, w SQL Editor wklej po kolei `supabase/migrations/0001_init.sql` i `0002_avatars.sql` (awatary, bucket Storage). W Authentication → Providers zostaw Email (na start wyłącz „Confirm email", jeśli chcesz bez potwierdzania maili).
2. **Mapa**: działa od razu na OpenStreetMap (Leaflet), bez klucza i za darmo. Opcjonalnie Google Maps: włącz *Maps JavaScript API*, wygeneruj klucz i **ogranicz go do domeny** (HTTP referrer).
3. `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_MAPS_API_KEY`.

## Hosting na GitHub Pages

Workflow `.github/workflows/deploy.yml` buduje i publikuje apkę po każdym pushu na `main`.

1. Repo → Settings → Pages → Source: **GitHub Actions**.
2. Settings → Secrets and variables → Actions → dodaj `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_MAPS_API_KEY`.
3. Merge do `main` (albo Actions → Deploy → Run workflow). Adres: `https://<user>.github.io/<repo>/`.
4. Klucz Google Maps ogranicz do `https://<user>.github.io/*`.

Uwaga: Pages w prywatnym repo wymaga płatnego planu GitHuba. Klucz `anon` z Supabase jest publiczny z założenia (chroni RLS).

## Maile (reset hasła, potwierdzenia)

Darmowy mailer Supabase wysyła kilka maili na godzinę i często ląduje w spamie. Przy większej ekipie podepnij własny SMTP (np. Resend, darmowy plan): Supabase → Authentication → SMTP Settings.
Żeby link z resetem hasła wracał do apki: Authentication → URL Configuration → **Site URL** = adres apki (`https://<user>.github.io/<repo>/`) i dodaj go też w Redirect URLs.

Komendy: `npm test` (promile, streak, parsery), `npm run typecheck`, `npm run build`.

## Jak liczymy

| | |
|---|---|
| Gramy alkoholu | `ml × (% / 100) × 0,789` |
| Jednostka | `ml × % / 1000` |
| Kalorie | gramy × 7 |
| Promile | Widmark: `g / (waga × r)`, r = 0,68 (M) / 0,55 (K) |
| Eliminacja | 0,15‰/h z **jednej wspólnej puli** (drinki sortowane w czasie), nie osobno na drinka |
| Absorpcja | natychmiastowa → szczyt lekko zawyżony (bezpieczniej) |

To szacunek z błędem ±25%. **Nie służy do decyzji o prowadzeniu auta.**

Daty zawsze w czasie lokalnym (`localDateStr`), nigdy `toISOString()`. Melanż przez północ liczy się do dnia startu sesji.

## Prywatność i bezpieczeństwo

- Każda tabela ma RLS. Sesje i drinki widzi tylko właściciel.
- Waga i płeć siedzą w osobnej tabeli `body_stats`, tylko dla właściciela.
- Ranking wyzwań liczy funkcja `challenge_leaderboard` (security definer, tylko dla członków), nikt nie czyta cudzych drinków.
- Lokalizację widzą tylko znajomi i tylko przez 3 h (polityka RLS, nie filtr w kliencie). Nic nie leci w tle, wysyłasz ręcznie.
- Klucz `anon` jest publiczny z założenia, całą ochronę robi RLS.

## Skaner

Natywny `BarcodeDetector` (Chrome/Android), ZXing na Safari/iOS/Firefox. Kamera wymaga HTTPS (localhost też działa). Kolejność: baza `products` (wpisy społeczności) → OpenFoodFacts → ręcznie, a ręczny wpis zapisuje się do `products` dla wszystkich.

## Mapa drogowa

- [ ] Deploy (Vercel/Netlify/Cloudflare Pages) + własna domena
- [ ] Service worker i offline queue dla drinków
- [ ] Powiadomienia push („ktoś wysłał lokalizację")
- [ ] Sesje grupowe (wspólny melanż, jeden live ranking)
- [ ] Moderacja `products` (zgłaszanie błędnych wpisów)
- [ ] Prawny pakiet pod produkt: regulamin, polityka prywatności, zgoda 18+, RODO (dane o zdrowiu i lokalizacja)

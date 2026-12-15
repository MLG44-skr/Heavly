import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const CONTACT = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined) || ''
const contact = CONTACT ? <a className="text-gold-400 underline" href={`mailto:${CONTACT}`}>{CONTACT}</a> : <>kanał „Issues” w repozytorium projektu na GitHubie (github.com/MLG44-skr/Heavly/issues)</>
const UPDATED = '15 grudnia 2026'

const H = ({ children }: { children: React.ReactNode }) => <h2 className="font-display mt-6 text-lg font-semibold text-white">{children}</h2>
const P = ({ children }: { children: React.ReactNode }) => <p className="mt-2 text-sm leading-relaxed text-[#b8b8c8]">{children}</p>

function Privacy() {
  return (
    <>
      <h1 className="font-display gold-text text-3xl font-bold">Polityka prywatności</h1>
      <P>Ostatnia aktualizacja: {UPDATED}. Heavly to aplikacja do śledzenia i podsumowywania własnych melanży. Poniżej opisujemy, jakie dane zbieramy i co z nimi robimy.</P>
      <H>Kto jest administratorem</H>
      <P>Administratorem danych jest właściciel aplikacji Heavly. Kontakt: {contact}.</P>
      <H>Jakie dane przetwarzamy</H>
      <P><b>Konto:</b> adres e-mail, nick, kolor, opcjonalne zdjęcie profilowe.</P>
      <P><b>Dane o zdrowiu i stylu życia:</b> waga i płeć (do szacowania promili), zapisane drinki (rodzaj, objętość, moc, cena, czas), oceny samopoczucia „dzień po”, opcjonalny numer awaryjny. Dane te mogą być uznane za dane dotyczące zdrowia, dlatego przetwarzamy je wyłącznie na podstawie Twojej zgody wyrażonej przy zakładaniu konta.</P>
      <P><b>Lokalizacja:</b> tylko wtedy, gdy ją wyślesz lub włączysz udostępnianie na żywo. Działa wyłącznie, gdy aplikacja jest otwarta. Nie śledzimy Cię w tle.</P>
      <P><b>Zdjęcia z melanży:</b> zdjęcia, które dodasz. Domyślnie widzisz je tylko Ty, a uczestnicy imprezy, jeśli sesja jest do niej podpięta i nie ukryjesz zdjęcia.</P>
      <P><b>Dane techniczne:</b> dane zapisane w przeglądarce (kolejka offline, ustawienia, wybrany motyw). Nie używamy reklam ani narzędzi śledzących.</P>
      <H>Kto widzi Twoje dane</H>
      <P>Waga, płeć, promile, pojedyncze drinki i numer awaryjny są widoczne tylko dla Ciebie. Znajomi widzą nick, awatar, sumy alkoholu, serię dni i liczbę melanży (to możesz wyłączyć w Profilu). Uczestnicy imprezy widzą ranking imprezy i jej zdjęcia. Znajomi widzą Twoją ostatnią lokalizację tylko przez 3 godziny po jej wysłaniu.</P>
      <H>Gdzie przechowujemy dane</H>
      <P>Dane są przechowywane w usłudze Supabase (baza danych, logowanie, pliki). Aplikacja korzysta też z map OpenStreetMap oraz bazy produktów Open Food Facts (przy skanowaniu kodów kreskowych wysyłany jest tylko numer kodu).</P>
      <H>Twoje prawa</H>
      <P>Możesz w każdej chwili: wyeksportować swoje dane (Profil → Kopia zapasowa), poprawić je, wycofać zgodę i <b>usunąć konto razem ze wszystkimi danymi</b> (Profil → Usuń konto). Masz też prawo do skargi do Prezesa Urzędu Ochrony Danych Osobowych.</P>
      <H>Okres przechowywania</H>
      <P>Dane trzymamy, dopóki masz konto. Po jego usunięciu dane i zdjęcia są kasowane.</P>
      <H>Ważne</H>
      <P>Promile w aplikacji to szacunek z błędem około ±25%. Nie służą do decyzji o prowadzeniu pojazdu ani jako porada medyczna.</P>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1 className="font-display gold-text text-3xl font-bold">Regulamin</h1>
      <P>Ostatnia aktualizacja: {UPDATED}.</P>
      <H>1. Czym jest Heavly</H>
      <P>Heavly to narzędzie do zapisywania i podsumowywania własnych melanży, z funkcjami społecznościowymi (ekipa, imprezy, wyzwania, zdjęcia, mapa). Nie sprzedajemy ani nie promujemy alkoholu.</P>
      <H>2. Odpowiedzialność i bezpieczeństwo</H>
      <P>Aplikacja nie jest wyrobem medycznym ani alkomatem. Promile są szacunkiem i <b>nigdy nie mogą być podstawą decyzji o prowadzeniu pojazdu</b>. Alkohol szkodzi zdrowiu. Pij z umiarem i tylko wtedy, gdy wolno Ci to prawnie. Rywalizacja w aplikacji nie jest zachętą do nadmiernego picia.</P>
      <H>3. Konto</H>
      <P>Odpowiadasz za dane logowania i za to, co robisz na koncie. Podawaj prawdziwe dane o wadze i płci, jeśli chcesz sensownych wyników. Konto możesz usunąć w każdej chwili w Profilu.</P>
      <H>4. Treści użytkowników</H>
      <P>Odpowiadasz za dodawane zdjęcia i nicki. Zakazane są treści nielegalne, obraźliwe, naruszające cudze prawa, pornograficzne oraz zdjęcia osób bez ich zgody. Treści i osoby możesz zgłaszać i blokować w aplikacji. Zgłoszenia sprawdzamy, a treści naruszające regulamin możemy usunąć, a konta zawiesić.</P>
      <H>5. Lokalizacja</H>
      <P>Wysyłasz ją dobrowolnie, a widzą ją Twoi znajomi lub uczestnicy imprezy. Zakończysz to w każdej chwili.</P>
      <H>6. Dostępność i zmiany</H>
      <P>Aplikacja jest udostępniana w stanie „jak jest”, bez gwarancji nieprzerwanego działania. Możemy ją zmieniać lub wyłączyć. Regulamin może się zmienić, o istotnych zmianach poinformujemy w aplikacji.</P>
      <H>7. Kontakt</H>
      <P>Pytania i zgłoszenia: {contact}.</P>
    </>
  )
}

function Delete() {
  return (
    <>
      <h1 className="font-display gold-text text-3xl font-bold">Usuwanie konta</h1>
      <P>Możesz usunąć konto Heavly razem ze wszystkimi danymi: drinkami, sesjami, zdjęciami, lokalizacjami, znajomościami i profilem.</P>
      <H>Jak to zrobić</H>
      <P>1. Zaloguj się w aplikacji. 2. Wejdź w <b>Profil</b> (ikonka w prawym górnym rogu). 3. Przewiń na dół i wybierz <b>Usuń konto</b>, potwierdź wpisując słowo USUŃ.</P>
      <P>Usunięcie jest natychmiastowe i nieodwracalne. Przed usunięciem możesz pobrać kopię danych w Profilu (Kopia zapasowa).</P>
      <H>Nie możesz się zalogować?</H>
      <P>Napisz do nas: {contact}, a usuniemy konto po potwierdzeniu, że należy do Ciebie.</P>
    </>
  )
}

export default function Legal() {
  const { page } = useParams()
  const body = page === 'terms' ? <Terms /> : page === 'delete-account' ? <Delete /> : <Privacy />
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <Link to="/" className="btn btn-sm mb-5 w-fit" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
      {body}
      <div className="mt-8 flex gap-4 text-xs text-[#8d8da3]">
        <Link to="/legal/privacy" className="underline">Prywatność</Link><Link to="/legal/terms" className="underline">Regulamin</Link><Link to="/legal/delete-account" className="underline">Usuwanie konta</Link>
      </div>
    </div>
  )
}

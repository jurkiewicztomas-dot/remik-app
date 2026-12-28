# Etap 4W: nowy wygląd i nowy ekran główny

**Etap zakończony 07.12.2026 (0.11.0)** – zasady pracy z rozdz. 2 już nie obowiązują.
Pełne polecenie właściciela, ustalenia i postęp.
Wygląd: [`design/specyfikacja_wizualna.md`](design/specyfikacja_wizualna.md), wzór ekranu głównego:
`design/wzor-ekran-glowny.jpeg` (ma być odwzorowany wiernie).

**Zakres:** logika (dane, synchronizacja, import, statystyki, Joker) zostaje bez zmian. Zmieniamy
wygląd, rozmieszczenie i nawigację.

## 1. Postęp

| Krok | Co | Stan |
|---|---|---|
| Inwentaryzacja i plan | spis elementów, pytania, plan | ✅ zaakceptowane 07.12.2026 |
| W1 | fundament: tokeny, czcionki, tło, komponenty wspólne | ✅ 0.10.1 – przetestowany na iPhonie i zaakceptowany |
| W2 | ekran główny | ✅ 0.10.2, poprawki 0.10.3 – przetestowany na iPhonie i zaakceptowany |
| W3 | widok HISTORIA | ✅ 0.10.4 – przetestowany na iPhonie i zaakceptowany |
| W4 | restyling pozostałych widoków | ✅ Nowa gra (0.10.5), ekran gry (0.10.6), WYNIKI (0.10.7) – zaakceptowane; Ustawienia przeniesione poza 4W (do etapu 8) |
| W5 | PWA: ikona i kolory | ✅ 0.10.8 – przetestowany na iPhonie i zaakceptowany |

Kolejność prac: 4.0, 4a, 4b, 4c, W1, W2, W3–W5, potem 4d–4h.

## 2. Zasady pracy

- Po każdym kroku: build bez błędów, istniejące testy przechodzą, wersja w `package.json` +1
  (ostatnia liczba; zaczynamy od 0.10.1, numer nigdy się nie cofa; zamknięcie 4W = 0.11.0),
  commit, push, a potem dokładna lista, **co sprawdzić na iPhonie**.
- Push na czas 4W **bez pytania o zgodę**; po nim podaj listę zmienionych plików.
- **Nie przechodź dalej bez „OK”** właściciela (w W4: po każdym widoku). Uwagi do wyglądu
  wprowadź przed następnym krokiem.
- Po każdym kroku zaktualizuj tabelę postępu i dziennik decyzji (rozdz. 8).
- Nowe pojęcia wyjaśniaj krótko CO / JAK / DLACZEGO (właściciel zna Excela, analogie mile widziane).
- Repo jest publiczne: żadnych prawdziwych imion, miejsc ani historii gier w kodzie, zrzutach
  i dokumentacji. Commity z adresem noreply.
- Czcionki tylko lokalnie (`@fontsource`), aplikacja ma działać offline.
- Zrzuty: przeglądarka wbudowana, 390×844 i 375×667 (iPhone SE); porównaj ekran główny ze wzorem.
  Zrzutów nie commituj. Strefy bezpieczne da się sprawdzić tylko na iPhonie.

## 3. Decyzje

### Ekran główny
- Zębatka, logo REMIK SCORE, przyciski NOWA GRA, WYNIKI, HISTORIA, stopka z wersją i stanem
  synchronizacji. **Nic więcej.**
- **NOWA GRA** działa jak dotychczasowy przycisk „Nowa gra”.
- **WRÓĆ DO GRY:** ten sam przycisk, gdy istnieje gra w toku. Otwiera grę **ostatnio założoną
  lub wznowioną** (spośród `w_toku` ta z najnowszym `gra.zmieniono`; wpisy rund nie zmieniają
  rekordu gry). Logiki nie blokujemy: gier w toku może być kilka, pozostałe są w HISTORII.
  Nową grę z ekranu głównego można założyć dopiero po zakończeniu lub usunięciu trwających.
- **WYNIKI** otwiera dotychczasowy moduł „Statystyki”; tytuł ekranu „Wyniki”. Przełącznik: Grupowe po lewej
  i domyślnie, Globalne po prawej. Domyślna grupa = grupa ostatniej gry.
- **Zębatka** działa jak dotychczas (ustawienia).
- **Stopka:** `v0.10.2 · 07.12.2026` (wersja z `package.json` + data builda z `define` w Vite)
  i stan synchronizacji małą czcionką. Dotknięcie stanu otwiera ustawienia. Pełne informacje
  i przyciski synchronizacji zostają w ustawieniach. Skrót commita zostaje w stopce ustawień.

Stany w stopce (kolejność = pierwszeństwo):

| Warunek | Napis | Wygląd |
|---|---|---|
| trwa pobieranie | `● pobieram…` | zwykły |
| brak adresu lub klucza | `● nie połączono` | czerwony na białej pigułce |
| są wpisy odrzucone | `● 2 błędy` (1 błąd, 5 błędów) | czerwony na białej pigułce |
| coś czeka w kolejce | `● 3 w kolejce` | czerwony na białej pigułce |
| kolejka pusta, ale ostatnie wysłanie lub pobranie się nie udało | `● błąd synchronizacji` | czerwony na białej pigułce |
| reszta | `● zsynchronizowano` | zwykły |

### HISTORIA
- Dotychczasowa lista rozegranych gier z ekranu głównego, w tej samej formie i z tym samym
  działaniem. Klikalna cała karta gry, która ma ekran gry; przycisk „Otwórz grę” / „Pokaż grę” zostaje.
- W prawym górnym rogu mały przycisk **IMPORT**, działający identycznie jak obecny import.
  Komunikat o wyniku importu pokazuje się w HISTORII.
- Przycisk **Aktualizuj** pobiera dane z arkusza (to samo co „Pobierz z arkusza” w Ustawieniach);
  wynik lub błąd pokazuje się nad listą.
- Filtr na górze listy: Wszystkie / każda grupa z bazy, domyślnie Wszystkie; licznik „gier: N” zostaje.
- Błąd „Nie udało się otworzyć bazy” pokazuje się **w HISTORII**, więc przycisk HISTORIA musi być
  aktywny także wtedy, gdy dane się nie wczytały (NOWA GRA i WYNIKI są wtedy wyłączone, jak dziś).
- Teksty pustych stanów wspominające „Importuj” (lista i „Nowa gra”) wskazują HISTORIĘ → IMPORT.

### Pozostałe
- Wybór grupy nie na ekranie głównym: w NOWA GRA (jest), w WYNIKI → Grupowe i w filtrze HISTORII.
  Aplikacja nie zapisuje „bieżącej grupy” (filtr żyje do zamknięcia aplikacji, nic od niego nie zależy).
- Nie tworzymy ekranu pierwszego uruchomienia (nie istnieje): wystarczy `● nie połączono` w stopce.
- Każda podstrona ma przycisk wstecz `‹` w nagłówku. Wstecz z gry otwartej z HISTORII wraca do
  HISTORII (także po usunięciu gry).
- Mechanizm przełączania widoków (`widok` w `App.tsx`) zostaje; przed jego zmianą zapytaj.
- Jeden motyw, bez trybu ciemnego.
- Ze specyfikacji **nie** robimy czerwonego oznaczania rund czekających na wysłanie (nowa funkcja).

### Logo
- Statyczny SVG odtworzony ze wzoru; napisy to ścieżki (obrysowane ze wzoru, `scripts/generuj-logo.ts`),
  więc logo nie zależy od czcionki.
- Wypełnienie: `<pattern>` rewersu karty (ukośna kratka z drobnymi białymi krzyżykami), REMIK
  czerwony, SCORE granatowy, biała obwódka (osobna warstwa pod wypełnieniem), miękki cień. Obie
  linie tej samej szerokości.
- Planowane porównanie krojów (Anton, Archivo Black) odpadło: litery są obrysowane wprost ze wzoru.

## 4. Kroki

**W1. Fundament.** Tokeny kolorów jako zmienne CSS (jeden plik), czcionki, tło (gradient +
kafelek SVG ze wzorem kart na osobnej warstwie `fixed`), komponenty wspólne: `Ekran` (tło +
strefy bezpieczne), `NaglowekPodstrony` (wstecz, tytuł, akcja), `Przycisk` (warianty: glowny,
drugorzedny, niebezpieczny, maly), `Karta`, `Chip`, `PrzelacznikSegmentowy`. Dopisać do CLAUDE.md
sekcję „Wygląd” (5–8 linijek: gdzie są tokeny i komponenty, zasada „nowe ekrany tylko z komponentów
wspólnych, bez kolorów na sztywno”, odnośnik do specyfikacji).
*Sprawdzenie:* aplikacja działa jak wcześniej, wszystkie ekrany mają nowe zielone tło.

**W2. Ekran główny** według wzoru i rozdz. 5 specyfikacji: logo SVG, zębatka, trzy przyciski,
WRÓĆ DO GRY, stopka. Bez przewijania na iPhone SE i Pro Max.
*Sprawdzenie:* ekran obok wzoru na iPhonie; wszystkie przyciski prowadzą tam, gdzie wcześniej.

**W3. HISTORIA** ✅**:** lista gier, filtr grup, Aktualizuj, IMPORT w nagłówku, wstecz.
*Sprawdzenie:* lista jak wcześniej (gry z importu i z aplikacji), import działa z nowego miejsca.

**W4. Restyling pozostałych widoków, jeden widok na commit** ✅**:** nowa gra, gra na żywo i wpis rundy
(z „R”, „J” i przełącznikiem Jokera), WYNIKI. **Ustawienia zostają bez zmian** (decyzja właściciela
z 07.12.2026; przeniesione poza 4W, do etapu 8). Tylko wygląd i rozmieszczenie według
specyfikacji (hierarchia przycisków, karty, tabele z przyklejoną pierwszą kolumną, chipy statusów,
pola 16 px).
*Sprawdzenie:* po każdym widoku krótka lista rzeczy do kliknięcia.

**W5. PWA** ✅**:** ikona (zielone tło z wzorem, litera R w stylu logo; 180, 192, 512 i maskable),
`theme-color` i `background_color` `#04220B`, pasek statusu `black-translucent`.
*Sprawdzenie:* usunąć ikonę z iPhone'a, dodać z Safari, wpisać adres i klucz; sprawdzić ikonę,
kolor paska statusu i to, że historia wróciła.

## 5. Kryterium ukończenia

- Ekran główny zgodny ze wzorem, z wersją w stopce.
- Wszystkie dotychczasowe funkcje działają (nowa gra, wpis rundy, Joker, poprawka i cofnięcie
  rundy, synchronizacja, import, statystyki, ustawienia), także offline.
- Wszystkie widoki poza Ustawieniami zbudowane z komponentów wspólnych.
- CLAUDE.md: etap 4W ✅, następny krok **4d** (4c jest już zrobione).
- Na koniec podsumowanie do dziennika decyzji (założenia, np. wybrane czcionki).

## 6. Inwentaryzacja ekranu głównego (stan w wersji 0.10.0)

| Dziś | Dokąd |
|---|---|
| Tytuł „Remik” | logo |
| „Nowa gra” | NOWA GRA / WRÓĆ DO GRY |
| „Statystyki” | WYNIKI |
| ⚙ | zębatka |
| „Importuj” (i „Wczytuję…”) | IMPORT w HISTORII |
| Komunikat o imporcie, błąd otwarcia bazy | HISTORIA |
| Filtr grupy, „gier: N”, lista gier, pusty stan | HISTORIA |
| Pasek synchronizacji (`PasekStanu`) | ustawienia (już tam jest); skrót w stopce |
| „Nie połączono z arkuszem” + przycisk „Ustawienia” | stopka |
| Wersja, commit, data i godzina builda | stopka (wersja i data); commit w ustawieniach |

Pozostałe widoki: nowa gra (także pusty stan bez grup); gra (wpis rundy, poprawka, podgląd
zakończonej, potwierdzenia, „nie znaleziono”); statystyki (Globalne, Grupowe → Gracze, Miejsca
wyłączone); ustawienia (połączenie, synchronizacja, urządzenie, strefa ryzyka).

## 7. Plan techniczny

- `src/wyglad/`: `tokeny.css`, style komponentów, kafelek tła SVG, komponenty z W1, logo.
- Nowe ekrany: `src/EkranGlowny.tsx`, `src/Historia.tsx`; `App.tsx` zostaje przełącznikiem widoków.
- Logika wyboru gry dla WRÓĆ DO GRY i stanu stopki: czyste funkcje z testami.
- Pakiety: `@fontsource/roboto-condensed` (krój wyświetlacza). Logo nie wymaga pakietów.

Pułapki:
- `workbox.globPatterns` w `vite.config.ts` nie obejmuje `woff2` – bez dopisania czcionki nie
  zadziałają offline.
- Polskie znaki wymagają podzbioru `latin-ext`.
- `Statystyki.tsx` ma lokalny komponent `Karta` – kolizja nazwy z komponentem wspólnym.
- Przyklejona kolumna w `.podsumowanie` ma tło `--sukno` – dopasować przy zmianie tła.
- IMPORT to `<label>` z ukrytym polem pliku – `Przycisk` musi to obsłużyć.

Dokumenty do poprawienia razem ze zmianą kodu (dziś opisują stary ekran):
- W2: `CLAUDE.md` („Wersja na ekranie”, struktura plików), `docs/synchronizacja.md` rozdz. 5
  (gdzie jest pasek stanu), `apps-script/README.md` (pasek stanu „pod nagłówkiem”).
- W3: `apps-script/README.md` („Importuj” → HISTORIA → IMPORT).
- `docs/test-3.7.md` to zapis wykonanego testu – zostaje bez zmian.

## 8. Dziennik decyzji

- 07.12.2026 (plan): wybór gry dla WRÓĆ DO GRY, stany stopki, błąd bazy w HISTORII, brak ekranu
  pierwszego uruchomienia, push bez pytania na czas 4W – opisane wyżej.
- 07.12.2026: `docs/design/` (specyfikacja i wzór) dodane do publicznego repo za zgodą właściciela.
  Wzór ma tylko metadane C2PA generatora obrazu, bez danych osobowych.
- 07.12.2026 (W1):
  - Krój wyświetlacza: **Roboto Condensed 800** (bliższy wzorowi niż Barlow Condensed 700).
  - Krycie wzoru kart **60%** zamiast 15–20% ze specyfikacji: przy kolorze `#073312` i 18% wzór
    był niemal niewidoczny, a na makiecie jest wyraźny. Token `--tlo-wzor-krycie`.
  - Kafelek tła jest maską CSS, więc jego kolor też pochodzi z tokenu.
  - Marginesy boczne widoków z danymi zostają **16 px**: przy `clamp(16px, 8vw, 40px)` tabele na
    iPhonie SE się łamały. Ekran główny dostanie marginesy ze specyfikacji w W2; pozostałe widoki
    rozstrzygamy w W4.
  - Poza komponentami dodany wariant przycisku `ikona` i `PrzyciskPliku` (pod IMPORT).
  - Stare widoki używają tylko `Ekran` i nowych kolorów; tytuły mają już czcionkę wyświetlacza.
    Tokeny „tymczasowe” w `tokeny.css` (m.in. złoty) znikają w W4.
  - Do poprawienia w W4: znaczek „w toku” na ekranie gry ma jasny napis na złotym tle (błąd sprzed 4W);
    przyklejona kolumna „Podsumowania” widoczna jako ciemniejszy pasek; lokalny `Karta`
    w `Statystyki.tsx`.
- 07.12.2026: W1 przetestowany na iPhonie i zaakceptowany przez właściciela.
- 07.12.2026 (W2):
  - Logo: litery obrysowane ze wzoru jako ścieżki, bez `opentype.js` i czcionek Anton / Archivo Black
    (instalację pakietów odrzuciły uprawnienia Claude Code, a obrys odwzorowuje wzór bezpośrednio).
    Kolory z `tokeny.css`, więc granat jest ciemniejszy niż na makiecie. Cień pod logo to CSS
    `drop-shadow` (token `--cien-logo`). Bez „przetarć” farby widocznych na wzorze.
  - WRÓĆ DO GRY pomija grę w toku, której ekranu nie da się otworzyć (niepełne dane) – inaczej
    na zawsze zasłoniłaby NOWĄ GRĘ.
  - HISTORIA przeniesiona bez przerabiania: przycisk „Importuj” pod nagłówkiem w starym stylu.
    IMPORT w nagłówku i nowy układ w W3. Stan filtra i komunikatu zostaje w `App.tsx`.
  - Tytuł dawnych „Statystyk” zmieniony na „Wyniki” (reszta ekranu bez zmian do W4).
  - Z paska stanu usunięty przycisk „Ustawienia” (pasek jest już tylko w Ustawieniach).
  - Godzina builda nie jest już nigdzie pokazywana: stopka ma datę, Ustawienia skrót commita.
  - Do poprawienia w W3: znaczek „w toku” na liście gier ma jasny napis na złotym tle (jak na
    ekranie gry).
- 07.12.2026 (poprawki przed W3, na prośbę właściciela, 0.10.3):
  - WYNIKI: Grupowe po lewej i wybrane po otwarciu, Globalne po prawej.
  - HISTORIA: przycisk „Aktualizuj”. Bez nowej logiki: wysyła kolejkę, potem pobiera; z arkusza
    wchodzą tylko rekordy, których telefon nie ma albo które są nowsze (`zmieniono`).
  - W W3 rozmieścić „Aktualizuj” obok IMPORT.
- 07.12.2026: W2 (oraz kroki 4b i 4c statystyk) przetestowane na iPhonie i zaakceptowane przez właściciela.
- 07.12.2026 (W3):
  - IMPORT w nagłówku; „Aktualizuj” tuż pod nim, w jednym wierszu z filtrem grupy (dwie pigułki
    w nagłówku nie mieszczą się na iPhonie SE obok wyśrodkowanego tytułu).
  - Jedna biała karta na grę, klikalna cała (gdy gra ma ekran). Filtr zostaje listą rozwijaną,
    bo liczba grup nie jest z góry znana.
  - Według rozdz. 1 specyfikacji: 1. miejsce granatem, ostatnie czerwienią (nowość w tym widoku;
    numer miejsca zostaje, więc kolor nie jest jedyną informacją).
  - Znaczek „w toku” i „R” to komponent `Chip` – znika błąd jasnego napisu na złotym tle.
  - Style listy gier usunięte z `index.css`; nowe klasy `w-` w `komponenty.css` (w tym `w-pole`
    pod formularze w W4).
- 07.12.2026: W3 przetestowany na iPhonie i zaakceptowany przez właściciela.
- 07.12.2026 (W4, Nowa gra, 0.10.5):
  - Etykiety i pola wprost na zielonym tle (białe pola na białej karcie by znikły); na białej karcie
    tylko skład przy stole i błędy.
  - Błędy formularza zostają jedną listą nad przyciskiem; błędna data ma dodatkowo czerwoną obwódkę.
  - Napis przycisku bez zmian („Utwórz grę”), choć specyfikacja podaje przykład ROZPOCZNIJ GRĘ.
  - Nowe klasy formularzy (`w-formularz`, `w-etykieta`, `w-podpowiedz`, `w-bledy`) są wspólne dla
    kolejnych widoków W4.
- 07.12.2026: „Nowa gra” zaakceptowana; na życzenie właściciela przycisk nazywa się „Rozpocznij”.
- 07.12.2026 (W4, ekran gry, 0.10.6):
  - Tytuł: data i miejsce; pod nim grupa i stan gry.
  - Przy wpisie rundy jedna biała karta na gracza; po wpisaniu punktów chip statusu (`ChipStatusu`),
    błędne punkty mają czerwoną obwódkę. Zwycięzca rundy: granatowa ramka.
  - ZAKOŃCZ GRĘ jest przyciskiem niebezpiecznym (wg rozdz. 8 specyfikacji); usuwanie na samym dole.
  - Tabele na białych kartach; „Przebieg gry” przewija się w karcie (70% wysokości ekranu),
    żeby nagłówek z imionami został na górze.
  - Znika błąd jasnego napisu „w toku” na złotym tle i ciemny pasek przyklejonej kolumny.
- 07.12.2026: ekran gry zaakceptowany przez właściciela.
- 07.12.2026 (W4, WYNIKI, 0.10.7):
  - Oba przełączniki to `PrzelacznikSegmentowy`; wybór grupy jako pole bez napisu „Grupa:”.
  - Jedna biała karta na gracza; lider granatem, ostatnie miejsce czerwienią.
  - Zakończenia rund jako chipy statusów; wiersz „Wygrana” granatem.
  - Lokalny komponent `Karta` w `Statystyki.tsx` przemianowany na `KartaStatystyk`.
- 07.12.2026: WYNIKI zaakceptowane. Właściciel usunął restyling Ustawień z W4 i z planu – ekran
  zostaje w starym wyglądzie, razem z jego stylami w `index.css` i tokenami „tymczasowymi”
  w `tokeny.css`. W4 zakończony; następny W5 (w nowym czacie).
- 07.12.2026 (W5, 0.10.8):
  - Ikona powstaje skryptem (`npm run logo` → `public/favicon.svg`, potem `npm run ikony`): ta sama
    litera R i rewers co w logo, ten sam kafelek wzoru co na tle.
  - Wzór kart w ikonie ma pełne krycie – przy 180 px słabszy był niewidoczny.
  - Jedna grafika dla zwykłej ikony i maskable (litera mieści się w bezpiecznym kole), bez
    dodatkowych marginesów generatora.
  - `theme-color` i `background_color` czytane z `--tlo-brzeg`; `black-translucent` już był.
- 07.12.2026: W5 zaakceptowany, **etap 4W zamknięty (0.11.0)**. Podsumowanie założeń: krój
  wyświetlacza Roboto Condensed 800, treść czcionką systemową; logo i ikona z liter obrysowanych
  ze wzoru; jeden motyw; Ustawienia w starym wyglądzie; odstępstwa w rozdz. 9. Następny krok: 4d.
- 07.12.2026 (porządki, 0.12.3): restyling Ustawień przeniesiony poza 4W, do etapu 8.

## 9. Świadome odstępstwa od specyfikacji wyglądu

Obowiązuje stan z kodu; powody w dzienniku decyzji (rozdz. 8).

| Temat | Specyfikacja | W aplikacji |
|---|---|---|
| Krycie wzoru kart na tle | 15–20% | 60% (`--tlo-wzor-krycie`) |
| Marginesy boczne | `clamp(16px, 8vw, 40px)` | w widokach z danymi 16 px; ze specyfikacji tylko ekran główny |
| Logo | krój (Anton / Archivo Black) zamieniony na ścieżki | ścieżki obrysowane wprost ze wzoru |
| Błąd formularza | komunikat pod polem | w „Nowej grze” jedna lista błędów nad przyciskiem |
| Ustawienia | nagłówek podstrony, karty, hierarchia przycisków | od 0.20.0 kolory i ramki jak w reszcie aplikacji; układ sprzed etapu 4W (własny nagłówek z „Wróć”, bez kart) |
| Karty, przyciski, pola | do 0.19.x: białe z zielonym tekstem | od 0.20.0 przezroczyste, biała ramka 1 px, biały tekst; złoty zamiast granatu, jasna czerwień zamiast czerwieni (specyfikacja zaktualizowana; wcześniejsze wpisy dziennika opisują stary wygląd) |
| Import pliku | przycisk-pigułka | dodatkowy komponent `PrzyciskPliku` |
| Zębatka | ok. 28 px | ikona 32 px (strefa dotyku 48 px) |

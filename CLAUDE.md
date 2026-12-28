# CLAUDE.md – Remik App

## O projekcie

PWA do zapisywania wyników i statystyk gry w remika, używana na iPhonie z ekranu początkowego.
Projekt hobbystyczny. Właściciel zna podstawy programowania, pracuje na Windows i uczy się.

## Sposób pracy

- Odpowiadaj po polsku.
- Pracuj małymi krokami.
- Przy każdej zmianie wyjaśniaj CO robisz, JAK i DLACZEGO.
- Przy niejasnościach pytaj, zamiast zgadywać.
- Po każdym kroku: build bez błędów, testy przechodzą; po publikacji podaj listę, **co sprawdzić na
  iPhonie**. Następny krok dopiero po „OK” właściciela.
- Zmiany wyglądu sprawdzaj na zrzutach z przeglądarki wbudowanej: 390×844 i 375×667 (iPhone SE).
  Zrzutów nie commituj; strefy bezpieczne da się sprawdzić tylko na iPhonie.

## Architektura

- PWA: Vite + React + TypeScript (decyzja z etapu 1).
- Hosting: GitHub Pages.
- Źródło prawdy: Google Sheets + API w Apps Script (JSON).
- Na telefonie: IndexedDB – kopia robocza i kolejka offline.

## Stos technologiczny

- Vite 8, React 19, TypeScript 7, lint: oxlint.
- PWA: `vite-plugin-pwa` (Workbox), `registerType: 'autoUpdate'` – service worker
  cache'uje wszystkie pliki (offline) i sam podmienia aplikację na nową wersję.
- Ikony: `public/favicon.svg` tworzy `npm run logo` (nie edytujemy ręcznie); z niego PNG (w tym
  `apple-touch-icon-180x180.png`) i `favicon.ico` generuje `npm run ikony` wg `pwa-assets.config.ts`.
  Wygenerowane pliki są w repo.
- Wersja na ekranie: stopka ekranu głównego `v0.10.2 · 07.12.2026` (`version` z `package.json` + data
  builda); skrót commita w stopce Ustawień (stałe `__APP_VERSION__`, `__APP_COMMIT__`, `__BUILD_DATE__`
  z `define` w `vite.config.ts`).
- `base: '/remik-app/'` – ścieżka strony na GitHub Pages.
- Czcionka wyświetlacza: `@fontsource/roboto-condensed` (800, latin + latin-ext), w pamięci offline
  dzięki `woff2` w `workbox.globPatterns`.
- Dane w telefonie: `idb` (IndexedDB). Tylko do narzędzi: `exceljs` (odczyt xlsx w skrypcie
  importu), `vitest` (testy, konfiguracja w `vitest.config.ts`).
- Skrypty w `scripts/` to TypeScript uruchamiany wprost przez Node (bez kompilacji) –
  bez `enum` i innej składni wymagającej kompilacji; importy z rozszerzeniem `.ts`.
- `npm audit` zgłasza ostrzeżenia (moderate) w `glob`/`minimatch`/`uuid` z `workbox-build`
  i `exceljs` – tylko narzędzia, nie trafiają do aplikacji (`npm audit --omit=dev` = 0). Nie używać `npm audit fix --force`
  (cofa `vite-plugin-pwa` do starej wersji).

## Struktura plików

- `src/` – kod aplikacji (`main.tsx` start, `App.tsx` przełącznik widoków i dane, `index.css` tylko style
  bazowe: reset, tło, h1/h2).
- `src/EkranGlowny.tsx` – ekran główny (zębatka, logo, NOWA GRA / WRÓĆ DO GRY, WYNIKI, HISTORIA, stopka;
  logika: `src/model/graDoPowrotu.ts`, `src/sync/stopka.ts`).
- `src/Historia.tsx` – lista gier, filtr grupy, „Aktualizuj” (pobranie z arkusza) i import.
- `src/wyglad/` – tokeny, czcionki, tło i komponenty wspólne (patrz „Wygląd”; w tym `PasekPowrotu`).
- `src/lab/` + `scripts/lab-*.ts` – Laboratorium wyglądu (etap 8L, patrz „Wygląd”); tylko `npm run lab`, poza buildem.
- `src/model/` – typy i czysta logika wspólna dla aplikacji i skryptu (reguły gry, sumy,
  miejsca, ID, scalanie importu, lista gier, zakładanie gry, wpis rundy) + testy `*.test.ts`.
- `src/model/statystyki/` – silnik statystyk bez Reacta (`zbiorGier.ts`: gry do statystyk i filtr,
  `silnik.ts`: `policzStatystyki`, `skrot.ts`: remis „+N”, `forma.ts`: forma z 3 gier i trend, `rozdawanie.ts`: „gdy rozdawał”, `comeback.ts`: comebacki, `pojedynki.ts`: bilans każdy z każdym, `pulpit.ts`: dane kafelków pulpitu i karty „Tempo gry”, `zakres.ts`: chipy grup, linia o zbiorze i losowanie ciekawostki, `rekordyGier.ts`: rekordy jednej gry (w tym długość), `ogolne.ts`: rekordy, skrajności i passy zakładki OGÓLNE, `lokale.ts`: lokale filtra „Miejsce”, `opisy.ts`: opisy statystyk i wyróżnienia, `karty.ts`: teksty o graczu,
  `tabela.ts`: tabela porównawcza, `daneTestowe.ts`: fikcyjne gry do testów; kreator – etap 6: `definicja.ts`: typy, walidator, odczyt z `meta`,
  podpowiedź kierunku, `definicje.ts`: `policzDefinicje`, `kreator.ts`: szkic formularza, dopasowanie pól, niedostępne opcje, teksty podglądu).
- `src/model/czasGry.ts` – czas gry i rund (`czasyGry`, `formatCzasu`, `zapisyRund`), czysta logika etapu 4i; `src/model/statystyki/czasy.ts` –
  rekordy najdłuższej/najkrótszej gry i rundy oraz średnia i mediana dla zbioru gier (`czasyZbioru`); `przygotujGry` dodaje do gry
  `czasGry`, a do rundy `czas`.
- `src/model/uzupelnienieZakonczono.ts` + `src/db/uzupelnienie.ts` – jednorazowe uzupełnienie `gry.zakonczono` w grach zakończonych
  przed 4i (etap 4i; uruchamiane w `src/sync/synchronizacja.ts`: przy starcie i po pobraniu z arkusza).
- `src/model/punktyKart.ts` – punkty karne z listy kart: suma, dopłata od 13 kart, duplikaty i poprawianie
  listy (etap 4K).
- `src/KartyZeZdjecia.tsx` – okno „Karty do poprawy” nad ekranem gry; `src/zdjecie.ts` – zmniejszanie
  zdjęcia; `src/useInternet.ts` – czy jest sieć (przycisk 📷).
- `src/Statystyki.tsx` – ekran „Wyniki” (chipy grup, pigułka „Miejsce”, przełączanie podekranów; domyślna
  grupa = grupa ostatniej gry); `src/Pulpit.tsx` – ranking z formą, kafelki, linki; `src/TabelaGraczy.tsx` –
  ekran Porównanie; `src/KartaGracza.tsx` – Karta gracza;
  `src/Kreator.tsx` – Kreator statystyk (podekran WYNIKÓW, etap 6); `src/ListaRywali.tsx` – bilans z rywalami (Karta gracza); `src/SzczegolyStatystyki.tsx` – okno szczegółów
  rekordu, passy i gier na pozycji (wspólne dla obu); `src/KropkiFormy.tsx` – kropki formy; `src/Ogolne.tsx` – ekran Rekordy i passy.
- `src/NowaGra.tsx` – ekran zakładania gry: przełącznik GRUPA | PARTYJKA (logika: `src/model/nowaGra.ts` dla grupy,
  `src/model/nowaPartyjka.ts` dla partyjki – nowa albo kontynuowana, znajomi wpisywani imieniem; tryb GRUPA nie oferuje
  znajomych z partyjek).
- `src/model/partyjka.ts` – etap 5: rodzaj grupy (`typGrupy`, `grupyStale`, `partyjki`), `graczeDoWyboru`, domyślna grupa stała,
  tryb startowy, nazwa partyjki (testy `partyjka.test.ts`, regresja statystyk `statystyki/partyjkaStatystyki.test.ts`).
- `src/model/nowaGrupa.ts` – „+ Nowa grupa stała” (walidacja, budowa rekordów, testy `nowaGrupa.test.ts`).
- `src/model/udostepnij.ts` (tekst wyniku gry i partyjki, ranking łączny, testy) + `src/udostepnij.ts` (Web Share, a bez niego
  schowek) + `src/PrzyciskUdostepnij.tsx` – „Udostępnij wynik” na zakończonej grze partyjki i na pulpicie WYNIKI przy wybranej partyjce.
- `src/EkranGry.tsx` – ekran gry: wpis i poprawka rundy, cofnięcie, koniec / wznowienie, usunięcie
  (logika: `src/model/wpisRundy.ts`, `src/model/zmianyGry.ts`).
- `src/Ustawienia.tsx` – ekran ustawień (adres API, klucz, „Sprawdź połączenie”).
- `src/db/baza.ts` – IndexedDB (otwarcie bazy, wczytanie importu, odczyt danych, `meta`).
- `src/sync/` – komunikacja z API: `api.ts` (zapytania, ocena odpowiedzi, zegar), `wysylka.ts`
  (czysta logika wysyłania kolejki, testowana), `konwersja.ts` (teksty z arkusza → typy, walidacja),
  `pobieranie.ts` (odczyt odpowiedzi `pobierz`), `czyszczenie.ts` (słowo USUŃ),
  `synchronizacja.ts` (kiedy wysyłać/pobierać, stan paska), `useStanSynchronizacji.ts` (hook),
  `przyklady-testowe.ts` (fikcyjne rekordy do testów).
  `src/PasekStanu.tsx` – pasek stanu, `src/StrefaRyzyka.tsx` – „Wyczyść dane”.
- `apps-script/` – kod API do wklejenia w edytor Apps Script (`remik-api.gs`), jego test na atrapie
  arkusza (`remik-api.test.ts`) i instrukcja wdrożenia (`README.md`). Bez adresu i klucza.
  `remik-kopie.gs` – codzienna kopia arkusza (osobny projekt Apps Script, test `remik-kopie.test.ts`).
- `scripts/` – import historii: `import-historii.ts` (odczyt xlsx, zapis), `import-logika.ts`
  (budowa rekordów, testowana na fikcyjnych wierszach), `import-config.example.json`.
  `test-karty.ts` – próba odczytu kart na arkuszu TEST (adres i klucz w
  `C:\Projekty\remik-dane\test-api.json`); wypisuje karty, sumę, tokeny i koszt.
  `generuj-logo.ts` – tworzy `src/wyglad/logo.svg` i `public/favicon.svg` (`npm run logo`; tych SVG nie
  edytujemy ręcznie). `token.ts` – odczyt koloru z `tokeny.css` dla skryptu i plików konfiguracji.
- `public/` – pliki kopiowane bez zmian (ikony, favicon).
- `vite.config.ts` – build, `base`, manifest i service worker.
- `.github/workflows/deploy.yml` – publikacja na GitHub Pages.
- `docs/` – dokumentacja projektowa (`model-danych.md`, `synchronizacja.md`, `statystyki.md`) i lista kontrolna
  pełnego testu (`test-3.7.md`).
- `docs/etap-8l.md` – etap 8L (Laboratorium wyglądu): decyzje, jak uruchomić, dziennik;
  `docs/design/prosby-ukladu.md` – prośby o zmiany układu dopisywane przyciskiem „Notatka do elementu” (powstaje przy pierwszej).
- `docs/etap-4w.md` – etap 4W: pełne polecenie, ustalenia, kroki W1–W5, postęp i dziennik decyzji.
- `docs/partyjka.md` – etap 5 PARTYJKA: plan kroków, decyzje, pliki, co sprawdzić na iPhonie.
- `docs/kreator.md` – etap 6 Kreator statystyk: decyzje, format definicji (JSON), filtry, passy, grupowanie, kroki 6-1…6-5,
  tabela „wbudowane a kreator”, pytania otwarte.
- `docs/etap-4k.md` – etap 4K (punkty ze zdjęcia kart): zasady, przepływ, decyzje i kroki.
- `docs/design/` – materiały do etapu 4W (nowy wygląd): `specyfikacja_wizualna.md`
  i wzór ekranu głównego `wzor-ekran-glowny.jpeg`.

## Wygląd

- Specyfikacja: [`docs/design/specyfikacja_wizualna.md`](docs/design/specyfikacja_wizualna.md); jeden motyw.
- **Zasada (od 0.20.0):** elementy (karty, tabele, przyciski, przełączniki, pigułki, pola) mają **przezroczyste tło, białą ramkę 1 px
  i biały tekst**, bez cieni i bez białych teł (tokeny `--element-…`). Wybrane = `--wybrane` (biel 25%), wciśnięte = `--wcisniete`.
  Złoty `--lider` = 1. miejsce, „lepiej”, wygrana runda; jasna czerwień `--ostatni` = ostatni, „gorzej”, błędy, akcje niebezpieczne.
  Tło kryjące (`--kryjace-…`) tylko tam, gdzie pod spodem przesuwa się treść: okna, Porównanie, Podsumowanie, Przebieg gry.
  `--czerwien` i `--granat` służą już tylko logo i ikonie. Wartości `kolor="granat"` / `"zielen"` w `Chip` to dawne nazwy (oba = biel).
- Kolory i czcionki tylko jako zmienne w `src/wyglad/tokeny.css`; style komponentów: `komponenty.css` (klasy `w-`).
- Komponenty wspólne w `src/wyglad/`: `Ekran` (tło + strefy bezpieczne), `NaglowekPodstrony`,
  `Przycisk` / `PrzyciskPliku`, `Karta`, `Chip`, `ChipStatusu`, `ChipyWyboru`, `PrzelacznikSegmentowy`,
  `PigulkaWyboru` (pigułka z listą rozwijaną), `Okno` (szczegóły nad ekranem). Opcje `ChipyWyboru` i `PrzelacznikSegmentowy` mogą być
  `wylaczona` (wyszarzone).
- Nowe ekrany tylko z komponentów wspólnych, bez kolorów na sztywno.
- **Ustawienia** (klasy `w-us-…`: Ustawienia, Pasek stanu, Strefa ryzyka; sekcja w `komponenty.css`) od 0.20.0 mają kolory i ramki
  jak reszta aplikacji (zastępuje to decyzję o starym wyglądzie do etapu 7); układ i tła komunikatów (`--panel`, `--zloty-tlo`,
  `--alarm-tlo`) bez zmian. `index.css` ma tylko style bazowe (reset, tło, `h1`/`h2`) – nic tam nie dodajemy.
- Rozmiary tekstu, odstępy, wysokości i zaokrąglenia powtarzane w wielu klasach to tokeny w `tokeny.css`
  (`--rozmiar-…`, `--odstep…`, `--wysokosc-…`, `--promien-…`); nowy token trzeba opisać w `src/lab/tokenyMeta.ts` (pilnuje tego test).
- Każdy ekran ma klasę na korzeniu (`w-start`, `w-ekran-historia`, `-nowa-gra`, `-gra`, `-wyniki`, `-ustawienia`) – na niej opiera
  się zakres „tylko na tym ekranie” w Laboratorium. Nowy ekran dostaje taką klasę w `<Ekran klasa="…">`.
- Manifest i `index.html` (`%KOLOR_PWA%`) dostają kolor `--tlo-brzeg` z tokenów podczas builda. Logo i ikona to pliki
  generowane z kolorów tokenów: po zmianie `czerwien`, `granat`, `bialy`, `tlo-*` uruchom `npm run logo` i `npm run ikony`.
- **Laboratorium wyglądu (etap 8L):** `npm run lab` (to `vite --host`), adres `http://localhost:5173/remik-app/#lab`
  (z iPhone'a: adres `Network` z terminala + `#lab`; Windows pyta o zaporę dla Node.js – „Sieci prywatne”). Działa tylko lokalnie
  (kod pod `import.meta.env.DEV`, nie trafia do buildu) i **wyłącznie na fikcyjnych danych** (`src/lab/daneLab.ts`, baza w pamięci,
  synchronizacja wyłączona, żadnych prawdziwych danych). Trzy zakładki: **Ekrany** (29+ scenariuszy w ramkach telefonu, lista w
  `src/lab/scenariusze.ts`), **Tokeny** (zapis do `tokeny.css`), **Inspektor** (wskazanie elementu, edycja klasy `w-…` „wszędzie”
  albo „tylko na tym ekranie”, zapis do `komponenty.css`; „Notatka do elementu” dla zmian struktury). Zapis tylko z `localhost`,
  zawsze z listą zmian; cofanie = `git checkout`. Kolory w inspektorze tylko z tokenów. Szczegóły: [`docs/etap-8l.md`](docs/etap-8l.md).
- Świadome odstępstwa od specyfikacji: [`docs/etap-4w.md`](docs/etap-4w.md), rozdz. 9.
- Widoki przełącza `widok` w `App.tsx` – przed zmianą nawigacji pytaj.
- **Pasek WRÓĆ DO GRY** (`src/wyglad/PasekPowrotu.tsx`, 0.18.1): przyklejony na dole każdego ekranu, gdy trwa gra; ukryty
  tylko na `start` i `gra` (lista `WIDOKI_BEZ_PASKA` w `src/model/graDoPowrotu.ts`) – **nowy ekran domyślnie ma pasek**.
  Sterowany z `App.tsx`; grę wybiera ta sama funkcja co przycisk na starcie (`graDoPowrotu`, przez `graDlaPaska`). Odstęp na dole
  ekranów daje klasa `ma-pasek-powrotu` na `<body>` (CSS w `komponenty.css`); przy wpisywaniu (focus w polu) pasek znika.
  Wstecz z gry wraca na widok, z którego kliknięto; stan Wyników (podekran, grupy, miejsce, gracz) pamięta `App.tsx`
  (`StanWynikow` w `zakres.ts`), więc wraca ten sam podekran z tymi samymi filtrami. Nowy ekran z własnym stanem lokalnym
  odtworzy się od początku – jeśli ma wracać dokładnie, podnieś jego stan do `App.tsx` jak Wyniki.
  Wygląd (0.18.5): pasek przezroczysty, przycisk w wariancie `drugorzedny` (jak „Porównanie graczy”) z wypełnieniem
  `--pasek-powrotu-tlo` i ramką 6 px `--pasek-powrotu-ramka`. Laboratorium
  odtwarza pasek (`RamkaEkranu.tsx`), scenariusze „Pasek WRÓĆ DO GRY” w `scenariusze.ts`.
- **WRÓĆ DO GRY** zastępuje NOWĄ GRĘ, gdy jest gra w toku: otwiera tę z najnowszym `gra.zmieniono`
  (ostatnio założoną lub wznowioną), pomijając gry, których ekranu nie da się otworzyć. Pozostałe gry
  w toku są w HISTORII. Wstecz z gry wraca tam, skąd ją otwarto (ekran główny albo HISTORIA).
- Stany synchronizacji w stopce ekranu głównego i ich pierwszeństwo: `docs/etap-4w.md`, rozdz. 3.

## Komendy

| Komenda | Co robi |
|---|---|
| `npm install` | instaluje zależności (raz, po sklonowaniu) |
| `npm run dev` | serwer deweloperski z podglądem na żywo |
| `npm run build` | sprawdzenie typów + build produkcyjny do `dist/` |
| `npm run preview` | podgląd zbudowanej wersji (z service workerem) |
| `npm run lint` | oxlint |
| `npm run ikony` | regeneruje ikony PNG i `favicon.ico` po zmianie `public/favicon.svg` |
| `npm run logo` | regeneruje `logo.svg` i `favicon.svg` (po zmianie skryptu, wzoru tła lub kolorów) |
| `npm test` | testy (vitest) |
| `npm run test-karty -- "zdjecie.jpg"` | wysyła zdjęcie kart na arkusz TEST i pokazuje wynik oraz koszt |
| `npm run import` | import historii z Excela → `C:\Projekty\remik-dane\` (konfiguracja: `import-config.json` tamże) |

## Publikacja

- Workflow `.github/workflows/deploy.yml`: każdy push na `main` → `npm ci` → `npm run build`
  → publikacja `dist/` na GitHub Pages (można też uruchomić ręcznie z zakładki Actions).
- W repo na GitHubie: Settings → Pages → Source: **GitHub Actions** (ustawione).
- Push na `main` = publikacja dla wszystkich – commit i push tylko po pokazaniu listy zmian
  i zgodzie właściciela. Git commituje z adresu noreply GitHuba (już skonfigurowane).
- Service workera (offline) nie da się sprawdzić w przeglądarce wbudowanej w Claude –
  testować na iPhonie (tryb samolotowy) po publikacji.
- Adres: `https://jurkiewicztomas-dot.github.io/remik-app/`.
- Na iPhonie: Safari → Udostępnij → „Do ekranu początkowego”. Nowa wersja wczytuje się
  po ponownym otwarciu aplikacji (czasem trzeba ją zamknąć i otworzyć drugi raz).
- Numeracja wersji (`version` w `package.json`): numer kontynuuje obecny i nigdy się nie cofa.
  Ostatnia liczba +1 przy każdym pushu ze zmianą widoczną dla użytkownika, środkowa przy
  zakończeniu większego kroku.

## Model danych (format długi)

Pełny projekt: [`docs/model-danych.md`](docs/model-danych.md) (typy TS, IndexedDB, import).

| Tabela | Pola |
|---|---|
| `grupy` | id, nazwa, progi (zakresy punktów statusów), typ (`stala` \| `partyjka`; od etapu 5, brak = `stala`) |
| `gracze` | id, imię |
| `grupa_gracze` | grupa, gracz, kolejność (wyświetlania) |
| `lokalizacje` | id, nazwa – wspólny słownik dla wszystkich grup |
| `gry` | id, grupa, data, lokalizacja, status (w toku / zakończona), zakonczono (czas zakończenia; od 4i, może być puste) |
| `gra_gracze` | gra, gracz, miejsce przy stole (null w historii) |
| `rundy_wyniki` | gra, nr rundy, gracz, punkty, status, czy rozdawał, czy wylosował Jokera (oba null w historii) |

Każdy rekord ma też: `utworzono`, `zmieniono` (ISO UTC, przy konflikcie wygrywa nowszy), `usunieto`.

Zasady:

- Sumy, miejsca i składy liczone z rund / `gra_gracze` – nigdy nie przechowywane.
- Wiele grup od początku. **Grupa** = paczka organizująca grę (lista graczy, progi);
  **skład** = faktyczni gracze gry (bywa inny niż grupa). Do gry można dodać dowolnego gracza.
- ID: losowe z przedrostkiem (`gr_`, `gc_`, `lk_`, `ga_`); tabele łączące mają ID złożone
  (`grupaId:graczId`, `graId:graczId`, `graId:nrRundy:graczId`). ID nie może być datą.
- Brak twardego usuwania (`usunieto: true`).
- Data gry: tekst `RRRR-MM-DD` (data lokalna). Wiele gier jednego dnia – sortowane po `utworzono`.
- Ten sam człowiek = jeden rekord `gracze`, nawet gdy gra w kilku grupach.
- Statystyki: globalnie (po `graczId`) oraz w widokach grupy i miejsca.
  Remis w miejscach: ranking „1, 1, 3, 4”. Wygrana runda = win albo super win.

## Import historii (etap 2)

- Źródło: stare pliki Excel (arkusze `BAZA_RUND`, `BAZA_GIER`) w `C:\Projekty\remik-dane\` – tylko do odczytu.
- Skrypt `scripts/import-historii.ts` (`npm run import`) → `remik-import.json` (z polem `wersja`) + raport
  niezgodności. Wyniki i konfiguracja z prawdziwymi imionami leżą **poza repo**, w `C:\Projekty\remik-dane\`.
- Rundy są źródłem prawdy; `BAZA_GIER` tylko do raportu niezgodności i jako źródło lokalizacji.
- Jeden plik Excel = jedna grupa; te same osoby z różnych plików scalane w jednego gracza
  (mapowanie w lokalnej konfiguracji). Lokalizacje o tej samej nazwie scalane w jedną.
- ID z importu są deterministyczne (skrót klucza źródłowego) – ponowny import nie dubluje danych.
  Aplikacja wczytuje plik „wstaw albo nadpisz po `id`” i odrzuca nieznaną `wersja`;
  rekord z pliku nadpisuje lokalny tylko, gdy jego `zmieniono` nie jest starsze.
- Historia: `miejscePrzyStole`, `rozdawal` i `joker` = null (nieznane), gry mają status `zakonczona`.
- Błędy w historii poprawiamy w `import-config.json` (np. `scalGry` – gra zapisana jako dwie),
  nie w Excelu. Usunięte gry trafiają do importu jako `usunieto: true` z czasem poprawki,
  więc po ponownym wczytaniu znikają też z telefonu. Opis: `docs/model-danych.md`, rozdz. 9.
- Stare pliki (Excel, arkusze Google) zostają bez zmian jako archiwum. Miejsca policzone z rund
  mogą się nieznacznie różnić od dawnego arkusza statystyk (brał je z `BAZA_GIER`) – to zamierzone.

## Synchronizacja (etap 3)

Pełny projekt: [`docs/synchronizacja.md`](docs/synchronizacja.md).

- Źródło prawdy: Arkusz Google + Apps Script. Każdy zapis w aplikacji = IndexedDB + wpis
  w `kolejka` w jednej transakcji; wpis znika dopiero po potwierdzeniu serwera.
- API: tylko `doPost`, `Content-Type: text/plain` (CORS). Zapytanie
  `{wersja:1, klucz, urzadzenie, akcja, dane}`, odpowiedź `{ok, ...}` lub `{ok:false, blad}`.
  `urzadzenie` = losowe ID telefonu (`ur_…`) w `meta`.
- Akcje: `ping` (nazwa arkusza, czas serwera), `zapisz` (`[{seq, tabela, rekord}]`, upsert po
  `id` gdy `zmieniono` nie jest starsze, LockService – brak blokady → `ok:false`, paczki po 500,
  wynik dla **każdego** `seq`: `przyjety` | `starszy` | `odrzucony` + `powod`),
  `pobierz` (wszystko, też `usunieto`), `karty` (zdjęcie → lista kart, etap 4K).
- Aplikacja: sukces tylko przy poprawnym JSON z `ok:true` i wyniku dla każdego wysłanego `seq`.
  HTML, logowanie, limit, brak wyniku = błąd, kolejka bez zmian. `przyjety`/`starszy` → usuń
  wpis **po `seq`** (nigdy po `rekordId`, nigdy całej kolejki); `odrzucony` → zostaje z błędem,
  nie blokuje innych.
- Zegar: serwer odrzuca `zmieniono` > jego zegar + 5 min; aplikacja pokazuje nazwę arkusza
  i ostrzega przy różnicy zegarów > 2 min.
- Arkusz: zakładka na tabelę, wiersz 1 = nazwy pól, kolumny po nazwie nagłówka (nieznane pole
  → nowa kolumna), całe kolumny jako tekst, progi jako JSON. Nigdy `clear()`; zmienione wiersze
  nadpisywane w miejscu, nowe dopisywane jednym `setValues`; `flush()` przed odpowiedzią.
  Zakładka `_dziennik` tylko do dopisywania (czas, urzadzenie, tabela, id, zmieniono, wynik, rekord).
- Klucz: losowy, generowany w skrypcie (`przygotuj()`), w Script Properties. Adres API i klucz
  wpisywane w aplikacji (`meta`), **nigdy w repo**.
- Telefon: `navigator.storage.persist()`; pasek stanu w Ustawieniach (arkusz, „czeka: N”, wiek najstarszej
  zmiany, błędy), skrót w stopce ekranu głównego; „Wyczyść dane” najpierw synchronizuje, przy niepustej kolejce blokada –
  obejście tylko po wpisaniu USUŃ.
- Gra: usuwanie miękkie z potwierdzeniem; edycja rund tylko w grze w toku; cofnąć można
  tylko ostatnią rundę; zakończoną grę można wznowić tylko do 24 h od jej założenia (`utworzono`).
  Gier z historii aplikacja nie usuwa (poprawki w `import-config.json`).
- Najpierw arkusz testowy; przed przejściem na właściwy czyścimy dane w telefonie. Od 3.7 telefon
  działa na arkuszu **„Remik”**; „Remik TEST” zostaje do testów z komputera (`npm run dev`).
  W 3.7: świeży eksport starych arkuszy, codzienna kopia arkusza na Drive (30 ostatnich),
  test „nowego telefonu” (usunięcie ikony i ponowne dodanie). Przejście: `apps-script/README.md`, sekcja H;
  gry z arkusza testowego nie przechodzą do właściwego (wszystkie są testowe – potwierdzone).
- Kopie zapasowe: **osobny** projekt Apps Script „Remik Kopie” (`remik-kopie.gs`, bez wdrożenia), bo
  kopiowanie wymaga uprawnienia do całego Dysku – API (dostęp „Każdy”) zostaje przy `@OnlyCurrentDoc`.
  ID arkusza (`ID_ARKUSZA`) i folderu tylko we właściwościach skryptu. Stare kopie → kosz, nie trwałe usunięcie.
- Kroki: 3.1 API ping + ustawienia; 3.2 wysyłanie i kolejka + historia (+ testy: edycja w trakcie
  wysyłania, HTML = błąd, brak wyniku dla `seq`, odrzucony nie blokuje); 3.3 pobieranie i pierwsze
  uruchomienie; 3.4 nowa gra; 3.5 wpis rundy; 3.6 edycja/cofanie/koniec/usunięcie;
  3.7 test i właściwy arkusz.
- Zapis zmian z aplikacji TYLKO przez `zapiszRekordy` (`src/db/baza.ts`) – rekord + wpis kolejki
  w jednej transakcji; `wczytajImport` dopisuje do kolejki wszystko, co zapisał. Wpisy odrzucone
  przez serwer zostają z błędem i wracają po „Ponów błędne” (Ustawienia).
- Pobieranie (`pobierz`): wszystko, też `usunieto`; aplikacja zamienia teksty na typy
  (`src/sync/konwersja.ts`), wiersz niemożliwy do odczytania pomija i zgłasza. Scalanie: rekord
  z arkusza wchodzi, gdy lokalnego nie ma albo jest ŚCIŚLE nowszy; pobrane rekordy NIE trafiają do
  kolejki. Pobiera tylko pierwsze uruchomienie (telefon zupełnie pusty + wpisane adres i klucz)
  oraz przyciski „Pobierz z arkusza” (Ustawienia) i „Aktualizuj” (HISTORIA) – to to samo pobranie.
- „Wyczyść dane” (Ustawienia → Strefa ryzyka): najpierw wysyłka; niepusta kolejka = blokada,
  obejście po wpisaniu USUŃ; kasuje też adres API i klucz (zostaje ID urządzenia). Kolejka
  sprawdzana wewnątrz transakcji czyszczącej.
- Po zmianie kodu Apps Script trzeba wdrożyć **nową wersję tego samego wdrożenia**
  (adres się nie zmienia) – instrukcja w `apps-script/README.md`.

## Statystyki (etap 4)

Pełne definicje: [`docs/statystyki.md`](docs/statystyki.md). Projekt ekranu WYNIKI, wersja 2 (kroki 4P i 4h):
[`docs/wyniki.md`](docs/wyniki.md).

- **WYNIKI v2 (układ gotowy od 0.16.0):** pulpit (chipy grup z wielokrotnym wyborem, filtr „Miejsce”, ranking
  z formą, kafelki) i ekrany szczegółów: Karta gracza, Porównanie, Rekordy i passy. Od 0.20.1 ekranu Pojedynki
  nie ma (bilans z rywalami zostaje na Karcie), a nagłówek podekranu to GRACZ / PORÓWNANIE / REKORDY I PASSY.
  Chipy grup i „Miejsce” są na każdym
  podekranie. Podekran, zakres i miejsce to stan wewnątrz widoku `statystyki` – przełączanie widoków w `App.tsx` bez
  zmian.
- Kroki: 4P-1 silnik ✅ (bez zmian widocznych, wersja zostaje 0.15.0), 4P-2 Pulpit ✅ (0.15.1), 4P-3 Porównanie
  oraz Rekordy i passy ✅ (0.15.2), 4P-4 Karta gracza ✅ (0.16.0, 4P zamknięte), potem 4h ✅ (0.17.0). Każdy krok
  zlecany osobno, po „OK” właściciela.
- Decyzje z 07.12.2026 o v2 (`docs/wyniki.md`, rozdz. 10):
  - D1: pulpit + 4 ekrany szczegółów zamiast zakładek; OGÓLNE znika;
  - D2: jeden pasek chipów grup, wielokrotny wybór (dwa zaznaczone = wszystkie), min. jeden, domyślnie grupa
    ostatniej gry;
  - D3: MIEJSCE = filtr całego ekranu; przy filtrze lokalu passy ukryte;
  - D4: ranking: średnia na rundę, suma, forma (kropki z 3 gier); trend po ustaleniu N;
  - D5: 3 stałe kafelki + 1 losowa ciekawostka;
  - D6: Karta gracza z pozycją przy statystyce i ‹ ›;
  - D7: Porównanie zwinięte poza Podsumowaniem; 8 par → Liderzy;
  - D8: najpierw układ (4P), potem 4h.
- **Układ w kodzie dziś (0.17.0):** pulpit, Karta gracza (wiersz rankingu lub imię w Porównaniu), Porównanie (dawna tabela GRACZ: wiersze to statystyki, kolumny
  to gracze; na starcie otwarte tylko Podsumowanie) i Rekordy i passy (dawne OGÓLNE; sekcje Rekordy, Liderzy,
  Najdłuższe passy). Niżej nazwy zakładek w opisach 4d–4g
  to układ z 0.15.0.
- 4h-1 (silnik, bez zmian widocznych, 0.16.0): średnia pozycja, trend (5 ostatnich gier gracza wobec
  wszystkich, od 8 gier; „=” przy równości), regularność (neutralna), „gdy rozdawał”, comeback (pełny remis
  w połowie się nie liczy), najdłuższa i najkrótsza gra, super win / win w formie.
  Definicje: `docs/statystyki.md`, rozdz. 6. Sprawdzony na iPhonie.
- 4h-2 (0.16.1): sekcje Forma i Przy stole (dawna Joker) w Porównaniu i Karcie, trend ▲▼ w rankingu pulpitu,
  najdłuższa i najkrótsza gra oraz comebacki w Rekordach i passach.
- 4h-3 (0.17.0): ekran Pojedynki (wybrany gracz i bilans „wyżej : niżej” z każdym rywalem) i ta sama lista na
  Karcie gracza. Remisy osobno; poniżej 5 wspólnych gier szaro na końcu (`docs/statystyki.md`, rozdz. 6).
- Jeden silnik `policzStatystyki(gry)` w `src/model/statystyki/silnik.ts` (bez Reacta – baza pod kreator
  w etapie 6). Widoki różnią się TYLKO zbiorem gier: `filtrujGry(przygotujGry(dane), filtr)`
  – od 4P-1 filtr to `{ grupaIds?, lokalizacjaId? }` (brak `grupaIds` = wszystkie, pusta lista = brak gier); od 6-1 także `lokalizacjaIds`
  i `okres` (używa ich tylko kreator).
- Definicje w skrócie: liczą się tylko gry zakończone i nieusunięte rundy; gry gracza = gry, w których jest
  w `gra_gracze`, rundy = jego wiersze `rundy_wyniki`; pozycja w rankingu = średnia na rundę rosnąco, remis
  1, 1, 3, 4 (we wszystkich widokach); cztery udziały sposobów = 100%, „wygrana” (super win + win) osobno;
  maksima (i najniższa suma w grze) z datą i miejscem, remis → najnowszy; Joker tylko z rund, gdzie `joker` ≠ null.
- 4e (0.13.0): zakładka MIEJSCE = chipy lokali (wg liczby gier, domyślnie lokal najnowszej gry), nagłówek
  (gry, rundy, okres) i ta sama tabela co GRACZ. Sekcja „Pozycje w grach” (po Rekordach): 1. (więcej
  lepiej), 2. i 3. (neutralne), ostatnia (mniej lepiej); % od rozegranych gier gracza; pozycje jak
  w Podsumowaniu gry; w grach 2–3-osobowych ta sama gra liczy się też jako ostatnia (zamierzone); gracz
  bez rund w grze nie ma w niej pozycji (`docs/statystyki.md`, rozdz. 3).
- 4f (0.14.0): zakładka OGÓLNE (domyślna) = trzy karty rekordów (bez progu; każdy gracz raz, z najnowszym
  takim wynikiem) i osiem wierszy „najwięcej ▲ / najmniej ▼” (tylko porównywalni; `docs/statystyki.md`, rozdz. 3).
- Wcześniejsze decyzje z 07.12.2026 (rejestr: `docs/statystyki.md`, rozdz. 7; zasady liczenia obowiązują
  dalej, układ zakładek zastępuje v2):
  - zakładki OGÓLNE | GRACZ | MIEJSCE w Grupowe i Globalne (wcześniej Gracze i Miejsca);
  - każda statystyka liczona raz, z opisem i kierunkiem; GRACZ to tabela porównawcza, OGÓLNE to
    skrajności i rekordy, MIEJSCE to tabela z filtrem lokalu;
  - pozycja i kolejność kolumn według średniej na rundę (zamiast sumy);
  - w OGÓLNE najwięcej / najmniej według udziału w rundach gracza, z liczbą obok; Joker według % wylosowań;
  - próg porównań: 20% rund najaktywniejszego gracza;
  - remisy w OGÓLNE: wszyscy ex aequo, do 3 imion, potem „+N”;
  - „miejsce” = lokal, „pozycja” = lokata w grze lub rankingu;
  - w MIEJSCE nie ma przełącznika „wybrana grupa / wszystkie grupy”;
  - MIEJSCE ma sekcję pozycji w grach: 1., 2., 3. i ostatnia;
  - w OGÓLNE dochodzi rekord „najmniej punktów w jednej grze”;
  - z dawnego 4f usunięte „% rund zakończonych” i „najgorsza gra”; „wyniki w podziale na rok” → etap 6;
  - próg Jokera: co najmniej 1 losowanie i ≥20% losowań najczęściej losującego;
  - rekord „Najmniej pkt w grze” przeniesiony z 4f do 4d.
- 4g-1: passy rund i gier (OGÓLNE: „Najdłuższe passy”, GRACZ: sekcja „Passy”, w MIEJSCE ich nie ma) –
  chronologicznie przez granice gier, gra bez gracza nie przerywa, pozycje 1., 2., 3. i ostatnia,
  remis = wszyscy ex aequo. Passy stoją na końcu (0.14.2): w OGÓLNE pod „Najwięcej i najmniej”,
  w GRACZ pod sekcją „Joker”.
- 4g-2 (0.15.0): w „Rekordach” OGÓLNE sześć kart (`rekordyGier.ts`): największy % wygranych / wyjścia /
  bez wyjścia w grze (tylko gry od 5 rund) oraz największa i dwie najmniejsze różnice punktów w grze.
- Testy statystyk WYŁĄCZNIE na danych fikcyjnych (Gracz A–F, Grupa 1–2, Miejsce X–Y) z ręcznie policzonymi
  wynikami. Sprawdzenie na prawdziwych danych tylko skryptem poza repo; jego wyniki nie trafiają do repo.

## Reguły gry

- Mniej punktów = lepiej.
- Status wynika z punktów:
  - `-100` → super win,
  - `-50` → win,
  - `2–80` → wyjście,
  - `81–300` → bez wyjścia,
  - inne wartości → blokować.
- W każdej rundzie dokładnie jeden gracz ma win albo super win (oba = wygrana runda,
  różnią się sposobem wygrania i punktami).
- Progi statusów są **globalne** (decyzja z 16.12.2026): wartości domyślne powyżej (`DOMYSLNE_PROGI`), bez wyboru
  w aplikacji. Pole `grupy.progi` zostaje w modelu i arkuszu (każda grupa, także partyjka, ma kopię domyślnych),
  a kod gry czyta `grupa.progi`. Ekran zmiany progów – lista życzeń po 1.0.
- Status ustawia aplikacja na podstawie punktów – nie wybiera się go ręcznie.
- Poprawna runda: każdy gracz gry ma dokładnie jeden wynik (liczba całkowita), numery rund 1, 2, 3… bez luk.
- Rozdający: kolejność przy stole wpisywana **przy zakładaniu gry**, w kierunku rozdawania;
  miejsce 1 rozdaje w rundzie 1; w rundzie n rozdaje miejsce `((n - 1) mod liczba_graczy) + 1`.
  Na ekranie znaczek „R”, zapis w `rundy_wyniki.rozdawal`. Bez ręcznej zmiany rozdającego.
- Joker (od 0.8.0): przed rozdaniem gracz siedzący PRZED rozdającym (rozdaje miejsce 1 → ostatnie miejsce)
  losuje kartę; Joker zostaje u niego. Przy wpisie rundy przełącznik „Joker wylosowany”, zapis
  w `rundy_wyniki.joker` (true tylko u losującego; reszta false; null = nieznane – historia i rundy sprzed 0.8.0,
  `pobierzDane` zamienia brak pola na null). Losujący wyliczany z kolejności (`losujacyRundy`).
- Wpisywanie rundy: przyciski SUPER WIN / WIN przy graczach, reszcie wpisuje się punkty,
  „Zapisz” aktywne tylko dla poprawnej rundy.

## Liczenie punktów ze zdjęcia kart (etap 4K)

Zdjęcie wachlarza → lista kart → poprawka → suma w polu punktów gracza. Etap zakończony (0.18.0),
sprawdzony na iPhonie; opis: [`docs/etap-4k.md`](docs/etap-4k.md).

- Punkty kart: 2–10 wg figury, J / Q / K = 10, As = 11, Joker = 30.
- Co najmniej 13 kart na zatwierdzonej liście: suma = punkty z kart + 50.
- Status rundy wynika wyłącznie z liczby punktów (`statusZPunktow`) – przy statusie nic się nie dolicza.
- Sumę i dopłatę liczy **kod aplikacji**, nie model.
- Karta niepewna („?”) nie wlicza się do sumy, dopóki użytkownik jej nie poprawi; liczy się do 13 kart.
  Dopóki na liście jest karta „?”, ZATWIERDŹ jest zablokowane. „?” znika po zmianie figury, „Joker” albo
  „Dobrze”.
- Duplikaty (ta sama figura i kolor) tylko oznaczamy, nigdy nie usuwamy – w grze są powtarzające się
  karty. Dwa Jokery też są oznaczane; zwykła karta bez znanego koloru nie.
- Zdjęć nie zapisujemy (aplikacja, Apps Script, logi). Ręczne wpisywanie punktów zostaje i działa
  offline; przycisk 📷 jest nieaktywny bez sieci.
- Interfejs: 📷 przy polu punktów (nowa runda i poprawka) → telefon zmniejsza zdjęcie (dłuższy bok
  1600 px, JPEG) → okno (`Okno`, bez zmiany widoku w `App.tsx`; dotknięcie tła go nie zamyka). ZATWIERDŹ
  tylko wpisuje sumę do pola – rundę nadal zapisuje „Zapisz”.
- Apps Script, akcja `karty`: `claude-sonnet-5-5`, effort medium, prompt zatwierdzony przez właściciela
  (nie zmieniać bez uzgodnienia), **bez modelu zapasowego**, JPEG do 2 MB, limit **30 zdjęć dziennie**.
  Klucz Claude tylko we właściwości skryptu `ANTHROPIC_API_KEY`. Szczegóły: `docs/synchronizacja.md`,
  rozdz. 2; wdrożenie i próba: `apps-script/README.md`, sekcja I (najpierw arkusz TEST).

## Czas gry i czas rundy (etap 4i)

Definicje zatwierdzone przez właściciela. Statystyki i ekrany tylko je liczą – nie zapisują czasów w bazie.

- **Czas gry** = `gry.zakonczono` − `gry.utworzono`.
- **Czas rundy 1** = zapis rundy 1 − `gry.utworzono` (wlicza więc założenie gry i wybór graczy).
- **Czas rundy n ≥ 2** = zapis rundy n − zapis rundy n−1.
- **Zapis rundy** = `rundy_wyniki.utworzono` (najwcześniejszy z wierszy tej rundy). Poprawka rundy zostawia `utworzono`,
  więc poprawki rund i edycje gier nie zmieniają czasów. Cofnięta i wpisana od nowa runda ma to samo ID, ale nowe
  `utworzono` – liczy się nowy zapis.
- Przerwy w grze wliczają się do czasów (nic nie jest odejmowane ani odfiltrowywane).
- **Brak czasu = „—”, bez błędu:** gra z importu (brak kolejności przy stole – `utworzono` z importu nie jest czasem gry),
  brak któregoś z czasów (`zakonczono`, zapis rundy), czas ujemny (np. cofnięty zegar telefonu), zakończenie wcześniejsze niż
  ostatni zapis rundy. Gra w toku: czasy rund tak, czas gry „—”.
- Format: „1 h 24 min”, „7 min”, „< 1 min”, brak „—”; zaokrąglanie w dół do pełnych minut (< 1 min = poniżej 60 s), pełna
  godzina to „2 h”. Remisy w rekordach po dokładnych milisekundach (zasada remisów jak w `docs/statystyki.md`).

**Pole `gry.zakonczono`** (ISO UTC jak inne czasy; brak pola = `null`; kolumna w arkuszu `gry`, dokłada się sama):

- Ustawia je `zakonczGre` (`src/model/zmianyGry.ts`) razem ze `zmieniono` (ten sam czas, `czasZmiany`):
  - pierwsze zakończenie: „teraz”;
  - **wznowienie bez nowej rundy** (sama poprawka, samo cofnięcie): po ponownym zakończeniu zostaje **pierwsze** zakończenie;
  - **wznowienie z dopisaną rundą** (też cofnięta i wpisana od nowa – ma późniejsze `utworzono` niż `zakonczono`): liczy się
    **ostatnie** zakończenie.
- `wznowGre` nie czyści `zakonczono` (stąd reguła powyżej); `utworzono` gry nie zmienia się nigdy (okno 24 h na wznowienie
  liczy się od niego).
- **Backfill** (`zbudujUzupelnienieZakonczono`, idempotentny): zakończone gry z aplikacji bez `zakonczono` dostają
  `zakonczono = zmieniono` (poprzednie), a `zmieniono` jest podbijane, żeby inna kopia przyjęła zmianę przy pobraniu.
  **Ograniczenie:** to przybliżenie – gdy gra była kiedyś wznowiona tylko dla poprawki, zapisze się ostatnie, a nie pierwsze
  zakończenie (tego nie da się odtworzyć). Pomija gry w toku, usunięte i gry z importu.
- Baza IndexedDB zostaje w wersji 1 (pole opcjonalne, bez zmiany magazynów); podbicie wersji zablokowałoby starą wersję
  aplikacji (`VersionError`). Stare wiersze bez kolumny i stare wersje aplikacji działają dalej: `konwersja.ts` czyta pusty
  lub niepoprawny `zakonczono` jako `null`, a serwer przy rekordzie bez tego pola zostawia komórkę bez zmian.
  Stary klient, który zakończył lub wznowił grę, zostawia w arkuszu starą wartość – stąd odrzucanie zakończenia
  wcześniejszego niż zapis rundy („—”) do czasu następnego zakończenia w nowej wersji.
- Kroki: 4i-1 ✅ model, zapis `zakonczono`, backfill, API; 4i-2 ✅ silnik i testy (`czasGry.ts`, `statystyki/czasy.ts`); 4i-3 ✅ ekran gry (0.18.6: kolumna „Czas” w „Przebiegu gry” i wiersz „Czas gry” po zakończeniu);
  4i-4 ✅ Rekordy i passy (0.18.7: cztery karty „Najdłuższa/Najkrótsza gra/runda (czas)” obok istniejących „(rundy)”, rekordy surowe, remis = wszystkie, do 3 i „+N”); 4i-5 ✅ WYNIKI (0.18.8: karta „Tempo gry” jako ostatni kafelek
  pulpitu: średnia i mediana czasu gry i rundy, podpis „z N gier / rund”, „—” i „brak czasów” bez danych; `tempoGry` w `pulpit.ts`)
  i dokumentacja – etap 4i zamknięty. Wdrożenie skryptu: `apps-script/README.md`, sekcja J.

## Role: Admin i Gracz (PLAN – etap 8, niezaimplementowane)

Dziś w kodzie: jeden klucz bez ról, konflikt rozstrzyga nowszy `zmieniono`, `pobierz` zwraca wszystko.
Pełny plan: [`docs/synchronizacja.md`](docs/synchronizacja.md), rozdz. 11.

- **Admin** (właściciel) może wszystko. **Gracz** przegląda HISTORIA i WYNIKI wszystkich grup, a w grze
  w toku zapisuje, poprawia i cofa rundy oraz kończy grę. Reszta tylko admin. Role sprawdza serwer.
- Kod zaproszenia (adres API + klucz), osobny klucz na osobę (imię i rola), unieważniany pojedynczo.
- Zmiany w grze: zapis warunkowy na serwerze (`gry.wersja`, blokada, `idOperacji`), tylko z internetem.

## Partyjka (etap 5)

Decyzje właściciela z 16.12.2026. Plan krok po kroku i rejestr decyzji: [`docs/partyjka.md`](docs/partyjka.md).

- **Partyjka** = gry ze znajomymi spoza grup (np. wakacje); wyniki i statystyki tylko dla niej. To grupa z nowym polem
  `grupy.typ` (`'stala'` | `'partyjka'`; brak pola = `'stala'`). Bez podbijania wersji IndexedDB (jak `gry.zakonczono`);
  kolumna `typ` w arkuszu dokłada się sama. Silnik statystyk bez zmian – partyjka to zwykły filtr zbioru gier.
- **Seria:** partyjka ma jedną lub kilka gier, statystyki łączne dla wszystkich jej gier.
- **Liczy się tylko w sobie:** partyjki nie wchodzą do zakresów grup stałych w WYNIKACH (chipy = tylko grupy stałe;
  partyjkę wybiera osobna pigułka i jest jedynym zakresem). Od 0.18.11 (decyzja 17.12.2026): pigułki PARTYJKA i MIEJSCA ALL są
  w jednej linii i wyglądają jak chipy – odznaczona = sam napis „PARTYJKA” / „MIEJSCA ALL” (sama ramka), wybrana = sama nazwa
  (wypełniona `--wybrane`); domyślnie obie odznaczone, zakres startowy = grupa stała ostatniej gry; po wybraniu
  partyjki chipy grup stałych znikają (powrót: „brak (grupy stałe)” na liście pigułki).
- **Gracze:** znajomi wpisywani samym imieniem – nowe rekordy `gracze` + `grupa_gracze` tylko tej partyjki. Nie pojawiają
  się w NOWEJ GRZE grup stałych ani innych partyjek (`graczeDoWyboru`). Do partyjki można dodać też graczy grup stałych.
  Ta sama osoba w dwóch partyjkach = dwa rekordy (brak statystyk łącznych między partyjkami). 2–8 graczy; duplikat imienia
  w składzie, imię równe graczowi grupy stałej albo tej partyjki – zablokowane.
- **Zasady i progi:** globalne (`DOMYSLNE_PROGI`, kopia w `grupy.progi`), bez wyboru. Nazwy partyjek nie powtarzają się
  (bez względu na wielkość liter); domyślna nazwa „Partyjka <data>”.
- **NOWA GRA:** przełącznik GRUPA | PARTYJKA; partyjka nowa albo kontynuowana. **KOLEJNA GRA** po zakończeniu gry partyjki:
  ta sama partyjka, skład i kolejność przy stole (kolejność do zmiany), data = dziś, miejsce jak poprzednio.
- **HISTORIA:** „Wszystkie” obejmuje też partyjki; filtr ma osobną sekcję „Partyjki”.
- **Udostępnij wynik** (Web Share API, bez obsługi – schowek; działa offline): zakończona gra partyjki i pulpit WYNIKI przy
  wybranej partyjce (nazwa, okres, miejsce, ranking łączny, wyniki kolejnych gier).
- **Kroki** (po każdym commit, push po zgodzie): 5-0 dokumentacja ✅; 5-1 model, API, filtry, testy ✅ (wdrożenie skryptu: `apps-script/README.md`, sekcja K); 5-2 NOWA GRA ✅ (0.18.9: przełącznik,
  partyjka nowa / kontynuowana, nowi znajomi, KOLEJNA GRA otwiera formularz wypełniony składem i miejscem);
  5-3 WYNIKI, HISTORIA, Udostępnij ✅ (0.18.10: pigułka „Partyjki”, `model/udostepnij.ts`, `src/udostepnij.ts`, `PrzyciskUdostepnij.tsx`); 5-4 „+ Nowa grupa stała” ✅ (0.19.0: opcja na liście grup w NOWEJ GRZE – nazwa i gracze, `typ: 'stala'`, domyślne progi, pierwsza
  gra od razu; `model/nowaGrupa.ts`) – **etap 5 zamknięty**; do sprawdzenia na iPhonie kryterium poniżej.
  Kryterium: partyjka z 2 grami i nowymi graczami → łączne WYNIKI, udostępniony tekst, statystyki grup stałych bez zmian,
  znajomi niewidoczni przy zakładaniu gry grupy stałej.

## Kreator statystyk (etap 6)

Pełny projekt, format JSON, przykłady i pytania otwarte: [`docs/kreator.md`](docs/kreator.md). Krok 6-0 (dokumentacja) ✅, krok 6-1 (silnik)
✅ – bez zmian widocznych, wersja zostaje 0.19.0; krok 6-2 (formularz z podglądem) – 0.19.1. Praca na branchu `etap-6-kreator`; `main` = publikacja.

- **Cel:** użytkownik definiuje własną statystykę w formularzu; definicja to JSON, przeliczany na żywo na tych samych klockach co WYNIKI
  (`przygotujGry`, `filtrujGry`, `pozycjaWGrze`, `porownajChronologicznie`, `progPorownan`). **Kryterium:** definicja „wygrane rundy
  (win + super win) z 3 ostatnich gier” daje te same liczby co kafelek na pulpicie WYNIKI.
- **Definicja** (`wersja: 1`): jednostka (`runda` | `gra`), metryka (liczba / suma / średnia / % / max / min / passa), wartość (punkty w rundzie,
  suma punktów w grze, pozycja w grze), warunek (status rundy albo pozycja w grze), filtr, grupowanie, kierunek (mniej / więcej lepiej / neutralny).
  % = jednostki spełniające warunek / wszystkie jednostki gracza w zbiorze.
- **Filtry** w tej kolejności: zakończone i nieusunięte → grupy (≥ 1) → lokalizacje → okres (rok / miesiąc / od–do) → ostatnie N gier całego
  zbioru (sortowanie jak w kafelku). Filtr graczy ogranicza tylko wiersze wyniku. „Miejsce” = lokal, „pozycja” = lokata w grze.
- **Passy** tylko gdy filtr nie rozrywa ciągłości gier: dozwolone grupa, okres, ostatnie N (okres i N tną passę na granicach); przy filtrze
  lokalizacji metryka passa niedostępna (wyszarzona z wyjaśnieniem).
- **Partyjka:** filtr grup pokazuje grupy stałe i partyjki; partyjkę wybiera się tylko samą (jak chipy w WYNIKACH).
- **Grupowanie:** gracz / lokalizacja / rok, opcjonalnie drugi poziom (np. gracz × rok = „Wyniki w podziale na rok”); próg porównań w obrębie
  wycinka (np. roku). Bez gracza w grupowaniu: jednostką jest wiersz gracza, `liczba` bez warunku liczy unikalne gry / rundy, pozycja i passa
  niedostępne, filtr graczy zawęża jednostki (wyjątek od zasady „tylko wiersze”) – `docs/kreator.md`, rozdz. 9.
- **Propozycje O-1…O-16** z kroku 6-0 przyjęte (decyzja K9, `docs/kreator.md`, rozdz. 3 i 16). Nowe pytanie O-17 (gracz w składzie bez rund
  przesuwa pozycje innych – zachowanie silnika sprzed etapu 6) – rozdz. 17.
- **Format i progi** jak w `docs/statystyki.md` (przecinek, minus „−”, 1 miejsce po przecinku, „—”, próg porównań 20% rund najaktywniejszego gracza);
  kierunek wybiera użytkownik (z podpowiedzią).
- **Poza kreatorem (wbudowane):** Pojedynki, rekordy jednej gry (z datą i miejscem), comebacki; pojedynki w kreatorze = lista życzeń.
- **Zapis:** IndexedDB, `meta`, klucz `statystykiWlasne` (tablica definicji, `wersja: 1`); baza zostaje w wersji 1. Od etapu 7 definicje wchodzą do
  „Pobierz kopię”; synchronizacja z arkuszem = lista życzeń. Filtr okresu tylko w kreatorze (bez pigułki w WYNIKACH przed 1.0).
- **Kod (6-1):** `src/model/statystyki/definicja.ts` (typy, `bledyDefinicji` z polem i komunikatem, `podpowiedzKierunku`, `sprawdzOdwolania`,
  `odczytajDefinicjeZMeta`) i `definicje.ts` (`zbiorGierDefinicji`, `policzDefinicje`). Wspólne z WYNIKAMI: `filtrujGry` (pola `lokalizacjaIds`,
  `okres`), `ostatnieGry` (też w `policzForme`), `liczPasse`, `wyroznieniaWartosci` / `pozycjeWartosci` (`opisy.ts`). Przedrostek ID `sd_`.
- Testy kreatora WYŁĄCZNIE na danych fikcyjnych (jak testy statystyk); `definicje.test.ts` pilnuje kryterium etapu i parytetu z silnikiem
  (każda statystyka liczbowa gracza wyrażalna w kreatorze musi dawać tę samą liczbę co `policzStatystyki`).
- **Ekran (6-2, 0.19.1):** `src/Kreator.tsx` = podekran WYNIKÓW (`Podekran` `'kreator'`, przycisk „Kreator statystyk” pod „Rekordy i passy” na pulpicie),
  bez zmian w `App.tsx`. Pasek grup i miejsca WYNIKÓW jest na nim schowany – kreator ma własny zakres w formularzu, startujący od zakresu
  WYNIKÓW (`nowySzkic`). Szkic (`SzkicKreatora`, bez ID i nazwy) leży w `StanWynikow.kreator`, więc przeżywa wyjście do gry (pasek WRÓĆ DO GRY);
  „Zacznij od nowa” wraca do zakresu WYNIKÓW. Kolejność: Co liczymy (jednostka, metryka, wartość, warunek) → Zakres (grupy / partyjka, miejsca,
  okres, ostatnie N, gracze w wyniku) → Kierunek → Podgląd (tabela: pozycja, gracz, wartość z dopiskiem „k z n” przy % i datami przy passie).
  Niedostępne opcje wyszarzone (`ChipyWyboru` / `PrzelacznikSegmentowy` z `wylaczona`), powód = komunikat walidatora pod spodem. Grupowanie
  w 6-2 zawsze po graczu (rok / miejsce – krok 6-4). Laboratorium: scenariusz „Kreator statystyk”.
- Kroki: 6-0 dokumentacja ✅; 6-1 silnik ✅ (definicja → filtr z okresem → wynik, testy); 6-2 formularz z podglądem na żywo ✅ (0.19.1);
  6-3 zapis jako karty, edycja, usuwanie; 6-4 grupowanie rok / lokalizacja i szablon „Wyniki w podziale na rok”; 6-5 zamknięcie.
  Każdy krok zlecany osobno, po „OK” właściciela.

## BEZPIECZEŃSTWO (repo jest publiczne)

- Nigdy nie commituj kluczy dostępu, haseł ani adresu API z kluczem – klucz użytkownik wpisuje w aplikacji.
- Nigdy nie commituj historii gier, eksportów arkuszy ani ID plików Google.
- W kodzie, testach i dokumentacji używaj tylko fikcyjnych graczy, grup i miejsc.
- Nie wpisuj do repo nazw plików źródłowych z danymi (mogą zawierać inicjały) ani wyników ich analizy.
- `remik-import.json`, raport importu i `import-config.json` zapisywane tylko poza repo
  (`C:\Projekty\remik-dane\`); dodatkowo blokuje je `.gitignore`. W repo tylko
  `import-config.example.json` z fikcyjnymi danymi.
- Przed każdym commitem sprawdź, czy te zasady są spełnione.

## Etapy

0. Przygotowanie ✅
1. Szkielet PWA ✅ (opublikowany, działa na iPhonie: offline i autoaktualizacja)
2. Model danych i import historii ✅ (typy, IndexedDB, skrypt importu, przycisk „Importuj”,
   lista gier; import sprawdzony na iPhonie)
3. Gra na żywo i synchronizacja ✅ (3.1–3.7; telefon na właściwym arkuszu „Remik”, codzienna kopia
   włączona, test „nowego telefonu” przeszedł)
4. Statystyki ✅ (0.17.0; sprawdzony na iPhonie)
   Kroki: 4.0 Joker ✅ (0.8.0), 4a silnik ✅ (0.8.1), 4b Globalne ✅ (0.9.0), 4c Grupowe/Gracze ✅
   (0.10.0) – 4b i 4c sprawdzone na iPhonie; 4d tabela GRACZ ✅
   (0.12.0), 4e MIEJSCE i pozycje w grach ✅ (0.13.0), 4f OGÓLNE ✅ (0.14.0, sprawdzony na iPhonie), 4g ciekawostki ✅
   (4g-1 passy 0.14.1, 4g-2 rekordy jednej gry 0.15.0; sprawdzone na iPhonie),
   4P przebudowa WYNIKI: pulpit i ekrany szczegółów (4P-1…4P-4, `docs/wyniki.md`, rozdz. 9),
   4h nowe statystyki (`docs/wyniki.md`, rozdz. 8): 4h-1 silnik ✅, 4h-2 widoki ✅ (0.16.1), 4h-3 Pojedynki ✅ (0.17.0).
   Kolejność: 4.0, 4a, 4b, 4c, W1, W2, W3–W5 (etap 4W, nowy wygląd), 4d–4g, 4P, 4h.
   Etap 4W ✅ (0.11.0; sprawdzony na iPhonie, Ustawienia przeniesione do etapu 7) – dziennik decyzji
   w `docs/etap-4w.md`. Po nim etap 4K, potem **etap 5** (PARTYJKA).

4K. Punkty karne ze zdjęcia kart ✅ (0.18.0; sprawdzony na iPhonie) – 4K-1 logika, 4K-2 Apps Script
   (API Claude), 4K-3 interfejs, 4K-4 zamknięcie (`docs/etap-4k.md`).
4i. Czas gry i czas rundy ✅ (0.18.8, zamknięty) – 4i-1 ✅ (skrypt wdrożony w arkuszu TEST i „Remik”, bez zmian widocznych – wersja zostaje 0.18.5),
   4i-2 ✅ (silnik i testy, bez zmian widocznych), 4i-3 ✅ (0.18.6), 4i-4 ✅ (0.18.7), 4i-5 ✅ (0.18.8)
   (definicje: rozdział „Czas gry i czas rundy”).
5. **PARTYJKA** ✅ (0.19.0; 16.12.2026; zastępuje dawny etap „Zarządzanie grupami” i „Szybką grę”) – gry ze znajomymi spoza
   grup, wyniki i statystyki tylko dla nich; „+ Nowa grupa stała”. Rozdział „Partyjka (etap 5)”, kroki 5-0…5-4.
6. **Kreator statystyk** (w tym filtr po okresie) – w toku: 6-0 dokumentacja ✅, 6-1 silnik ✅ (oba bez zmian widocznych, 0.19.0), 6-2 formularz ✅ (0.19.1), 6-3…6-5 do zrobienia.
   Rozdział „Kreator statystyk (etap 6)”, `docs/kreator.md`.
7. Wersja 1.0 (dawny etap 8): dopieszczenie, „Pobierz kopię”, poprawki wyglądu (kolory Ustawień zrobione w 0.20.0);
   wykresy opcjonalnie na końcu
8. Gra na wielu telefonach (role Admin / Gracz) + eksport CSV/JSON (dawny etap 7, **po** wersji 1.0)

Lista życzeń po 1.0: ekran progów (progi są globalne), edycja lokalizacji, zmiana nazwy grupy.
Dzienniki sprzed 16.12.2026 (`docs/etap-4w.md` itd.) używają starej numeracji: ich „etap 8” = dzisiejszy etap 7.
8L. Laboratorium wyglądu ✅ (L1 tablica ekranów, L2 panel tokenów, L3 inspektor, L4 porządki; `docs/etap-8l.md`) –
   narzędzie do zmian wyglądu przez właściciela; robione przed etapem 5.
Zmiana ogólnego wyglądu ✅ (0.20.0; sprawdzona na iPhonie 28.12.2026) – elementy przezroczyste z białą ramką, zasada w rozdziale „Wygląd”.

# Etap 8L: Laboratorium wyglądu

Narzędzie deweloperskie: właściciel sam zmienia wygląd wszystkich ekranów w edytorze i od razu widzi efekt.
Logika aplikacji (dane, synchronizacja, import, statystyki, nawigacja, treści) zostaje bez zmian.

## 1. Postęp

| Krok | Zakres | Stan |
|---|---|---|
| L1 | Tablica ekranów (`#lab`) | ✅ sprawdzony przez właściciela (komputer i iPhone) |
| L2 | Panel tokenów (+ nowe tokeny rozmiarów i odstępów) | ✅ sprawdzony przez właściciela |
| L3 | Inspektor elementów (+ klasy ekranów `w-ekran-…`) | ✅ sprawdzony przez właściciela |
| L4 | Porządki pod edytor (m.in. Ustawienia na klasy `w-`) | zrobiony, czeka na sprawdzenie przez właściciela |

## 2. Decyzje (z polecenia i z inwentaryzacji)

- Laboratorium działa tylko w `npm run dev` / `npm run lab`; kod w `src/lab/` ładowany dynamicznie pod
  `import.meta.env.DEV` (w buildzie to stała `false`, więc nic nie trafia do GitHub Pages – sprawdzane grepem po `dist/`).
- Dane laboratorium wyłącznie fikcyjne (`src/lab/daneLab.ts`: Gracz A–F, Grupa 1–2, Miejsce X–Y). Baza to
  `fake-indexeddb` (IndexedDB w pamięci, osobna w każdej ramce), `uruchomSynchronizacje()` się nie wykonuje,
  `fetch` jest podmieniony – nic nie dotyka prawdziwej bazy ani sieci.
- Ramka = `<iframe>` z `#lab/ekran/<scenariusz>?gora=…&dol=…`. `RamkaEkranu.tsx` jest lustrem `App.tsx`
  (te same ekrany i propsy, widok początkowy ze scenariusza); `App.tsx` nietknięty.
- Stany wewnętrzne ekranów (Karta gracza, poprawka rundy, potwierdzenia…) ustawia skrypt kliknięć
  (`kroki.ts`, kroki w `scenariusze.ts`), bez zmian w komponentach.
- Strefy bezpieczne: wtyczka w `vite.config.ts` (tylko serwer dev) przepisuje w CSS `env(safe-area-inset-X)` na
  `var(--lab-safe-X, env(…))`. Pliki w repo bez zmian. Ramka na prawdziwym iPhonie (adres bez parametrów) używa
  prawdziwego `env(…)`.
- Zgody właściciela (12.12.2026): klasy `w-ekran-…` w 6 miejscach TSX (L3); nowe tokeny rozmiarów i odstępów (L2);
  `fake-indexeddb` jako zależność dev; podgląd na iPhonie po „Zapisz” (bez podglądu niezapisanych zmian).

## 3. Jak uruchomić (L1)

1. `npm install` (raz, po pobraniu gałęzi – dochodzi `fake-indexeddb`).
2. `npm run lab` (to `vite --host`): wypisuje adresy `Local` i `Network`.
3. Komputer: `http://localhost:5173/remik-app/#lab`.
4. iPhone (to samo Wi-Fi): adres `Network` z terminala + `#lab`, np. `http://192.168.1.20:5173/remik-app/#lab`.
   Na wąskim ekranie laboratorium pokazuje listę scenariuszy; dotknięcie otwiera jeden ekran na całą stronę.
   Przy pierwszym uruchomieniu Windows pyta o zaporę dla Node.js: zaznacz „Sieci prywatne” i „Zezwól na dostęp”.

## 4. Panel tokenów (L2)

- Zakładka „Tokeny” w lewym panelu tablicy: kolory (pole koloru + suwak krycia dla `rgba`), liczby i długości
  (suwak + pole liczbowe), cienie (3 suwaki + kolor), czcionki (lista: dołączona Roboto Condensed i systemowe).
  Zmiana działa od razu we wszystkich ramkach i oknach `↗` (BroadcastChannel `lab-tokeny`, ustawia zmienne CSS na `<html>`).
- „Zapisz…” pokazuje listę zmian (stara → nowa wartość), potem zapisuje do `src/wyglad/tokeny.css`.
  „Odrzuć niezapisane” i `↺` przy tokenie wracają do wartości z pliku. Zapis zmienia tylko wartości (PostCSS),
  komentarze i formatowanie zostają. Cofanie zapisu = git.
- Zapis przez wtyczkę `scripts/lab-wtyczka.ts` (tylko serwer dev): wyłącznie z `localhost`, z nagłówkiem `x-lab`, z tego
  samego `Origin`, nazwa musi istnieć w `:root`, wartość bez `; { } /* url(` itd.; błąd = nic nie jest zapisywane.
  Logika czysta: `scripts/lab-tokeny.ts` (testy `scripts/lab-tokeny.test.ts`).
- Opisy tokenów (grupy, etykiety, zakresy suwaków): `src/lab/tokenyMeta.ts`. Test `scripts/lab-meta.test.ts` pilnuje,
  żeby **nowy token w `tokeny.css` miał opis w panelu** (inaczej test się wywali).
- Po zapisie kolorów użytych w logo i ikonie (`czerwien`, `granat`, `bialy`, `tlo-*`) panel przypomina o `npm run logo`
  i `npm run ikony`. Kolor paska PWA (`tlo-brzeg`) zmienia się przy następnym buildzie.
- **12 nowych tokenów** (wygląd bez zmian, 77 deklaracji w `komponenty.css` zamienionych na `var(--…)`, zrzuty 29 scenariuszy
  identyczne piksel po pikselu): `--promien-pigulki`, `--promien-maly`, `--rozmiar-tekstu` (15 px), `--rozmiar-podpisu` (12 px),
  `--rozmiar-drobny` (13 px), `--rozmiar-naglowka` (1,05 rem), `--rozmiar-pola` (16 px, nie mniej), `--odstep` (8 px),
  `--odstep-duzy` (12 px), `--odstep-karty` (16 px), `--wysokosc-przycisku` (56 px), `--wysokosc-pola` (48 px).
  Suwaki nie schodzą poniżej 16 px (pola) i 44 px (strefa dotyku). Rozmiary „klasa po klasie” (np. wysokość przycisków
  ekranu głównego, marginesy) zostają dla inspektora (L3).
- Zależność dev: `postcss` (zapis tokenów).

## 5. Inspektor elementów (L3)

- Zakładka „Inspektor”: **◎ Wskaż element** → klik w dowolną ramkę (w tym czasie ramki nie reagują na dotyk; jedno
  wskazanie = jeden wybór). Panel pokazuje łańcuch elementów od `main.ekran` do klikniętego, a przy każdym jego klasy `w-…`
  jako przyciski. Wybór klasy = „edytuję regułę `.klasa`”.
- **Zakres:** „wszędzie (ta klasa)” = reguła `.klasa`; „tylko na tym ekranie” = `.w-ekran-NAZWA .klasa` (klasa ekranu
  z korzenia ścieżki: `w-start`, `w-ekran-historia`, `-nowa-gra`, `-gra`, `-wyniki`, `-ustawienia`; dodane w 6 miejscach TSX).
- **Właściwości (30):** kolor tekstu / tła / obwódki, grubość i styl obwódki, zaokrąglenie, cień, czcionka, rozmiar i
  grubość tekstu, wyrównanie, padding i margin (4 strony), szerokość, wysokość, wysokość minimalna, gap, kierunek flex,
  rozmieszczenie i wyrównanie, `order`. **Kolory tylko z tokenów** (zasada „bez kolorów na sztywno”; nowy kolor dodaje się
  w zakładce Tokeny). Długości: własna wartość (px/rem/%/em) albo token (`--odstep`, `--rozmiar-…`, `--promien-…`).
- **Podgląd na żywo** zmienia te same reguły, co zapis (CSSOM w każdej ramce, także załadowanej później). Cofanie przywraca
  cały tekst reguły (`removeProperty` psuje skróty z `var()`, np. `background: var(--bialy)`).
- **„Ustala ta / inna reguła”:** przy każdej właściwości panel pokazuje, która reguła naprawdę ją ustala (kaskada: `!important`,
  specyficzność, kolejność). Gdy wygrywa inna, np. `.w-karta.w-kafelek`, jest przycisk „edytuj tę regułę”.
- **Zapis:** „Zapisz…” → lista zmian (stara → nowa) → `komponenty.css`. Istniejąca deklaracja zmieniana w miejscu, brakująca
  dopisywana na końcu reguły, brakująca reguła na końcu pliku pod nagłówkiem „Zmiany z Laboratorium wyglądu”.
  Wybór reguły: ostatnia o tym selektorze, która ustawia właściwość, inaczej ostatnia (ta sama logika w przeglądarce i na
  serwerze: `src/lab/wlasciwosci.ts`). Zapis „wszystko albo nic”; selektor tylko z `.w-…`/`.ekran`; właściwości i wartości z listy.
  Logika: `scripts/lab-style.ts` (testy), endpoint `__lab/style` (te same zabezpieczenia co L2).
- **Notatka do elementu:** dla zmian struktury (przeniesienie, nowy element). Dopisuje wpis (ekran, klasa ekranu, element,
  napis, treść) do `docs/design/prosby-ukladu.md` (tworzony przy pierwszej notatce); `scripts/lab-notatka.ts`.
- **Zmiana kolejności** to `order` (tylko dla dzieci kontenera flex/grid); przeniesienie do innego kontenera = notatka.
- **Czego edytor nie dosięgnie:** Ustawienia, PasekStanu i StrefaRyzyka (klasy bez `w-` z `index.css`) – dopiero L4; style
  w regułach `@media`; pseudoelementy (`::after`); stany `:hover`/`:disabled`.

## 6. Porządki pod edytor (L4)

- Inwentaryzacja (L0) pokazała: 0 stylów inline i 0 kolorów na sztywno poza tokenami, więc cały zakres to **styl Ustawień**:
  ok. 57 użyć klas bez `w-` (`.przycisk`, `.pole`, `.pasek`…) z `index.css` w `Ustawienia`, `PasekStanu`, `StrefaRyzyka`.
- Przeniesione do `komponenty.css` (sekcja na końcu) z nazwami `w-us-…`; modyfikatory jako `--`: `w-us-przycisk--drugi`,
  `--niebezpieczny`, `w-us-wynik--ok/--uwaga/--blad`, `w-us-pasek--ostrzezenie/--blad`. Powtarzane `gap: 8px/12px` i `font-size: 16px`
  zamienione na tokeny. `index.css` zostaje z resetem, tłem i globalnymi `h1`/`h2` (dzielone z innymi ekranami).
- Wygląd bez zmian: porównanie 32 scenariuszy (dodane 3 nowe: błąd synchronizacji, Strefa ryzyka: potwierdzenie i blokada) przed i
  po – identyczne piksel po pikselu; jedyne różnice to losowy identyfikator urządzenia w Ustawieniach i szum podpikselowy ekranu
  gry (występuje też na kodzie sprzed zmiany).
- Nie ruszone (świadomie): SVG zębatki i logo (grafika, nie style), `h1`/`h2` globalne, restyling Ustawień w nowym wyglądzie
  (zostaje w etapie 7, dawniej 8 – zmieści się po L4 jako zwykła praca w edytorze).

## 7. Scenariusze (32)

Start ×7 (stany stopki, „dane się wczytują”), Historia ×3, Nowa gra ×3, Gra ×6 (w toku, poprawka, potwierdzenia
zakończenia / cofnięcia / usunięcia, zakończona), Wyniki ×7 (pulpit, Karta gracza, Porównanie, Rekordy i passy,
Pojedynki, okno szczegółów, brak gier), Ustawienia ×6. Nowy scenariusz = jeden wpis w `src/lab/scenariusze.ts`.

## 8. Utrzymanie laboratorium (przy nowym ekranie albo stanie w aplikacji)

Laboratorium to lustro aplikacji, więc zmiana w aplikacji może wymagać zmiany tutaj. Lista kontrolna:

1. **Nowy widok w `App.tsx`** → dodaj go do `RamkaEkranu.tsx` (te same propsy co w `App.tsx`; brak propsa = brak funkcji na ekranie,
   np. bez `onKolejnaGra` nie ma przycisku KOLEJNA GRA) i do typu `Widok` w `scenariusze.ts`.
2. **Nowy ekran** dostaje klasę korzenia: `<Ekran klasa="w-ekran-…">` (zakres „tylko na tym ekranie”).
3. **Scenariusz** w `src/lab/scenariusze.ts`: jeden wpis na stan, który chcesz oglądać (`kroki` klikają, wpisują albo wybierają z listy).
   Identyfikator musi być unikalny (pilnuje tego test).
4. **Dane** w `src/lab/daneLab.ts`, gdy ekran potrzebuje nowego rodzaju danych (np. partyjka, czasy gier) – tylko fikcyjne.
5. **Nowy token** w `tokeny.css` → opis w `src/lab/tokenyMeta.ts` (pilnuje test).
6. Sprawdź: `npm test`, a potem `npm run lab` i obejrzyj nowe ramki.

## 9. Dziennik

- 12.12.2026: L1 zrobiony. Wszystkie 29 scenariuszy sprawdzone Playwrightem (bez błędów w konsoli, kroki
  skryptów działają); zmiana telefonu (iPhone / SE / Pro Max) aktualizuje ramki; zwykła aplikacja bez `#lab`
  działa jak dotąd; w `dist/` brak śladów laboratorium. Build, lint, 411 testów bez błędów.
- 12.12.2026: L1 sprawdzony przez właściciela (komputer i iPhone).
- 13.12.2026: L2 zrobiony. Sprawdzone Playwrightem: zmiana koloru, krycia, rozmiaru, zaokrąglenia, czcionki i cienia
  widoczna na żywo w innych ramkach; minimum 16 px dla pól i 44 px dla wysokości; „Zapisz…” → zapis do pliku z
  zachowaniem komentarzy; „Odrzuć”; zabezpieczenia endpointu (403 bez nagłówka, z obcego `Origin` i z adresu
  sieciowego; 400 dla niebezpiecznej wartości i nieznanego tokenu). Build, lint, 434 testy bez błędów; w `dist/` brak
  śladów laboratorium.
- 13.12.2026: L2 sprawdzony przez właściciela.
- 13.12.2026: L3 zrobiony. Sprawdzone Playwrightem: wskazanie elementu w ramce, wybór klasy, zmiana „wszędzie” widoczna w
  innych ramkach, zakres „tylko ten ekran” (zmiana tylko w jednej ramce), wykrycie przesłaniającej reguły, odtworzenie
  edycji po ↻ ramki, „Odrzuć” przywraca ramkę identycznie (porównanie obrazów), zapis zmiany i dopisania deklaracji
  (minimalny diff), zapis nowej reguły na końcu pliku (podgląd po HMR zgodny z plikiem), notatka. Błędy znalezione i
  poprawione w trakcie: cofanie przez `removeProperty` niszczyło skrót z `var()`; wyrejestrowanie ramek przy każdym renderze.
  Build, lint, 460 testów bez błędów; w `dist/` brak śladów laboratorium (są tylko 5 klas `w-ekran-…`, bo to klasy aplikacji).
- 13.12.2026: L3 sprawdzony przez właściciela.
- 13.12.2026: L4 zrobiony (patrz rozdz. 6). Inspektor widzi teraz Ustawienia (klasy `w-us-…`). **Etap 8L zamknięty**:
  `CLAUDE.md` zaktualizowany (sekcja „Wygląd”, struktura plików, etapy).
- 28.12.2026: przegląd po etapach 4i, 5 (PARTYJKA) i 6-2 (Kreator). Aplikacja nadal ma 6 widoków, ale laboratorium nie odtwarzało
  nowych funkcji. Dodane: partyjka w danych (grupa `typ: 'partyjka'`, znajomi, 3 gry), czasy gier (`zakonczono`, zapisy rund) dla
  „Tempa gry” i „Czasu gry”, przekazywanie `propozycja` i `onKolejnaGra` w `RamkaEkranu`, krok `wybierz` (lista `<select>`) w
  skrypcie scenariuszy oraz 6 scenariuszy: filtr partyjki w Historii, Nowa gra w trybie PARTYJKA i „+ Nowa grupa stała”, koniec gry
  partyjki (czas, KOLEJNA GRA, Udostępnij), KOLEJNA GRA → Nowa gra z propozycją, Wyniki z wybraną partyjką. Razem 42 scenariusze.
  Naprawiony zdublowany identyfikator `wyniki-kreator` (dwie ramki); dodany test unikalności. Sprawdzone Playwrightem: wszystkie
  scenariusze bez błędów, inspektor na nowych ekranach.

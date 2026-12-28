# REMIK SCORE: specyfikacja wizualna v2

Obowiązuje we wszystkich widokach aplikacji. Wzór ekranu głównego: `docs/design/wzor-ekran-glowny.jpeg`.
Priorytet przy konflikcie: **funkcjonalność i łatwość obsługi > wierność wzorowi > ozdobność**.

## 1. Kolory (tokeny)
Wszystkie kolory jako zmienne CSS w jednym pliku. W komponentach nie wpisujemy kolorów na sztywno.

| Token | Wartość | Użycie |
|---|---|---|
| `--tlo-srodek` | #0C4A1C | środek tła (gradient radialny) |
| `--tlo-brzeg` | #04220B | rogi i krawędzie tła, `theme-color`, ekran startowy |
| `--tlo-wzor` | #073312 | wzór kart na tle, krycie 15–20% |
| `--bialy` | #FFFFFF | tytuły, ikony i tekst na tle, obwódka logo |
| `--zielen-tekst` | #0A3E17 | ciemna zieleń na jasnym tle (dziś w zapasie; znaczniki mają `--znacznik-tekst`) |
| `--czerwien` | #B81D18 | tylko logo „REMIK” i ikona aplikacji |
| `--granat` | #1C2E6B | tylko logo „SCORE” |
| `--bialy-60` | rgba(255,255,255,.6) | tekst pomocniczy na zielonym tle (stopka, podpisy) |
| `--element-tlo` | przezroczyste | tło kart, tabel, przycisków, przełączników, pigułek i pól |
| `--element-ramka` | #FFFFFF | ramka tych elementów (`--grubosc-ramki`: 1 px), linia pod nagłówkiem tabeli |
| `--element-tekst` | #FFFFFF | tekst elementów, wypełnienie znaczników |
| `--element-tekst-blady` | biel 70% | zera, gracz poniżej progu, podpisy w kartach, podpowiedź w polu |
| `--wiersz-parzysty` | biel 8% | co drugi wiersz na przezroczystym tle |
| `--linia` | biel 25% | cienkie linie między wierszami i sekcjami |
| `--wybrane` | biel 25% | wybrana opcja, przycisk wypełniony |
| `--wcisniete` | biel 15% | przycisk w chwili dotknięcia |
| `--kryjace-tlo`, `--kryjace-wiersz` | #0A3D17, #1E4D2A | okna i tabele z przyklejoną kolumną; co drugi wiersz |
| `--kryjace-edycja` | #47642B | poprawiana runda w Przebiegu gry |
| `--lider` | #FFD866 | 1. miejsce, „lepiej”, wygrana runda |
| `--ostatni` | #FFA8A0 | ostatnie miejsce, „gorzej”, błędy, akcje niebezpieczne, „w kolejce” |
| `--znacznik-tekst` | #0A3E17 | tekst na wypełnionych znacznikach |

**Zasada ogólna (od 0.20.0):** element nie ma białego tła, tylko tło przezroczyste, białą ramkę 1 px i biały tekst, bez cienia. Kontrast tekstu co najmniej 4,5 (poza elementami wyłączonymi). Tło kryjące dostaje tylko to, pod czym przesuwa się treść: okna oraz Porównanie, Podsumowanie i Przebieg gry.

Znaczenie kolorów: w remiku **mniej punktów = lepiej**. Złoty oznacza dobre wyniki (lider), a jasna czerwień złe wyniki (ostatnie miejsce) i błędy. Kolor nigdy nie jest jedynym nośnikiem informacji: lider ma też np. „1.” albo ikonę.

Jeden motyw (bez przełącznika jasny/ciemny). Aplikacja ignoruje ciemny tryb systemu.

## 2. Tło (wszystkie ekrany)
- Gradient radialny od `--tlo-srodek` (środek) do `--tlo-brzeg` (rogi).
- Na nim wzór: ukośna siatka rombów z symbolami ♠ ♥ ♦ ♣ w `--tlo-wzor`, krycie 15–20%, jako **jeden mały kafelek SVG** powtarzany w tle.
- Tło na osobnej warstwie `position: fixed` pod treścią. Nie używamy `background-attachment: fixed`, bo iOS go nie obsługuje. Przewijana treść płynie nad nieruchomym tłem.

## 3. Typografia
Czcionki dołączone do aplikacji (pakiety `@fontsource`), **bez** ładowania z Google Fonts, żeby działały offline.

| Rola | Krój | Gdzie |
|---|---|---|
| Wyświetlacz | ciężki, zwarty bezszeryfowy (kandydaci: Roboto Condensed 800, Barlow Condensed 700; wybrać najbliższy wzorowi) | etykiety przycisków, tytuły ekranów, duże liczby (suma punktów) |
| Logo | najbliższy wzorowi (kandydaci: Anton, Archivo Black) | tylko logo, zamienione na ścieżki SVG |
| Treść | systemowy (`-apple-system, system-ui, sans-serif`) | tabele, listy, opisy, formularze |

- Liczby w tabelach: `font-variant-numeric: tabular-nums`, żeby cyfry stały w równych kolumnach.
- Minimalne rozmiary: treść 15 px, podpisy 12 px, **pola formularza 16 px** (przy mniejszych iPhone powiększa ekran po dotknięciu pola).
- Wielkie litery tylko w krótkich etykietach (przyciski, tytuły). Treść normalną pisownią.

## 4. Układ i strefy bezpieczne
- Jedna kolumna, marginesy boczne `clamp(16px, 8vw, 40px)`.
- Uwzględnione wcięcia iPhone'a: `env(safe-area-inset-top/bottom/left/right)`; `viewport-fit=cover`.
- Wysokość ekranu: `100dvh` (nie `100vh`).
- Każdy dotykany element ma strefę dotyku co najmniej **44 × 44 px**, nawet gdy ikona jest mniejsza.

## 5. Ekran główny
Wierne odwzorowanie wzoru:
- **Zębatka:** biała, pełna, ok. 28 px, prawy górny róg w strefie bezpiecznej; strefa dotyku 48 px. Otwiera ustawienia.
- **Logo „REMIK SCORE”:** statyczny plik SVG (napisy zamienione na ścieżki). Dwie linie o tej samej szerokości, prawie cała szerokość robocza. Wypełnienie: wzór rewersu karty (ukośna kratka z drobnymi białymi krzyżykami w rombach), REMIK na `--czerwien`, SCORE na `--granat`. Biała obwódka liter ok. 4–5 px (w skali ekranu), miękki cień pod spodem.
- **Przyciski:** NOWA GRA, WYNIKI, HISTORIA. Identyczne, pełna szerokość robocza, `border-radius: 18px`, przezroczyste z białą ramką 1 px, krój wyświetlacza, biały tekst, jeden rozmiar czcionki. Wysokość min. 72 px.
- **Gra w toku:** gdy istnieje gra w toku, przycisk NOWA GRA ma napis **WRÓĆ DO GRY** i otwiera tę grę. Układ się nie zmienia. Przy kilku grach w toku otwiera tę ostatnio założoną lub wznowioną.
- **Stopka:** mała czcionka (12 px, `--bialy-60`), wyśrodkowana nad dolną strefą bezpieczną: `v0.9.0 · 07.12.2026 · ● zsynchronizowano`. Gdy zmiany czekają na wysłanie: `● 3 w kolejce` w kolorze `--ostatni` w „pigułce” z białą ramką. Dotknięcie statusu otwiera ustawienia synchronizacji. Pozostałe stany (nie połączono, błędy, pobieranie) i ich pierwszeństwo: `docs/etap-4w.md`, rozdz. 3.
- Proporcje: góra (zębatka + logo) ok. 40%, przyciski ok. 50%, stopka reszta. Odstępy elastyczne (flex), **bez przewijania** od iPhone'a SE (667 px wysokości) po Pro Max. Na niskich ekranach logo się zmniejsza, przyciski nie.
- Na ekranie głównym nie ma tabel, list ani przycisku importu.

## 6. Podstrony
- **Nagłówek podstrony** (przyklejony do góry, nad przewijaną treścią, z tłem `--tlo-brzeg` o kryciu ok. 90%):
  - lewo: przycisk wstecz `‹` (biała ikona, strefa 44 px). **Obowiązkowy na każdej podstronie**, bo aplikacja z ekranu początkowego nie ma przycisków przeglądarki;
  - środek: tytuł wielkimi literami, krój wyświetlacza, biały;
  - prawo: opcjonalna akcja pomocnicza jako mała „pigułka” (np. IMPORT w HISTORII).
- Tytuły: NOWA GRA, WYNIKI, HISTORIA, USTAWIENIA; ekran gry: data i miejsce.
- Wstecz z gry otwartej z HISTORII wraca do HISTORII.
- HISTORIA pokazuje też komunikat o wyniku importu i błąd otwarcia bazy.
- Przełączniki zakładek (np. Grupowe | Globalne): „pigułka” z białą ramką podzielona na segmenty; wybrany segment wypełniony `--wybrane`, tekst zawsze biały. Tak samo chipy wyboru i pigułki PARTYJKA / MIEJSCA ALL.

## 7. Karty, tabele, listy
- Kontenery danych: przezroczyste karty z białą ramką 1 px, `border-radius: 18px`, wewnętrzny margines 16 px, biały tekst. Wpis gracza z wygraną rundą: ramka 2 px `--lider`; formularz poprawki rundy: biała ramka 3 px.
- Tabele szersze niż ekran: przewijanie poziome **wewnątrz karty**, pierwsza kolumna (gracz) przyklejona, wiersz nagłówka przyklejony. Co drugi wiersz `--wiersz-parzysty`. Tabele przewijane w bok mają tło kryjące (`--kryjace-tlo`, `--kryjace-wiersz`), żeby liczby nie prześwitywały pod przyklejoną kolumną.
- Okna nad ekranem: `--kryjace-tlo`, biała ramka na oknie (nie na karcie w środku – przewijałaby się z treścią).
- Listy (np. gry w historii): jedna karta na pozycję albo jedna karta z wierszami oddzielonymi cienką linią. Cały wiersz klikalny (w HISTORII: gry, które mają ekran gry; przycisk „Otwórz grę” / „Pokaż grę” zostaje).
- Statusy rundy jako „chipy”: SUPER WIN (wypełniony na biało, tekst `--znacznik-tekst`), WIN i WYJŚCIE (biała obwódka), BEZ WYJŚCIA (`--ostatni`, obwódka). „w toku” w HISTORII wypełniony. Kropka formy: 1. miejsce wypełnione `--lider`, ostatnie z obwódką `--ostatni`. Znaczek rozdającego „R” i losującego Jokera „J” w kółku („J” wypełnione, gdy Joker wylosowany).

## 8. Przyciski: hierarchia
| Rodzaj | Wygląd | Użycie |
|---|---|---|
| Główny (CTA) | jak na ekranie głównym: przezroczysty, biała ramka 1 px, biały tekst, krój wyświetlacza, min. 56 px | jedna główna akcja ekranu: ZAPISZ RUNDĘ, ROZPOCZNIJ GRĘ |
| Drugorzędny | jak główny, ale niższy (48 px) i z mniejszym napisem | akcje poboczne: COFNIJ RUNDĘ, ANULUJ |
| Niebezpieczny | jak główny, tekst `--ostatni` (w Ustawieniach także ramka) | USUŃ GRĘ, ZAKOŃCZ GRĘ, WYCZYŚĆ DANE, zawsze z potwierdzeniem |
| Mały / pigułka | mała pigułka, biała ramka 1 px, 13 px; wypełniona (`--wybrane`), gdy wybrana albo ważniejsza | akcje w nagłówku: IMPORT; SUPER WIN / WIN; OTWÓRZ GRĘ |
| Ikona | biała ikona, strefa 44 px | wstecz, zębatka |

Wyjątek: przycisk na pasku WRÓĆ DO GRY jest kryjący (niebieski, ramka 6 px w kolorze różowym).

Stany: wciśnięty (`transform: scale(.97)` i tło `--wcisniete`), wyłączony (krycie 40%). Animacje krótkie (do 150 ms), wyłączane przy `prefers-reduced-motion`.

## 9. Formularze
- Pola: przezroczyste z białą ramką 1 px i białym tekstem, `border-radius: 12px`, wysokość min. 48 px, czcionka 16 px; `color-scheme: dark` (jasne ikony listy i kalendarza), pozycje listy na `--kryjace-tlo`, podpowiedź `--element-tekst-blady`.
- Pole wyboru Jokera: własny wygląd – biała ramka, zaznaczone wypełnione na biało z ciemnozielonym „ptaszkiem”.
- Pola punktów: klawiatura numeryczna (`inputmode`). Wartości ujemne (−100, −50) wstawiają przyciski SUPER WIN i WIN, ręcznie wpisuje się 2–300.
- Błąd: ramka `--ostatni` + komunikat pod polem.

## 10. PWA i ikona
- `theme-color` i `background_color` w manifeście: `--tlo-brzeg`. Pasek statusu iOS: `black-translucent`.
- Ikona aplikacji: zielone tło z wzorem kart, na środku litera „R” w stylu logo (wypełnienie rewersem w czerwieni, biała obwódka). Rozmiary 180 px (apple-touch-icon), 192 px, 512 px oraz wersja maskable.

## 11. Wersja aplikacji
- Źródło: pole `version` w `package.json` + data budowania, wstrzykiwane przez Vite (`define`).
- Format w stopce: `v0.9.0 · 07.12.2026`.
- Numeracja kontynuuje obecną (0.9.0 po kroku 4b) i nigdy się nie cofa. Claude Code podnosi ostatnią liczbę przy każdym pushu ze zmianą widoczną dla użytkownika, a środkową przy zakończeniu większego kroku.

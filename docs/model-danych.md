# Model danych – projekt (etap 2)

Dokument opisuje, **jak aplikacja przechowuje dane** (typy, IndexedDB, Google Sheets)
oraz **jak przenieść historię** ze starych plików Excel (`remik-import.json` i skrypt importu).

Wszystkie imiona, grupy i miejsca w przykładach są fikcyjne.

---

## 1. Zasady ogólne

| Zasada | Co to znaczy w praktyce |
|---|---|
| Źródłem prawdy są rundy | Sumy, miejsca, składy i wszystkie statystyki są **liczone** z `rundy_wyniki`, nigdy zapisywane. |
| Format długi | Jeden wiersz = jeden fakt (np. wynik jednego gracza w jednej rundzie). Żadnych kolumn „Gracz_Pkt”. |
| Stabilne, unikalne ID | ID nadawane raz i nigdy niezmieniane. ID nie jest datą. |
| Brak twardego usuwania | Usunięcie = `usunieto: true` + nowe `zmieniono`. Rekord zostaje. |
| Gotowość do synchronizacji | Każdy rekord ma `utworzono` / `zmieniono`; przy konflikcie wygrywa nowszy `zmieniono`. |
| Wiele gier jednego dnia | ID nie zależy od daty; gry z jednego dnia sortujemy po `utworzono`. |

Ten sam człowiek to zawsze **jeden** rekord `gracze`, nawet jeśli gra w kilku grupach –
dzięki temu działają statystyki globalne.

### Grupa a skład – dwa różne pojęcia

- **Grupa** („paczka”) – stała ekipa, która organizuje gry: ma swoją listę graczy
  (podpowiadaną przy zakładaniu gry) i progi punktów.
- **Skład** – faktyczny zbiór graczy, którzy zagrali w danej grze. Wynika z `gra_gracze`,
  **nie jest zapisywany**. Zwykle skład = gracze grupy, ale zdarzają się gry w innym składzie
  (mniej osób, zastępstwo, osoby z różnych grup razem).

Do gry można dodać **dowolnego** gracza, nie tylko członka grupy.

**PLAN (etap 5):** **partyjka** to grupa z `typ: 'partyjka'` (gry ze znajomymi spoza grup, własne statystyki). Jej znajomi
należą tylko do niej (`grupa_gracze` partyjki) i nie są oferowani przy zakładaniu gier grup stałych ani innych partyjek;
gracze grup stałych mogą grać w partyjce (`partyjka.md`, rozdz. 3).

---

## 2. Identyfikatory

| Rodzaj | Format | Przykład |
|---|---|---|
| Encje | przedrostek + 10 losowych znaków | `ga_7k2m9xqa4d` |
| Tabele łączące | ID złożone z kluczy, separator `:` | `ga_7k2m9xqa4d:gc_p4w8r1tz0b` |
| Wyniki rund | `graId:nrRundy:graczId` | `ga_7k2m9xqa4d:3:gc_p4w8r1tz0b` |

Przedrostki: `gr_` grupa, `gc_` gracz, `lk_` lokalizacja, `ga_` gra.
Alfabet: `0123456789abcdefghjkmnpqrstvwxyz` (bez liter mylących się z cyframi), 10 znaków
≈ 10¹⁵ możliwości – kolizja w praktyce niemożliwa.

**Dlaczego:**
- losowe ID można wygenerować offline na telefonie, bez pytania serwera;
- przedrostek ułatwia czytanie arkusza Google;
- ID złożone sprawiają, że gdy dwa urządzenia offline zapiszą wynik tego samego gracza
  w tej samej rundzie, powstaje **ten sam** rekord (nadpisanie), a nie dwa duplikaty.

**Import:** ID są deterministyczne – 10 znaków ze skrótu SHA-256 klucza źródłowego
(np. `gra|<klucz grupy>|<stare ID gry>`). Ponowne uruchomienie importu daje te same ID.

---

## 3. Typy TypeScript (`src/model/typy.ts`)

```ts
/** Pola wspólne wszystkich rekordów – potrzebne do synchronizacji */
export interface Rekord {
  id: string;
  utworzono: string;   // ISO 8601 UTC, np. "2026-12-05T20:15:00.000Z"
  zmieniono: string;   // ISO 8601 UTC; przy konflikcie wygrywa nowszy
  usunieto: boolean;   // miękkie usuwanie
}

/** Sposób zakończenia rundy przez gracza (wynika z punktów) */
export type StatusRundy = 'super_win' | 'win' | 'wyjscie' | 'bez_wyjscia';
export type StatusGry = 'w_toku' | 'zakonczona';

/** Zakresy punktów dla statusów – osobno dla każdej grupy */
export interface ProgiPunktow {
  superWin: number;      // domyślnie -100
  win: number;           // domyślnie -50
  wyjscieOd: number;     // domyślnie 2
  wyjscieDo: number;     // domyślnie 80
  bezWyjsciaOd: number;  // domyślnie 81
  bezWyjsciaDo: number;  // domyślnie 300
}

export interface Grupa extends Rekord {          // id: gr_…
  nazwa: string;
  progi: ProgiPunktow;
}

export interface Gracz extends Rekord {          // id: gc_…
  imie: string;
}

export interface GrupaGracz extends Rekord {     // id: `${grupaId}:${graczId}`
  grupaId: string;
  graczId: string;
  kolejnosc: number;     // kolejność wyświetlania na liście grupy
}

export interface Lokalizacja extends Rekord {    // id: lk_… – wspólny słownik dla wszystkich grup
  nazwa: string;
}

export interface Gra extends Rekord {            // id: ga_…
  grupaId: string;               // grupa, która organizuje grę (progi)
  data: string;                  // "RRRR-MM-DD", data lokalna bez strefy czasowej
  lokalizacjaId: string | null;
  status: StatusGry;
}

export interface GraGracz extends Rekord {       // id: `${graId}:${graczId}`
  graId: string;
  graczId: string;
  miejscePrzyStole: number | null;   // 1..n w kierunku rozdawania; null = nieznane (historia)
}

export interface RundaWynik extends Rekord {     // id: `${graId}:${nrRundy}:${graczId}`
  graId: string;
  nrRundy: number;               // 1, 2, 3…
  graczId: string;
  punkty: number;
  status: StatusRundy;
  rozdawal: boolean | null;      // null = nieznane (historia)
  joker: boolean | null;         // true = ten gracz losował przed rozdaniem i wylosował Jokera;
                                 // null = nieznane (historia i rundy sprzed wersji 0.8.0)
}
```

Tabele w arkuszu Google mają te same nazwy pól. Puste komórki = `null`,
wartości logiczne = `TRUE`/`FALSE`.

Progi są **globalne** (decyzja z 16.12.2026): `DOMYSLNE_PROGI`, bez wyboru w aplikacji; `Grupa.progi` zostaje w modelu
i arkuszu (każda grupa ma kopię domyślnych), a kod gry czyta `grupa.progi`. Ekran progów – lista życzeń po 1.0.

**PLAN (etap 5, PARTYJKA – [`partyjka.md`](partyjka.md)), dziś tego pola nie ma:** `Grupa.typ?: 'stala' | 'partyjka'`
(brak pola = `'stala'`). Bez podbijania wersji IndexedDB; kolumna `typ` w arkuszu dokłada się sama; konwersja z arkusza:
pusta komórka = `stala`, nieznana wartość = odrzucony wiersz.

**PLAN (etap 8), dziś tych pól nie ma:** licznik `gry.wersja` oraz `kto` (imię z klucza) i `zapisano`
(czas serwera) – [`synchronizacja.md`](synchronizacja.md), rozdz. 11. W których tabelach znajdą się
`kto` i `zapisano` – do sprawdzenia.

---

## 4. Reguły gry i walidacja

### Statusy (wg progów grupy organizującej grę)

| Punkty | Status | Znaczenie |
|---|---|---|
| `-100` | `super_win` | wygrana runda (sposób „super”) |
| `-50` | `win` | wygrana runda |
| `2–80` | `wyjscie` | |
| `81–300` | `bez_wyjscia` | |
| inne | — | **blokowane** |

- **Wygrana runda** = `win` albo `super_win` (różnią się tylko sposobem wygrania i punktami).
- Mniej punktów = lepiej.
- Status ustawia aplikacja na podstawie punktów – nie wybiera się go ręcznie.

### Poprawna runda

- każdy gracz gry (`gra_gracze`) ma w niej dokładnie jeden wynik;
- punkty są liczbą całkowitą z dozwolonego zakresu;
- **dokładnie jeden** gracz ma `win` albo `super_win`;
- numery rund w grze: 1, 2, 3… bez luk.

### Kolejność rozdawania

- Kolejność przy stole wpisuje się **przy zakładaniu gry** (`miejscePrzyStole`).
- Miejsce 1 rozdaje w rundzie 1; kolejne miejsca wpisuje się w kierunku, w którym przechodzi rozdawanie.
- W rundzie `n` rozdaje gracz z miejsca `((n - 1) mod liczba_graczy) + 1`.
- Przy zapisie rundy aplikacja ustawia `rozdawal: true` temu graczowi, pozostałym `false`.
- **Brak ręcznej zmiany rozdającego** – „R” to przypomnienie, zapisuje się wartość wyliczona.
- Historia z Excela: `miejscePrzyStole: null`, `rozdawal: null`.

### Joker przed rozdaniem (od wersji 0.8.0)

- Przed rozdaniem kart w każdej rundzie gracz siedzący **przed rozdającym** losuje jedną kartę z talii;
  jeśli to Joker, zatrzymuje go. Losuje miejsce `rozdający − 1`; gdy rozdaje miejsce 1 – ostatnie miejsce
  (`losujacyRundy` w `src/model/wpisRundy.ts`). Przy dwóch graczach losuje ten, który nie rozdaje.
- Przy wpisie rundy przełącznik „Joker wylosowany”. Zapis w `rundy_wyniki.joker`: `true` tylko w wierszu
  losującego, gdy wylosował Jokera; pozostałe wiersze rundy `false`. Kto losował, wynika z kolejności
  przy stole (jak rozdający), więc nie jest zapisywany osobno.
- `null` = nieznane: historia z Excela i rundy zapisane przed 0.8.0 (w IndexedDB nie mają tego pola,
  `pobierzDane` zamienia brak na `null`; w arkuszu pusta komórka). Statystyki Jokera liczą tylko rundy,
  w których `joker` nie jest `null`.
- Poprawka rundy zapisuje stan przełącznika (także w rundzie, w której był nieznany).
- Na ekranie: znaczek **„J”** przy losującym (wypełniony, gdy Joker wylosowany), w „Przebiegu gry” „J”
  przy graczu, który wylosował Jokera.

---

## 5. Wymagania do ekranu gry (etap 3)

**Zakładanie gry:** grupa → data → lokalizacja (na górze miejsca, w których grupa już grała,
można dodać nowe) → gracze (domyślnie członkowie grupy, można dodać innego gracza)
→ kolejność przy stole. Gracze: 2–8, tylko istniejący (w etapie 5 dojdzie tryb PARTYJKA z nowymi znajomymi – `partyjka.md`).
Szczegóły: `docs/synchronizacja.md`, „Nowa gra (krok 3.4)”.

**Wpisywanie rundy:**

1. Na górze numer bieżącej rundy; przy rozdającym znaczek **„R”**.
2. Przy każdym graczu przyciski **SUPER WIN** (wstawia −100) i **WIN** (wstawia −50).
3. Pozostałym graczom wpisuje się punkty (2–300).
4. **Zapisz** jest aktywne dopiero, gdy wszystkie punkty są poprawne i jest dokładnie jeden zwycięzca.
5. Zapis tworzy wiersze `rundy_wyniki` (ze statusem, `rozdawal` i `joker`) dla tej gry.
6. Przełącznik **„Joker wylosowany”** (od 0.8.0) – czy gracz siedzący przed rozdającym wylosował Jokera.

---

## 6. Statystyki (etap 4) – jak liczyć

Pełne, obowiązujące definicje: [`statystyki.md`](statystyki.md). Pierwotny zarys z etapu 2 (z widokiem
„Skład”) jest nieaktualny i został usunięty – zastąpiły go widoki globalny, grupy i miejsca.

---

## 7. IndexedDB

Biblioteka **`idb`** (mała nakładka z obsługą Promise i typów TS). Baza `remik`, wersja `1`.

| Magazyn | Klucz | Indeksy | Po co |
|---|---|---|---|
| `grupy` | `id` | – | |
| `gracze` | `id` | – | |
| `grupa_gracze` | `id` | `grupaId` | lista graczy grupy |
| `lokalizacje` | `id` | – | |
| `gry` | `id` | `grupaId`, `data`, `status` | lista gier, gra w toku |
| `gra_gracze` | `id` | `graId`, `graczId` | skład gry, gry danego gracza |
| `rundy_wyniki` | `id` | `graId` | wyniki jednej gry |
| `kolejka` | auto (`seq`) | – | zmiany czekające na wysłanie do Google Sheets (etap 3) |
| `meta` | klucz tekstowy | – | ustawienia połączenia, ID urządzenia, lista importów, ostatnie pobranie |

- Rekordy `usunieto` odfiltrowujemy w pamięci (cała historia to ok. 2–3 tys. wierszy).
- Wpis w `kolejka`: `{ seq, tabela, rekordId, rekord, dodano, blad? }` – zasady wysyłania
  i klucze `meta` (`ustawienia`, `urzadzenie`, `ostatniPing`, `importy`, `pobranie`): [`synchronizacja.md`](synchronizacja.md).
- Zmiana struktury bazy = podbicie wersji i migracja w `upgrade`.

---

## 8. Plik `remik-import.json`

```json
{
  "format": "remik-import",
  "wersja": 1,
  "wygenerowano": "2026-12-05T21:30:00.000Z",
  "zrodla": [
    { "plik": "paczka-a.xlsx", "sha256": "…", "grupaId": "gr_…", "gier": 3, "rund": 25 }
  ],
  "dane": {
    "grupy": [],
    "gracze": [],
    "grupaGracze": [],
    "lokalizacje": [],
    "gry": [],
    "graGracze": [],
    "rundyWyniki": []
  }
}
```

- `format` + `wersja` – aplikacja sprawdza je przed wczytaniem; nieznana wersja = odmowa.
- `sha256` – odcisk pliku źródłowego (z której wersji xlsx powstał import).
- Wczytanie = „wstaw albo nadpisz po `id`” → ponowne wczytanie nic nie dubluje.
  Rekord z pliku **nadpisuje lokalny tylko, gdy jego `zmieniono` nie jest starsze**
  (`plik.zmieniono >= lokalny.zmieniono`). Dzięki temu ponowny import nie cofa zmian
  zrobionych później w aplikacji; przy równym `zmieniono` wygrywa plik.
- Rekordy z importu mają `utworzono` = `zmieniono` = `<data gry>T12:00:00.000Z`,
  więc każda późniejsza zmiana w aplikacji jest „nowsza”.

**Plik zawiera prawdziwe dane – nigdy nie trafia do repo.**

---

## 9. Skrypt importu (`scripts/import-historii.ts`, `npm run import`)

Uruchamiany przez Node bez kompilacji. Zależności tylko do narzędzi: `exceljs` (odczyt xlsx),
`vitest` (testy).

### Konfiguracja lokalna (poza repo)

`C:\Projekty\remik-dane\import-config.json`; w repo tylko `scripts/import-config.example.json`
z fikcyjnymi danymi:

```json
{
  "wyjscie": "C:/Projekty/remik-dane",
  "gracze": [
    { "klucz": "ala", "imie": "Ala" },
    { "klucz": "bartek", "imie": "Bartek" }
  ],
  "grupy": [
    {
      "klucz": "paczka-a",
      "nazwa": "Paczka A",
      "plik": "C:/Projekty/remik-dane/paczka-a.xlsx",
      "kolumny": { "Ala": "ala", "Bartek": "bartek" }
    }
  ],
  "lokalizacje": { "KAWIARNIA TESTOWA": "Kawiarnia Testowa" }
}
```

- `kolumny` – nagłówek kolumny w Excelu → `klucz` gracza; ten sam klucz w dwóch plikach = ta sama osoba.
- `lokalizacje` – poprawiona pisownia nazw; ta sama nazwa w różnych plikach = jedna lokalizacja.
- `scalGry` (opcjonalne) – poprawki błędów w starych plikach, bez ruszania Excela:

  ```json
  "scalGry": [
    { "grupa": "paczka-a", "gra": "20240301", "dolacz": "20240302", "zmieniono": "2024-04-01T10:00:00.000Z" }
  ]
  ```

  Gra `dolacz` to dalszy ciąg gry `gra` (np. gra przeciągnęła się po północy i w Excelu
  zapisano ją jako dwie). Jej rundy dopisujemy na końcu gry `gra` (numery n+1, n+2…),
  a ją samą – ze składem i wynikami – zapisujemy jako `usunieto: true` z czasem `zmieniono`.
  Dzięki temu po ponownym wczytaniu pliku znika też z telefonu, który miał ją wcześniej.
  `zmieniono` = chwila dodania poprawki; musi być późniejsze niż dołączana gra.
  Gra scalona jest w raporcie porównywana z sumą obu wierszy `BAZA_GIER` (bez miejsc).

### Kroki

1. **Odczyt** arkuszy `BAZA_RUND` i `BAZA_GIER`. Graczy rozpoznajemy po nagłówkach
   `*_Status` / `*_Pkt` – w kodzie nie ma żadnych imion.
2. **Poprawki** `scalGry`, potem **walidacja** każdej rundy wg rozdziału 4 (statusy ujednolicone: wielkość liter, polskie znaki).
   Błąd zatrzymuje import z numerem wiersza.
3. **Budowa rekordów:**
   - grupa i `grupa_gracze` (`kolejnosc` = kolejność kolumn),
   - gracze scaleni po `klucz`,
   - lokalizacje scalone po nazwie (z `BAZA_GIER.Miejsce_Rozgrywki`),
   - gry: data ze starego ID (`RRRRMMDD`, sprawdzona z kolumną `Data`), lokalizacja z `BAZA_GIER`, status `zakonczona`,
   - `gra_gracze` z `miejscePrzyStole: null`,
   - `rundy_wyniki` z `rozdawal: null` i `joker: null`.
4. **Raport niezgodności** (`remik-import-raport.txt`): sumy, liczba rund i miejsca policzone
   z rund porównane z `BAZA_GIER`. Rundy wygrywają; raport tylko informuje.
5. **Zapis** `remik-import.json` i raportu do folderu `wyjscie` (poza repo) + podsumowanie w konsoli.

### Testy

Logika (walidacja, statusy, sumy, miejsca, ID) oddzielona od odczytu xlsx – testowana
na fikcyjnych wierszach zapisanych w kodzie testu, bez żadnego pliku Excel.

---

## 10. Wnioski z analizy historii (bez danych)

- Rundy są spójne: statusy zgodne z punktami, zawsze jeden zwycięzca, numeracja bez luk.
- Sumy punktów i liczby statusów z rund zgadzają się z dawnym arkuszem statystyk.
- `BAZA_GIER` ma kilka nieaktualnych sum, przez co dawne statystyki miejsc nieznacznie
  różnią się od policzonych z rund – obowiązuje wersja z rund.
- Statusy w Excelu mają różną pisownię (wielkie/małe litery) – import je ujednolica.
- Stare ID gier to daty (`RRRRMMDD`) – zastępujemy je nowymi ID, datę zapisujemy w polu `data`.
- Stare pliki (Excel, arkusze Google) zostają bez zmian jako archiwum – nic nie trzeba w nich poprawiać.

---

## 11. Rejestr decyzji (2026-12-05)

| # | Temat | Decyzja |
|---|---|---|
| 1 | Progi grupy | Progi = zakresy punktów statusów (−100 super win, −50 win, 2–80 wyjście, 81–300 bez wyjścia), ustawiane per grupa. Super win i win = wygrana runda innym sposobem. |
| 2 | Te same osoby w kilku plikach | Jeden rekord `gracze` na osobę. Statystyki globalne. ~~Osobno dla każdego składu graczy.~~ **Nieaktualne:** zamiast składów są widoki grupy i miejsca (`statystyki.md`). |
| 3 | Gry w innym składzie | Zdarzają się. Grupa = paczka organizująca grę; skład = faktyczni gracze (`gra_gracze`); do gry można dodać dowolnego gracza. |
| 4 | Lokalizacje | Wspólny słownik (bez przypisania do grupy). W imporcie lokalizacja pochodzi z `BAZA_GIER`. Statystyki miejsc liczone z filtrem grupy albo globalnie. |
| 5 | Remisy | Ranking „1, 1, 3, 4”. |
| 6 | Kolejność przy stole | Wpisywana przy zakładaniu gry, w kierunku rozdawania; miejsce 1 rozdaje w rundzie 1. |
| 7 | Rozdający | Wyliczany z kolejności, zapisywany w `rundy_wyniki.rozdawal`; bez ręcznej zmiany. Historia: nieznany (`null`). |
| 8 | Wpisywanie rundy | Przyciski SUPER WIN / WIN, punkty dla pozostałych, „Zapisz” tylko dla poprawnej rundy. |
| 9 | `BAZA_GIER` | Tylko raport niezgodności + źródło lokalizacji. Sumy i miejsca zawsze z rund. |
| 10 | ID | Losowe z przedrostkiem; złożone w tabelach łączących; deterministyczne w imporcie. |
| 11 | Dane prywatne | Plik importu, raport i konfiguracja tylko poza repo; w repo wyłącznie fikcyjne przykłady. |
| 12 | Wczytywanie importu | Rekord z pliku nadpisuje lokalny tylko, gdy jego `zmieniono` nie jest starsze (test w `src/model/scalanie.test.ts`). |
| 13 | Błędy w historii | Poprawiane w lokalnej konfiguracji importu (`scalGry`), nie w Excelu. Gra dołączona do innej zostaje w imporcie jako usunięta, żeby zniknęła z telefonu. |
| 14 | Joker (2026-12-06) | Gracz przed rozdającym losuje kartę przed rozdaniem; wylosowany Joker zapisany w `rundy_wyniki.joker` (true u losującego). Losujący wyliczany z kolejności przy stole, bez osobnego pola. Historia i rundy sprzed 0.8.0: `null`. |

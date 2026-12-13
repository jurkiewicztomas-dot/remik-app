# Synchronizacja – projekt (etap 3)

Dokument opisuje, **jak telefon wymienia dane z Arkuszem Google** (API w Apps Script),
jak kolejka offline chroni przed utratą danych i w jakich krokach powstaje etap 3.
Typy rekordów i magazyny IndexedDB: [`model-danych.md`](model-danych.md).

Wszystkie imiona, grupy i miejsca w przykładach są fikcyjne.

---

## 1. Zasady ogólne

| Zasada | Co to znaczy w praktyce |
|---|---|
| Źródło prawdy | Arkusz Google + skrypt Apps Script (API zwracające JSON). |
| Telefon | IndexedDB = kopia robocza + kolejka zmian do wysłania (działa offline). |
| Zapis zmiany | Każdy zapis w aplikacji = rekord w IndexedDB **i** wpis w `kolejka` w **jednej transakcji** – albo oba, albo nic. |
| Usunięcie z kolejki | Wpis znika **dopiero po potwierdzeniu serwera** (wynik `przyjety` albo `starszy` dla jego `seq`). |
| Konflikty | Wygrywa nowszy `zmieniono`; przy równym – przychodzący (jak przy imporcie). Zmiana planowana w etapie 7 (rozdz. 11). |
| Brak twardego usuwania | Także w arkuszu: usunięcie = `usunieto: true`, wiersz zostaje. |

Wczytanie pliku importu też jest „zapisem w aplikacji”: rekordy, które import faktycznie
wstawił albo nadpisał, trafiają do kolejki w tej samej transakcji (wdrożenie w kroku 3.2).
Tak historia trafi do właściwego arkusza w kroku 3.7.

---

## 2. API (Apps Script, `apps-script/remik-api.gs`)

### Transport

- Tylko **`doPost`** (brak `doGet` – wejście na adres w przeglądarce nic nie zwraca).
- Zapytanie wysyłane z `Content-Type: text/plain;charset=utf-8`. To „proste zapytanie”
  w rozumieniu CORS – przeglądarka nie wysyła zapytania wstępnego (OPTIONS), którego
  Apps Script nie obsługuje. Treść i tak jest JSON-em.
- Klucz jest w **treści** zapytania, nigdy w adresie (adresy trafiają do logów i historii).
- Wdrożenie: „Aplikacja internetowa”, wykonywana jako właściciel, dostęp „Każdy”.
  Dostęp „Każdy” jest konieczny, bo aplikacja na telefonie nie loguje się do Google;
  przed obcymi chroni klucz.

### Format

Zapytanie:

```json
{ "wersja": 1, "klucz": "…", "urzadzenie": "ur_k2m9xqa4dp", "akcja": "ping", "dane": null }
```

Odpowiedź – zawsze JSON:

```json
{ "ok": true, "...": "pola zależne od akcji" }
{ "ok": false, "blad": "opis błędu po polsku" }
```

- `wersja` – wersja protokołu; serwer odrzuca inną niż obsługiwana.
- `urzadzenie` – losowe ID telefonu (`ur_` + 10 znaków), nadawane przy pierwszym
  uruchomieniu i trzymane w `meta`. Trafia do dziennika (`_dziennik`), żeby było wiadomo,
  który telefon co zapisał.

### Akcje

| Akcja | `dane` | Odpowiedź (`ok: true`) |
|---|---|---|
| `ping` | – | `arkusz` (nazwa pliku arkusza), `czasSerwera` (ISO UTC), `wersjaApi` |
| `zapisz` | `[{ seq, tabela, rekord }]`, najwyżej **500** wpisów | `czasSerwera`, `wyniki: [{ seq, wynik, powod? }]` – **dla każdego `seq`** |
| `pobierz` | – | `czasSerwera`, `dane: { <tabela>: [ { <pole>: <tekst> } ] }` – wszystko, **także `usunieto`** |
| `karty` | `{ zdjecie }` – JPEG w base64, do 2 MB | `model`, `karty: [{figura, kolor, niepewna, uwaga?}]`, `zuzycie: {wejscie, wyjscie}` (etap 4K, opis niżej) |

Wyniki `zapisz`:

| Wynik | Kiedy | Co robi aplikacja |
|---|---|---|
| `przyjety` | rekord zapisany (nowy albo `zmieniono` ≥ tego w arkuszu) | usuwa wpis z kolejki **po `seq`** |
| `starszy` | w arkuszu jest nowsza wersja rekordu | usuwa wpis po `seq` (nowszą wersję przyniesie `pobierz`) |
| `odrzucony` + `powod` | błędny wpis: nieznana tabela, brak `id`, złe `zmieniono`, `zmieniono` z przyszłości | wpis **zostaje**, oznaczony błędem; nie blokuje innych |

Zasady serwera przy `zapisz`:

- **upsert po `id`**: nowy wiersz albo nadpisanie istniejącego, gdy przychodzące
  `zmieniono` nie jest starsze;
- odrzuca `zmieniono` późniejsze niż **zegar serwera + 5 min** (zepsuty zegar telefonu
  nie może „zabetonować” rekordu na przyszłość);
- **LockService** – jeden zapis naraz; brak blokady w ciągu 30 s → `ok: false`
  (aplikacja spróbuje później, kolejka bez zmian);
- **zapis blokowy**: zmienione wiersze nadpisywane w miejscu, nowe dopisywane jednym
  `setValues`; `SpreadsheetApp.flush()` **przed** wysłaniem odpowiedzi;
- więcej niż 500 wpisów, wpis bez całkowitego `seq` albo powtórzony `seq` → `ok: false`
  (aplikacja wysyła paczkami po 500);
- wpisy przetwarzane są **w kolejności z paczki**; dwa wpisy tego samego `id` w jednej paczce
  dają jeden wiersz (wygrywa nowszy `zmieniono`, starszy dostaje `starszy`);
- zmienione wiersze zapisywane są odcinkami kolejnych numerów (jedno `setValues` na odcinek),
  nowe wiersze – jednym `setValues` na tabelę, ze wcześniej ustawionym formatem tekstowym;
- po wyjątku w trakcie zapisu odpowiedź to `ok: false`, a ponowne wysłanie tej samej paczki
  jest bezpieczne (upsert po `id` jest idempotentny) – dlatego kolejka zostaje bez zmian.

### Odczyt kart ze zdjęcia (`karty`, etap 4K)

- Ta sama autoryzacja co reszta akcji (klucz aplikacji w treści). Klucz do API Claude
  (`ANTHROPIC_API_KEY`) tylko w Script Properties.
- Model `claude-sonnet-5-5`, effort `medium`, prompt systemowy stały (`PROMPT_KART`), kształt odpowiedzi
  wymuszony schematem JSON. **Bez modelu zapasowego** – przy odmowie błąd i ręczne wpisywanie.
- Model tylko czyta karty; sumę i dopłatę liczy aplikacja (`src/model/punktyKart.ts`).
- Limity: JPEG do 2 MB, 60 s na odpowiedź Claude, **30 zdjęć dziennie** (`LICZNIK_KART`; liczy się każde
  zdjęcie wysłane do Claude, także nieudane).
- Zdjęcie nie trafia do arkusza, `_dziennik`, właściwości ani logów; w komunikatach błędów nie ma treści
  wyjątków sieci (mogłyby zawierać klucz). Zdjęcie dostaje Anthropic i przetwarza według własnych zasad.
- Błąd po odpowiedzi modelu (odmowa, ucięcie, zły format, brak kart) też ma `zuzycie` – takie zapytanie
  kosztuje.
- Aplikacja: przed wysłaniem zmniejsza zdjęcie (dłuższy bok 1600 px, JPEG), czeka na odpowiedź do 90 s,
  a odpowiedź o innym kształcie niż wyżej traktuje jako błąd. Zapytanie nie idzie przez kolejkę –
  bez sieci przycisk 📷 jest nieaktywny. „Spróbuj ponownie” wysyła to samo zdjęcie jeszcze raz
  (liczy się do limitu).
- Próba z komputera: `npm run test-karty` (`apps-script/README.md`, sekcja I).

### Jak aplikacja ocenia odpowiedź

Sukces **tylko** gdy odpowiedź jest poprawnym JSON-em z `ok: true` **i** (dla `zapisz`)
zawiera wynik dla **każdego** wysłanego `seq`. Każdy inny przypadek = błąd, kolejka bez zmian:

- strona HTML (np. logowanie Google, błąd wdrożenia, limit Google),
- błąd sieci, przekroczony czas, kod HTTP inny niż 2xx,
- `ok: false`,
- brak wyniku dla któregoś `seq` (ten wpis zostaje w kolejce).

Wpisy usuwane są **zawsze po `seq`** – nigdy po `rekordId` i nigdy cała kolejka naraz.
Jeśli w czasie wysyłania rekord zmieni się jeszcze raz, nowa zmiana ma nowy `seq`
i zostaje w kolejce.

### Pobieranie (krok 3.3)

Serwer (`pobierz`): czyta 7 tabel pod tą samą blokadą co zapis (spójny obraz), zwraca **wszystkie**
wiersze, także z `usunieto`, jako `{pole: tekst}`. Puste komórki są pomijane (brak pola = pusta
komórka), wiersze bez `id` także. Niczego nie zapisuje (też do `_dziennika`).

Aplikacja:

- **Konwersja** (`src/sync/konwersja.ts`): teksty → typy wg schematu pól (liczby całkowite,
  `TRUE`/`FALSE`, `null` z pustej komórki tam, gdzie wolno, `progi` z JSON-a), z walidacją
  (wymagane pola, daty, `status`, `data` jako `RRRR-MM-DD`). Test kontraktowy w
  `apps-script/remik-api.test.ts` zapisuje rekordy prawdziwym kodem `.gs`, czyta je z `pobierz`
  i wymaga identycznych rekordów po konwersji.
- **Wiersz niemożliwy do bezpiecznego odczytania** jest pomijany i zgłaszany w Ustawieniach
  (tabela, `id`, powód); reszta danych wchodzi. Odpowiedź bez kompletu tabel = błąd całego
  pobrania, nic nie wchodzi.
- **Scalanie** (jedna transakcja, wszystko albo nic): rekord z arkusza wchodzi, gdy lokalnego nie
  ma albo jego `zmieniono` jest **ściśle nowsze**. Lokalna, jeszcze niewysłana zmiana ma nowszy
  `zmieniono`, więc nigdy nie jest nadpisana.
- **Pobrane rekordy nie trafiają do kolejki** (to byłoby odsyłanie arkuszowi jego własnych danych).
- Przed pobraniem aplikacja próbuje wysłać kolejkę; błąd wysyłki nie przerywa pobierania.
- Wynik zapisany w `meta.pobranie` (`czas`, `czasSerwera`, liczby nowe / zaktualizowane / bez zmian).

**Kiedy pobiera:** (1) pierwsze uruchomienie – telefon jest zupełnie pusty (brak danych, kolejki
i wcześniejszego pobrania), a adres i klucz są wpisane: przy starcie aplikacji oraz po „Zapisz”
i „Sprawdź połączenie”; (2) ręcznie: **Pobierz z arkusza** w Ustawieniach albo **Aktualizuj** w HISTORII (od 0.10.3, to samo
pobranie; wynik pokazuje się nad listą gier). Pobierania w tle
(np. przy każdym starcie, dla drugiego urządzenia) na razie nie ma – planowane w etapie 7 (rozdz. 11).

### Kiedy aplikacja wysyła kolejkę (krok 3.2)

- po zapisie zmiany (z opóźnieniem 1,5 s, żeby zebrać kilka zmian w jedną wysyłkę),
- przy starcie aplikacji, po powrocie internetu (`online`) i po powrocie do aplikacji
  (`visibilitychange`),
- na żądanie: **Wyślij teraz** w Ustawieniach,
- po błędzie ponawia po 60 s.

Dwie wysyłki naraz są zablokowane; zmiana, która dojdzie w trakcie wysyłki, dostaje kolejny
przebieg zaraz po niej. Limit czasu jednego zapytania `zapisz`: 60 s (zimny start Apps Script
+ zapis 500 wpisów).

Wpis oznaczony błędem (`odrzucony`) **nie jest wysyłany automatycznie** – serwer odrzuciłby go
w kółko. Wraca do wysyłania po kliknięciu **Ponów błędne** w Ustawieniach (po naprawie przyczyny,
np. poprawie zegara telefonu). Powód błędu widać w Ustawieniach pod paskiem stanu.

### Zegar

- `ping` zwraca `czasSerwera`. Aplikacja liczy różnicę względem środka czasu zapytania
  i **ostrzega przy różnicy > 2 min** (prośba o automatyczną datę i godzinę w telefonie).
- Serwer odrzuca rekordy ze `zmieniono` > zegar serwera + 5 min (patrz wyżej).

---

## 3. Arkusz

- Jedna zakładka na tabelę, nazwy jak magazyny IndexedDB: `grupy`, `gracze`,
  `grupa_gracze`, `lokalizacje`, `gry`, `gra_gracze`, `rundy_wyniki`.
- Wiersz 1 = nazwy pól. **Kolumny szukane po nazwie nagłówka**, nie po pozycji –
  można je przestawiać. Nieznane pole rekordu → nowa kolumna na końcu.
- **Całe kolumny w formacie tekstowym** (`@`) – arkusz nie zamienia `2024-03-01` na datę,
  a `007` na liczbę. Nowe wiersze też dostają format tekstowy przed zapisem.
- Zapis wartości w komórce (robi serwer): tekst bez zmian, liczba → tekst, `true`/`false`
  → `TRUE`/`FALSE`, `null` → pusta komórka, obiekt (np. `progi`) → JSON.
- `pobierz` zwraca komórki jako tekst; z powrotem na liczby, wartości logiczne, `null`
  i obiekty zamienia **aplikacja** (zna typy pól).
- **Nigdy `clear()`** ani usuwanie wierszy przez skrypt.
- Zakładka **`_dziennik`** – tylko dopisywanie, po jednym wierszu na każdy wpis `zapisz`:
  `czas` (serwera), `urzadzenie`, `tabela`, `id`, `zmieniono`, `wynik` (z powodem
  odrzucenia), `rekord` (JSON). Pozwala odtworzyć każdą zmianę.
- Zakładki i nagłówki tworzy funkcja `przygotuj()` (uruchamiana ręcznie w edytorze;
  można ją uruchomić wiele razy – nic nie kasuje).

---

## 4. Klucz, adres i ustawienia w telefonie

- Klucz: losowy (32 znaki z alfabetu ID, w grupach po 4), generowany przez `przygotuj()`
  i trzymany w **Script Properties** (Ustawienia projektu → Właściwości skryptu).
  `nowyKlucz()` wymienia go, gdyby wyciekł.
- Adres API i klucz użytkownik wpisuje w aplikacji (ekran Ustawienia) → `meta.ustawienia`.
  **Nigdy w repo.**
- Serwer porównuje klucz w stałym czasie (bez zdradzania, ile znaków się zgadza).

Klucze w `meta`:

| Klucz | Wartość |
|---|---|
| `ustawienia` | `{ adresApi, klucz }` |
| `urzadzenie` | ID telefonu `ur_…` |
| `ostatniPing` | `{ arkusz, czas }` – ostatnie udane połączenie |
| `importy` | lista wczytanych importów (etap 2) |
| `pobranie` | ostatnie pobranie z arkusza: `{ czas, czasSerwera, nowe, zaktualizowane, bezZmian }` |

---

## 5. Bezpieczeństwo danych w telefonie

- Przy starcie aplikacja prosi o **pamięć trwałą** (`navigator.storage.persist()`), żeby
  system nie usunął IndexedDB przy braku miejsca. Wynik widać w Ustawieniach.
- **Pasek stanu** (krok 3.2): nazwa arkusza, „czeka: N”, wiek najstarszej niewysłanej
  zmiany, liczba błędów (wpisy `odrzucony`, ostatni błąd wysyłania). Od 0.10.2 jest w Ustawieniach
  (sekcja „Synchronizacja”). Ekran główny ma w stopce tylko krótki stan, np. „3 w kolejce”
  (`src/sync/stopka.ts`, tabela stanów: `docs/etap-4w.md`, rozdz. 3); dotknięcie otwiera Ustawienia.
- **„Wyczyść dane”** (krok 3.3, Ustawienia → „Strefa ryzyka”): najpierw synchronizacja (wysyłka
  kolejki); gdy w kolejce cokolwiek zostaje (także wpisy z błędem) – **blokada**, obejście tylko
  po wpisaniu słowa **USUŃ** (przycisk jest wyłączony, dopóki słowo się nie zgadza). Przy pustej
  kolejce wystarczy jedno potwierdzenie. Czyszczenie kasuje dane gry, kolejkę, adres API, klucz,
  nazwę arkusza i historię importów/pobrań; zostaje tylko ID urządzenia – telefon jest „jak nowy”.
  Stan kolejki jest sprawdzany **wewnątrz** transakcji czyszczącej, więc zmiana zapisana w ostatniej
  chwili nie przepadnie po cichu (bez wymuszenia transakcja kończy się błędem i nic nie kasuje).
  Dane z arkusza wracają po ponownym wpisaniu adresu i klucza (pierwsze uruchomienie).
- Wpis w kolejce: `{ seq, tabela, rekordId, rekord, dodano, blad? }` (`blad` – powód
  odrzucenia przez serwer).

---

## 6. Gra w aplikacji – zasady zmian

- Grę można **usunąć** (miękko, po potwierdzeniu): gra, jej `gra_gracze` i `rundy_wyniki`
  dostają `usunieto: true`.
- **Edycja rund tylko w grze w toku.** Gra zakończona jest tylko do odczytu.
- **Cofnąć można tylko ostatnią rundę** (jej wyniki dostają `usunieto: true`; ponowny zapis
  tej rundy nadpisuje te same ID – `graId:nrRundy:graczId`).
- Koniec gry = `status: 'zakonczona'`. **Wznowić** (z powrotem `w_toku`) można tylko grę założoną
  najwyżej **24 godziny** wcześniej (liczone od `utworzono` gry).

---

## 7. Arkusz testowy i przejście na właściwy

- Najpierw pracujemy na **arkuszu testowym** („Remik TEST”). Od kroku 3.7 telefon działa na
  właściwym arkuszu **„Remik”**; testowy zostaje do testów z komputera (`npm run dev`).
- Przed przejściem na właściwy arkusz **czyścimy dane w telefonie** („Wyczyść dane”),
  żeby testowe gry nie trafiły do prawdziwego arkusza.
- Krok 3.7:
  - **pełny test** całego przepływu na arkuszu testowym – lista kontrolna
    [`docs/test-3.7.md`](test-3.7.md);
  - **świeży eksport** starych arkuszy tuż przed przejściem (archiwum, poza repo:
    `C:\Projekty\remik-dane\archiwum\RRRR-MM-DD\`);
  - **codzienna kopia** arkusza na Drive (wyzwalacz czasowy, zostaje 30 ostatnich) – opis niżej;
  - test „nowego telefonu”: usunięcie ikony z ekranu początkowego, ponowne dodanie,
    wpisanie ustawień i pobranie danych.
- Przejście krok po kroku: [`apps-script/README.md`](../apps-script/README.md), sekcja H. Gry zapisane
  w aplikacji na arkuszu testowym **nie przechodzą** do właściwego (telefon jest czyszczony,
  a do nowego arkusza trafia tylko import historii).

### Kopie zapasowe (`apps-script/remik-kopie.gs`)

- **Osobny projekt** Apps Script („Remik Kopie”, samodzielny, bez wdrożenia). Kopiowanie plików wymaga
  uprawnienia do całego Dysku; API jest wdrożone dla „Każdy” i zostaje przy `@OnlyCurrentDoc`.
- Arkusz wskazuje właściwość skryptu `ID_ARKUSZA` (ID albo cały adres); ID folderu skrypt zapisuje
  sam w `ID_FOLDERU`. Żadne z nich nie trafia do repo.
- `kopiaZapasowa()` – kopia do folderu „Remik – kopie zapasowe” pod nazwą „Remik kopia RRRR-MM-DD”
  (data w strefie projektu, Europe/Warsaw); drugiej kopii tego samego dnia nie robi. Zostaje 30 najnowszych
  kopii, starsze trafiają do **kosza Dysku** (bez trwałego usuwania). Rusza tylko arkusze z folderu kopii
  o nazwie pasującej do wzoru.
- `wlaczKopie()` – jeden aktywator dziennie (3:00–4:00), przy ponownym uruchomieniu nie dubluje; od razu
  robi pierwszą kopię (błąd ustawień wychodzi od razu). `wylaczKopie()` usuwa aktywator, kopie zostają.
- Kopia zawiera kod API (Google kopiuje skrypt z arkuszem), ale bez wdrożenia – nie ma adresu.
- Test: `apps-script/remik-kopie.test.ts` (atrapa Dysku i aktywatorów, jak `remik-api.test.ts`).

---

## 8. Kroki etapu 3

| Krok | Zakres |
|---|---|
| 3.1 ✅ | API: `ping`, zakładki i klucz (`przygotuj`). Aplikacja: ekran Ustawień (adres, klucz, „Sprawdź połączenie”, ID urządzenia, pamięć trwała). |
| 3.2 ✅ | Wysyłanie i kolejka (`zapisz`, `_dziennik`), import do kolejki, pasek stanu, testy (poniżej). Sprawdzone na arkuszu testowym. |
| 3.3 ✅ | Pobieranie (`pobierz`) i pierwsze uruchomienie (pusty telefon → pobranie wszystkiego), „Wyczyść dane”. Sprawdzone: test „nowego telefonu”. |
| 3.4 ✅ | Nowa gra (grupa, data, lokalizacja, gracze, kolejność przy stole) – opis niżej. Sprawdzone na iPhonie. |
| 3.5 ✅ | Wpis rundy (SUPER WIN / WIN, punkty, „R”, „Zapisz” tylko dla poprawnej rundy) – opis niżej. Sprawdzone na iPhonie. |
| 3.6 ✅ | Poprawka rund w grze w toku, cofnięcie ostatniej rundy, koniec i wznowienie gry, usunięcie gry – opis niżej. Sprawdzone na iPhonie i w arkuszu testowym. |
| 3.7 ✅ | Pełny test (`docs/test-3.7.md`), codzienna kopia arkusza (`remik-kopie.gs`, osobny projekt), przejście na właściwy arkusz (`apps-script/README.md`, sekcje G i H). Sprawdzone na iPhonie: test przeszedł, telefon na arkuszu „Remik”, kopie włączone, „nowy telefon” OK. |

### Nowa gra (krok 3.4)

- Ekran `src/NowaGra.tsx` (przycisk „Nowa gra”), logika w `src/model/nowaGra.ts` (testy w `nowaGra.test.ts`).
- Grupa domyślnie = grupa ostatniej gry; data = dziś (lokalna), w jednym dniu może być wiele gier;
  miejsce nieobowiązkowe – na górze miejsca, w których grupa już grała (najczęstsze pierwsze),
  potem reszta słownika alfabetycznie, można dodać nowe (nazwa zgodna z istniejącą, bez względu
  na wielkość liter, używa istniejącego miejsca – bez duplikatu).
- Gracze: domyślnie członkowie grupy, można odznaczyć i dodać dowolnego istniejącego gracza
  (nowi gracze – etap 5). 2–8 graczy (stałe `MIN_GRACZY`, `MAX_GRACZY`). Kolejność przy stole
  = kolejność na liście (▲▼), pierwszy rozdaje w rundzie 1.
- Zapis jedną transakcją przez `zapiszRekordy`: `gry` (`w_toku`), `gra_gracze` (`miejscePrzyStole` 1…n)
  i – tylko przy nowym miejscu – `lokalizacje`. Zmiana Apps Script nie jest potrzebna.
- Gra w toku na liście: znaczek „w toku”, a bez rund – gracze w kolejności przy stole (R przy pierwszym).
  Do kroku 3.5 nie ma ekranu gry, a do 3.6 nie da się jej usunąć.

### Wpis rundy (krok 3.5)

- Ekran gry `src/EkranGry.tsx` (przycisk „Otwórz grę” przy grze w toku; po założeniu gry otwiera się
  od razu), logika w `src/model/wpisRundy.ts` (testy w `wpisRundy.test.ts`). Gry historyczne
  (bez kolejności przy stole) nie mają tego ekranu.
- Numer rundy = największy zapisany numer + 1. Rozdaje miejsce `((n − 1) mod liczba graczy) + 1`
  (znaczek „R” i `rozdawal: true` tylko u rozdającego).
- Przyciski SUPER WIN / WIN wpisują progi grupy (−100 / −50); dotknięte drugi raz czyszczą pole.
  Pozostałym wpisuje się punkty; status wynika z punktów. „Zapisz rundę” jest aktywne tylko, gdy
  każdy gracz ma dozwolone punkty (`statusZPunktow`) i jest dokładnie jeden zwycięzca
  (`bledyRundy` – te same reguły co przy imporcie).
- Zapis: wszystkie wiersze rundy jedną transakcją przez `zapiszRekordy` (runda trafia do kolejki
  w całości albo wcale); podwójne dotknięcie jest zablokowane. Zmiana Apps Script nie jest potrzebna.
- Podsumowanie (0.6.1): tabela pod formularzem, nad „Przebiegiem gry”: gracze w kolumnach, wiersze =
  miejsce, suma i liczba zakończeń rundy każdym sposobem (SUPER WIN / WIN / wyjście / bez wyjścia).
  Liczone z rund tej jednej gry (`widokGry`), nic nie jest zapisywane; statystyki z wielu gier – etap 4.
- Joker (0.8.0): przełącznik „Joker wylosowany” pod listą graczy; losuje gracz przed rozdającym
  (znaczek „J”). Pole `joker` w `rundy_wyniki` – opis w `docs/model-danych.md`, rozdz. 4. W arkuszu kolumna
  `joker` powstaje sama przy pierwszym zapisie (nieznane pole → nowa kolumna), więc nowe wdrożenie
  Apps Script nie jest potrzebne; `remik-api.gs` ma ją na liście tylko dla porządku kolumn w nowym arkuszu.
- Poza zakresem (krok 3.6): edycja, cofnięcie ostatniej rundy, koniec i usunięcie gry.
- Odłożone pomysły (nowy gracz, „Szybka gra”, „+ Dodaj grupę”, zmiana nazwy grupy): rozdział 10.

### Zmiany gry (krok 3.6)

- Logika w `src/model/zmianyGry.ts` (testy w `zmianyGry.test.ts`), ekran – `src/EkranGry.tsx`. Każda zmiana
  to rekordy zapisane jedną transakcją przez `zapiszRekordy` (rekordy + kolejka). Zmiana Apps Script
  nie jest potrzebna – dla serwera to zwykły upsert z nowszym `zmieniono`.
- **Czas zmiany** (`czasZmiany`): „teraz”, ale zawsze co najmniej 1 ms po najpóźniejszym `zmieniono`
  zmienianych rekordów – po cofnięciu zegara telefonu zmiana i tak wygra ze swoją poprzednią wersją.
- **Poprawka rundy** (✎ przy każdej rundzie w „Przebiegu gry”, tylko gra w toku): formularz u góry
  zmienia się w „Poprawka rundy N” z obecnymi punktami i „R” rozdającego tej rundy. Te same reguły
  co przy wpisie; „Zapisz poprawkę” aktywne tylko dla poprawnej i zmienionej rundy. Zapisywana jest cała
  runda: zostają ID, `utworzono` i `rozdawal`, zmieniają się `punkty`, `status`, `joker`, `zmieniono`. Formularz
  nowej rundy ma osobny stan – wpisane w nim punkty nie przepadają w trakcie poprawki.
- **Cofnij rundę N** (tylko ostatnia, z potwierdzeniem): wyniki rundy dostają `usunieto: true`; formularz
  nowej rundy znów ma numer N i jest pusty.
- **Zakończ grę** (z potwierdzeniem): `status: 'zakonczona'`. Niedostępne dla gry bez rund (taką się usuwa)
  i gdy w formularzu są wpisane, niezapisane punkty (to samo dotyczy cofnięcia rundy).
- **Wznów grę**: przy grze zakończonej, tylko do 24 h od jej założenia (`OKNO_WZNOWIENIA_MS`); ekran pokazuje
  termin. Przycisk widać według czasu otwarcia ekranu, a `wznowGre` sprawdza okno jeszcze raz w chwili zapisu.
- **Usuń grę…** (gra w toku albo zakończona, z potwierdzeniem: data i liczba rund): gra, jej `gra_gracze`
  i `rundy_wyniki` dostają `usunieto: true` z jednym `zmieniono`; powrót tam, skąd otwarto grę (ekran główny
  albo HISTORIA). Gier z historii (bez
  kolejności przy stole) aplikacja nie usuwa – poprawia się je w `import-config.json`.
- Lista gier: przy zakończonej grze z aplikacji przycisk „Pokaż grę” (podgląd, wznowienie, usunięcie).
- W trakcie poprawki rundy przyciski cofania, końca i usunięcia gry są ukryte.

### Testy vitest w kroku 3.2

Aplikacja (`src/sync/wysylka.test.ts`, logika bez IndexedDB):

- edycja rekordu **w trakcie** wysyłania nie znika z kolejki (nowy `seq` zostaje);
- odpowiedź HTML = błąd, kolejka bez zmian; to samo przy błędzie sieci i `ok:false`;
- brak wyniku dla któregoś `seq` = ten wpis zostaje (także wynik o nieznanej wartości
  albo cudzym `seq`);
- usuwanie po `seq`, nie po `rekordId`;
- `odrzucony` nie blokuje kolejnych wpisów (one są usuwane, on zostaje z błędem)
  i nie jest wysyłany ponownie, dopóki nie zostanie „ponowiony”;
- paczki po 500; błąd w drugiej paczce nie cofa potwierdzonej pierwszej.

Serwer (`apps-script/remik-api.test.ts`, kod `.gs` uruchamiany na atrapie arkusza):
upsert i `starszy`, odrzucenie `zmieniono` z przyszłości, kolumny po nazwie (także po
przestawieniu) i nowe kolumny, format tekstowy, zapis odcinkami, `_dziennik`, blokada,
`flush()` na końcu, brak `clear()`/usuwania w kodzie.

Zapis `rekord + wpis kolejki` w jednej transakcji (`zapiszRekordy`, `wczytajImport`) jest
sprawdzony ręcznie w przeglądarce – testy w Node nie mają IndexedDB.

---

## 9. Rejestr decyzji (2026-12-06)

Uzupełnienie z kroku 3.2 – tabela poniżej, wiersze 12–14.

| # | Temat | Decyzja |
|---|---|---|
| 1 | Źródło prawdy | Arkusz Google + Apps Script. Telefon: IndexedDB + kolejka w jednej transakcji. |
| 2 | Transport | Tylko `doPost`, `text/plain` (CORS bez zapytania wstępnego), klucz w treści. |
| 3 | Akcje | `ping`, `zapisz` (upsert, LockService, zapis blokowy, paczki po 500, wynik dla każdego `seq`), `pobierz` (wszystko, też usunięte). |
| 4 | Ocena odpowiedzi | Sukces tylko przy JSON z `ok: true` i wyniku dla każdego `seq`; usuwanie z kolejki wyłącznie po `seq`. |
| 5 | Zegar | Serwer odrzuca `zmieniono` > zegar + 5 min; aplikacja ostrzega przy różnicy > 2 min. |
| 6 | Arkusz | Zakładka na tabelę, nagłówki w wierszu 1, kolumny po nazwie, format tekstowy, nigdy `clear()`, `_dziennik` tylko do dopisywania. |
| 7 | Klucz | Losowy, w Script Properties; adres i klucz tylko w telefonie (`meta`). |
| 8 | Urządzenie | Losowe ID `ur_…` w `meta`, wysyłane w każdym zapytaniu. |
| 9 | Ochrona danych w telefonie | `storage.persist()`, pasek stanu, „Wyczyść dane” z blokadą i słowem USUŃ. |
| 10 | Zmiany gry | Usuwanie gry miękkie z potwierdzeniem; edycja rund tylko w toku; cofanie tylko ostatniej rundy. |
| 11 | Przejście na właściwy arkusz | Najpierw arkusz testowy; przed przejściem czyszczenie telefonu, świeży eksport, codzienna kopia na Drive (30 ostatnich). |
| 12 | Wpisy odrzucone | Nie są ponawiane automatycznie; wracają po „Ponów błędne”. Powód widoczny w Ustawieniach. |
| 13 | Import do kolejki | `wczytajImport` dopisuje do kolejki wszystko, co faktycznie zapisał (w tej samej transakcji). Tak historia trafia do arkusza testowego, a po wyczyszczeniu telefonu – do właściwego. |
| 14 | Jedyna droga zapisu | Zmiany z aplikacji tylko przez `zapiszRekordy` (rekordy + kolejka w jednej transakcji). |
| 15 | Scalanie przy pobraniu | Rekord z arkusza wchodzi, gdy lokalnego nie ma albo jest ściśle nowszy; pobrane rekordy nie trafiają do kolejki. |
| 16 | Wiersze niemożliwe do odczytania | Pomijane i zgłaszane w Ustawieniach; reszta wchodzi. Brak tabeli w odpowiedzi = błąd całego pobrania. |
| 17 | Kiedy pobiera | Tylko pierwsze uruchomienie (telefon zupełnie pusty) i przyciski „Pobierz z arkusza” / „Aktualizuj”. Pobieranie w tle – etap 7 (rozdz. 11). |
| 18 | „Wyczyść dane” | Kasuje też adres API i klucz (telefon „jak nowy”), żeby po wyczyszczeniu nie pobrał od razu danych z powrotem z poprzedniego arkusza. Blokada przy niepustej kolejce, obejście przez USUŃ. |
| 19 | Zmiany gry (3.6) | Poprawiać można każdą rundę gry w toku (cała runda naraz); cofnąć – tylko ostatnią (formularz po cofnięciu pusty). Wznowienie zakończonej gry – tylko do 24 h od jej założenia. Gier z historii nie usuwa się w aplikacji. `zmieniono` zawsze późniejsze od poprzedniej wersji rekordu. |
| 20 | Kopie zapasowe (3.7) | Osobny projekt Apps Script bez wdrożenia (uprawnienie do Dysku poza publicznym API). Kopia raz dziennie, 30 ostatnich, starsze do kosza Dysku. ID arkusza i folderu tylko we właściwościach skryptu. |
| 21 | Gry z arkusza testowego (3.7) | Nie przechodzą do właściwego arkusza – przed przejściem czyszczenie telefonu, potem tylko import historii. |

---

## 10. Odłożone pomysły (na etap 5 – zarządzanie grupami)

Zgłoszone podczas kroków 3.4–3.5; świadomie nie robimy ich w etapie 3 (nic w krokach 3.6–3.7
od nich nie zależy). Zapis grup, graczy i miejsc już działa (`zapiszRekordy`, zakładki arkusza),
więc **kod Apps Script się nie zmieni**.

1. **Nowy gracz przy zakładaniu gry** – dziś do gry można dodać tylko gracza, który już jest
   w bazie. Potrzebne: pole z imieniem na ekranie „Nowa gra” (nowy rekord `gracze` w tej samej
   transakcji co gra) i ochrona przed duplikatami imion. Powiązane z punktem 2 (ktoś spoza bazy w szybkiej grze).
2. **„Szybka gra”** – opcja na liście grup dla pojedynczej gry, analizowanej osobno (analiza jednej gry
   jest już w „Podsumowaniu”). Propozycja: jedna wspólna grupa „Szybka gra” (bez stałego składu,
   domyślne progi), skład wybierany przy każdej grze; statystyki grupy (etap 4) działają
   bez dodatkowej pracy. **Do ustalenia:** ta grupa musi być jednym rekordem wspólnym dla wszystkich
   urządzeń (stałe ID albo tworzenie raz), żeby telefony jej nie dublowały.
3. **„+ Dodaj grupę”** na liście grup w „Nowa gra” – nazwa, lista graczy, progi punktów; potem
   historia i statystyki liczone osobno dla tej grupy, tak jak dla grup z importu.
4. **Zmiana nazwy grupy** – dziś nazwa to zwykłe dane bez ekranu edycji. Do czasu etapu 5 można ją
   zmienić w lokalnym `import-config.json` (poza repo) i wczytać import ponownie – ID grupy zależy
   od klucza, nie od nazwy. **Przed użyciem tej drogi sprawdzić**, czy import ustawia `zmieniono`
   tak, by nowa nazwa wygrała z rekordem w telefonie i w arkuszu (`czyNadpisac`, `czyNowszy`).
5. **Ekran progów statusów grupy** – progi są ustawieniem grupy (`grupy.progi`), ale nie ma jeszcze
   ekranu do ich zmiany.

---

## 11. Gra na wielu telefonach i role (etap 7) – PLAN

> **To plan, nie stan obecny.** Dziś w kodzie: jeden klucz bez ról, konflikt rozstrzyga nowszy
> `zmieniono`, `pobierz` zwraca wszystko, zmiany gry działają też offline (przez kolejkę).
> Rozdziały 1–9 opisują stan obecny.

### Role

| Co | Admin (właściciel) | Gracz |
|---|---|---|
| Przeglądanie HISTORIA i WYNIKI (wszystkie grupy) | tak | tak |
| Gra w toku: zapis, poprawka i cofnięcie rundy, koniec gry | tak | tak |
| Nowa gra, wznowienie, usunięcie gry | tak | nie |
| Import, miejsca, gracze, grupy | tak | nie |

Role sprawdza **serwer przy każdej akcji** – ukrycie przycisku w aplikacji nie wystarcza.

### Dostęp

- Kod zaproszenia = adres API + klucz. Nie trafia do repo.
- **Osobny klucz na osobę**, z imieniem i rolą. Pojedynczy klucz można unieważnić bez zmiany pozostałych.
- Pola `kto` (imię z klucza) i `zapisano` (czas serwera) – ustawia serwer.

### Zapis zmian w grze

- Zapis **warunkowy** na serwerze: licznik `gry.wersja`, blokada i `idOperacji`.
- Przy konflikcie telefon **zachowuje wpisane punkty** i pyta użytkownika.
- Tylko z internetem. Jak to pogodzić z obecną kolejką offline (także dla admina) – do sprawdzenia
  na początku etapu.

### Pobieranie

- Przyrostowe: tylko zmiany po czasie serwera (`zapisano`).
- Ekran gry odświeżany co **15 s**, gdy jest widoczny.
- HISTORIA i WYNIKI pokazują **„Stan na …”**.

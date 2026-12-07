# Statystyki – definicje (etap 4)

Dokument opisuje, **co dokładnie liczy ekran „Wyniki”** i według jakich zasad.
Wszystkie przykłady są fikcyjne (Gracz A–F, Grupa 1–2, Miejsce X–Y).

---

## 1. Zasada: jeden silnik, różne zbiory gier

Wszystkie widoki liczą **te same statystyki tą samą funkcją** – różnią się tylko zbiorem gier,
który do niej trafia. Jak w Excelu: formuła jest jedna, zmienia się zakres
(`SUMA(B2:B40)` i `SUMA(B2:B15)`).

```
DaneRemika ──przygotujGry──▶ gry do statystyk ──filtrujGry(filtr)──▶ wycinek ──policzStatystyki──▶ wynik
```

| Widok | Filtr (zbiór gier) |
|---|---|
| Globalne | wszystkie gry |
| Grupowe → Gracze | `{ grupaId }` – gry organizowane przez grupę |
| Grupowe → Miejsca | `{ lokalizacjaId }` (wszystkie grupy) albo `{ grupaId, lokalizacjaId }` (wybrana grupa) |

Kod (bez Reacta – w etapie 6 zbudujemy na nim kreator statystyk):

| Plik | Co robi |
|---|---|
| `src/model/statystyki/zbiorGier.ts` | `przygotujGry` (gry do statystyk), `filtrujGry` (filtr), `porownajChronologicznie` |
| `src/model/statystyki/silnik.ts` | `policzStatystyki(gry)` → `{ gier, rund, gracze[] }` |
| `src/model/statystyki/karty.ts` | `kartyGraczy` – teksty kart na ekran |
| `src/model/statystyki/daneTestowe.ts` | budowanie fikcyjnych gier do testów |
| `*.test.ts` obok | testy z ręcznie policzonymi wynikami |

Liczenie odbywa się w telefonie, z danych w IndexedDB – działa także offline.

---

## 2. Które gry i rundy się liczą

- Tylko gry **zakończone** (`status: 'zakonczona'`) i nieusunięte. Gra w toku nie wchodzi do statystyk.
- Tylko **nieusunięte** wyniki rund i składy (np. cofnięta runda się nie liczy).
- **Jeden gracz = jeden rekord** we wszystkich grupach – w „Globalne” jego wyniki z każdej grupy
  sumują się w jedną kartę.
- **Skład gry** = gracze z `gra_gracze`. Na wypadek niespójnych danych doliczamy też gracza,
  który ma wyniki rund w grze, a nie ma go w składzie (w poprawnych danych to te same osoby).
- **Grupa** a **skład**: widok grupy obejmuje gry, w których `gra.grupaId` to ta grupa – także gry
  w innym składzie (mniej osób, gracz spoza grupy). Na liście są wszyscy, którzy w tych grach zagrali.
- Kolejność chronologiczna: `data`, potem `utworzono` (kilka gier jednego dnia), potem ID.

---

## 3. Statystyki gracza (krok 4a – silnik)

Dla zbioru gier: **liczba gier** i **liczba rund** (suma rund wszystkich gier) oraz dla każdego gracza:

| Statystyka | Definicja |
|---|---|
| Rozegrane gry | gry zbioru, w których gracz jest w składzie |
| Rozegrane rundy | jego wiersze w `rundy_wyniki` |
| Suma punktów | suma punktów ze wszystkich jego rund |
| **Miejsce w rankingu** | suma rosnąco (mniej = lepiej), remis „1, 1, 3, 4”; we **wszystkich** widokach, także „Globalne” |
| Średnia na rundę | suma / rozegrane rundy |
| Sposoby zakończenia | liczba rund i udział: super win, win, wyjście, bez wyjścia; udział = rundy danym sposobem / wszystkie rundy gracza; **cztery udziały = 100%** |
| Wygrana | super win + win: liczba i % – **dodatkowo, poza sumą 100%** |
| Średnia przy „wyjściu” | średnia punktów w rundach o statusie `wyjscie` |
| Średnia przy „bez wyjścia” | średnia punktów w rundach o statusie `bez_wyjscia` |
| Maksymalna liczba punktów | najwyższy wynik w **jednej rundzie**, z datą i miejscem tej gry; remis → najnowszy |
| Najwyższa suma w jednej grze | najwyższa suma gracza w jednej grze, z datą i miejscem; remis → najnowsza |
| Joker | ile razy gracz losował kartę przed rozdaniem i ile razy wylosował Jokera (+ %) |

Szczegóły:

- **Gracz bez rund** (jest w składzie, nie ma wyników): gra się liczy, rund 0, suma 0 (więc bierze udział
  w rankingu z sumą 0). Udziały, średnie i maksima są puste („—”), bo nie ma z czego ich liczyć.
- **Najwyższa suma w jednej grze** – tylko gry, w których gracz ma choć jedną rundę.
- **„Najnowszy” przy remisie**: późniejsza gra (data, `utworzono`), a w tej samej grze – późniejsza runda.
  Wynik nie zależy od kolejności gier na wejściu.
- **Joker** (od wersji 0.8.0, `docs/model-danych.md`, rozdz. 4): losuje gracz siedzący przed rozdającym.
  Liczymy tylko rundy, w których informacja o Jokerze jest zapisana (gry z aplikacji od 0.8.0);
  historia z Excela ma `joker: null` i się nie liczy. Udział = wylosował / losował.
- Wartości w silniku są „surowe” (udział 0–1, średnie bez zaokrągleń); procenty i zaokrąglenia robi ekran.

---

## 4. Widoki (kroki 4b–4d)

Ekran ma tytuł „Wyniki”. Przełącznik na górze: **Grupowe** (po lewej, otwiera się domyślnie) | **Globalne**.
Karty graczy są **identyczne w obu widokach** (także suma punktów i zajęte miejsce).

- **4b Globalne** ✅ (w kodzie od 0.9.0, test na iPhonie czeka) – karta na gracza ze wszystkich gier: suma
  punktów i miejsce w rankingu, liczba gier i rund, średnia na rundę, maksymalna liczba punktów w rundzie
  i najwyższa suma w grze (data, miejsce), udziały sposobów + wygrana, średnie przy „wyjściu” i „bez wyjścia”,
  Joker.
- **4c Grupowe → Gracze** ✅ (w kodzie od 0.10.0, test na iPhonie czeka) – lista grup z bazy → dla wybranej
  grupy takie same karty. Domyślnie wybrana jest grupa ostatniej gry (jak w „Nowej grze”); po zmianie grupy
  karty są zwinięte; grupa bez zakończonych gier → komunikat zamiast kart.
- **4d Grupowe → Miejsca** (do zrobienia; przycisk jest dziś wyłączony) – lista miejsc rozgrywek; zakres „wybrana grupa / wszystkie grupy” (domyślnie
  wybrana grupa). Dla miejsca: liczba gier i rund; dla gracza: suma i miejsce, średnia na rundę (gracze mają
  różną liczbę rund), maksymalna liczba punktów (data), udziały + wygrana, średnie.

Układ na iPhonie: rozwijana karta na gracza.

**Wyświetlanie** (`src/model/statystyki/karty.ts` – wynik silnika → teksty; ekran `src/Statystyki.tsx`):

- Karty w kolejności rankingu; przy remisie miejsc – alfabetycznie po imieniu.
- Liczby po polsku: przecinek, minus „−”. Średnie i procenty z jednym miejscem po przecinku.
- Cztery udziały sposobów pokazują razem dokładnie 100,0% (metoda największych reszt: każdy w dół,
  brakujące dziesiąte dostają udziały z największą resztą). „Wygrana” % = suma pokazanych % super win i win.
- Brak danych (także brak miejsca rozgrywek) → „—”.

---

## 5. Ciekawostki (krok 4e) – propozycje DO POTWIERDZENIA

**Uzgodnione są tylko passy rund (1–3): liczone chronologicznie, przez granice gier.** Wszystko inne
w tym rozdziale to propozycje do potwierdzenia.

21 ciekawostek ze starych arkuszy (arkusz STATYSTYKI, lokalnie poza repo). Pokazywane w „Gracze”
(dla zbioru gier grupy) i „Miejsca” (dla zbioru gier miejsca). Ciekawostki 19–21 dotąd nie były w aplikacji.

**Źródła definicji:** teksty 1–18 są w starym arkuszu tylko jako gotowe wyniki (bez formuł), 19–21 jako
formuły. Kodu `aktualizujStatystyki` (Apps Script) nie ma lokalnie – jeśli właściciel go doda, przed krokiem
4e trzeba porównać z nim poniższe propozycje. Propozycje czekają na potwierdzenie na początku kroku 4e.

| # | Ciekawostka | Co pokazujemy |
|---|---|---|
| 1 | Najwięcej wygranych rund z rzędu (super win / win) | długość passy, gracz, data gry |
| 2 | Najwięcej rund z rzędu zakończonych „wyjściem” | jw. |
| 3 | Najwięcej rund z rzędu zakończonych „bez wyjścia” | jw. |
| 4–7 | Najdłuższa passa gier na miejscu 1 / 2 / 3 / 4 | liczba gier, gracz, od–do (daty) |
| 8 | Największy % rund „bez wyjścia” w jednej grze | %, data gry, liczba rund gry, gracz, zajęte miejsce |
| 9 | Największy % rund z „wyjściem” w jednej grze | jw. |
| 10 | Największy % rund wygranych (super win / win) w jednej grze | jw. |
| 11–18 | Dla miejsca rozgrywek: kto najczęściej zajmuje miejsce 1 / 2 / 3 / 4 | gracz, ile razy, % z liczby gier w tym miejscu |
| 19 | Największa różnica punktowa w jednej grze (najwięcej − najmniej) | różnica, obaj gracze z sumami, data gry |
| 20 | Najmniejsza różnica punktowa między dowolnymi dwoma graczami w jednej grze | różnica, para graczy z sumami, data gry |
| 21 | Najmniejsza różnica między 1. a ostatnim miejscem w jednej grze | różnica, obaj gracze z sumami, data gry |

### Uzgodnione

- **Passy rund (1–3)** liczymy jak w starych arkuszach: **chronologicznie, także przez granice gier**
  (ostatnia runda jednej gry i pierwsza runda następnej to rundy „z rzędu”).

### Propozycje (do potwierdzenia)

- **Passy rund (1–3):**
  - liczą się kolejne rundy **gracza** (jego wiersze); gra, w której gracz nie grał, passy nie przerywa;
  - „data gry” = gra, w której passa się skończyła (ostatnia runda passy);
  - remis długości → pokazujemy **najnowszą** passę.
- **Passy miejsc (4–7):**
  - kolejne gry **gracza** (gra bez niego passy nie przerywa);
  - remis w grze liczy się jako to miejsce (ranking 1, 1, 3 → obaj mają 1. miejsce, nikt nie ma 2.);
  - od–do = data pierwszej i ostatniej gry passy; remis długości → najnowsza passa.
- **% w jednej grze (8–10):** bez minimalnej liczby rund (tak jak w starym arkuszu); remis → najnowsza gra.
- **Miejsca rozgrywek (11–18):** liczone dla **każdego** miejsca rozgrywek w zbiorze (stary arkusz miał
  miejsca wpisane na sztywno); w widoku „Miejsca” – dla wybranego miejsca. Remis w „najczęściej” →
  pokazujemy wszystkich ex aequo. Gry bez zapisanego miejsca pomijamy.
- **Różnice (19–21):**
  - skład może mieć 2–8 graczy, więc w 21 porównujemy 1. i **ostatnie** miejsce (w starym arkuszu: 4.);
  - remis → najnowsza gra (stara formuła brała pierwszą, czyli najstarszą);
  - w 20 przy kilku parach z tą samą różnicą w jednej grze – para z lepszymi miejscami.
- **Różnice względem starych arkuszy:** passy miejsc (4–7) i 11–18 mogą się różnić, bo miejsca liczymy
  z rund (poprawione sumy i połączone gry z importu) – to poprawka danych, nie błąd.

---

## 6. Nowe statystyki (krok 4f)

Do zrobienia w kroku 4f (po 4W, 4d i 4e). Pełna lista:

- **Forma** z ostatnich N gier (domyślnie 3).
- **% rund zakończonych** (dokładna definicja – do sprawdzenia).
- **Średnie miejsce** i **trend formy** (niżej; N do ustalenia).
- **% gier na 1. i na ostatnim miejscu.**
- **Bilans każdy z każdym.**
- **Comeback** (niżej).
- **Rekordy:** najlepsza i najgorsza gra, najdłuższa i najkrótsza gra, wyniki w podziale na rok.
- **Regularność:** odchylenie standardowe punktów w rundzie.
- **„Gdy rozdawał”** (niżej).
- **„Zaraz po rozdającym”** (niżej; zakres do doprecyzowania).

Uzgodnione założenia:

- **Gdy rozdawał** (widok grupy): w rundach, w których gracz rozdawał – kto najczęściej wygrywał rundę
  (super win / win) i kto najczęściej ją przegrywał (**najwięcej punktów w rundzie**; remis na najwyższym
  wyniku – przegrywają wszyscy z tym wynikiem). Tylko gry ze znanym rozdającym (z aplikacji).
- **Comeback**: „połowa gry” = stan po rundzie ⌊n/2⌋; „ostatni” = najgorsze miejsce w tym momencie
  (także ex aequo); wygrana gra = 1. miejsce na koniec.
- **Trend formy**: średnie miejsce z ostatnich N gier porównane ze średnim miejscem ze wszystkich gier;
  N do ustalenia.
- **„Zaraz po rozdającym”**: miejsce przy stole o 1 dalej w kierunku rozdawania; tylko gry z aplikacji.
  Co dokładnie liczymy dla tego gracza – do doprecyzowania.

---

## 7. Rejestr decyzji

| # | Data | Temat | Decyzja |
|---|---|---|---|
| 1 | 2026-12-06 | Architektura | Jeden silnik (`policzStatystyki`) bez Reacta; widoki różnią się tylko filtrem zbioru gier. |
| 2 | 2026-12-06 | Ranking | Ranking sum we wszystkich widokach, także „Globalne”. |
| 3 | 2026-12-06 | Grupa | Widok grupy = gry organizowane przez grupę (`gra.grupaId`), niezależnie od składu. |
| 4 | 2026-12-06 | Gracz bez rund | Gra się liczy; suma 0; udziały, średnie i maksima puste. |
| 5 | 2026-12-06 | Remis przy maksimach | Najnowszy wynik (gra, potem runda). |
| 6 | 2026-12-06 | Joker | Liczone tylko rundy z zapisaną informacją (`joker` ≠ null). |
| 7 | 2026-12-06 | Testy | Tylko dane fikcyjne (Gracz A–F, Miejsce X–Y), wyniki policzone ręcznie. Sprawdzenie na prawdziwych danych – jednorazowym skryptem poza repo, wyniki nie trafiają do repo. |
| 8 | 2026-12-06 | Procenty | Jedno miejsce po przecinku; cztery udziały zawsze razem 100,0% (największe reszty). |

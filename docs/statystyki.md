# Statystyki – definicje (etap 4)

Dokument opisuje, **co dokładnie liczy moduł „Statystyki”** i według jakich zasad.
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

Kod (bez Reacta – w etapie 7 zbudujemy na nim kreator statystyk):

| Plik | Co robi |
|---|---|
| `src/model/statystyki/zbiorGier.ts` | `przygotujGry` (gry do statystyk), `filtrujGry` (filtr), `porownajChronologicznie` |
| `src/model/statystyki/silnik.ts` | `policzStatystyki(gry)` → `{ gier, rund, gracze[] }` |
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
  w innym składzie (mniej osób, gość spoza grupy). Na liście są wszyscy, którzy w tych grach zagrali.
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

- **4b Globalne** – karta na gracza ze wszystkich gier: liczba gier i rund, ranking, maksymalna liczba
  punktów (data, miejsce), udziały sposobów + wygrana, średnie przy „wyjściu” i „bez wyjścia”, Joker.
- **4c Grupowe → Gracze** – lista grup z bazy → dla wybranej grupy to samo co wyżej, plus suma punktów
  i zajęte miejsce.
- **4d Grupowe → Miejsca** – lista miejsc rozgrywek; zakres „wybrana grupa / wszystkie grupy” (domyślnie
  wybrana grupa). Dla miejsca: liczba gier i rund; dla gracza: suma i miejsce, średnia na rundę (gracze mają
  różną liczbę rund), maksymalna liczba punktów (data), udziały + wygrana, średnie.

Układ na iPhonie: rozwijana karta na gracza.

---

## 5. Ciekawostki (krok 4e)

Uzupełnione w kroku 4e (21 ciekawostek ze starych arkuszy, w tym 19–21 nowe w aplikacji).

---

## 6. Nowe statystyki (krok 4f)

Uzupełnione w kroku 4f. Uzgodnione założenia:

- **Gdy rozdawał** (widok grupy): w rundach, w których gracz rozdawał – kto najczęściej wygrywał rundę
  (super win / win) i kto najczęściej ją przegrywał (**najwięcej punktów w rundzie**; remis na najwyższym
  wyniku – przegrywają wszyscy z tym wynikiem). Tylko gry ze znanym rozdającym (z aplikacji).
- **Comeback**: „połowa gry” = stan po rundzie ⌊n/2⌋; „ostatni” = najgorsze miejsce w tym momencie
  (także ex aequo); wygrana gra = 1. miejsce na koniec.
- **Trend formy**: średnie miejsce z ostatnich N gier porównane ze średnim miejscem ze wszystkich gier.
- **„Zaraz po rozdającym”**: miejsce przy stole o 1 dalej w kierunku rozdawania; tylko gry z aplikacji.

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

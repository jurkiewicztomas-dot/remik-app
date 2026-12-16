# Etap 6: Kreator statystyk

Plan i rejestr decyzji. Krok 6-0 (dokumentacja) ✅, krok 6-1 (silnik, bez zmian widocznych, wersja zostaje 0.19.0) ✅, krok 6-2
(formularz z podglądem, 0.19.1) ✅ – stan w rozdz. 13, ustalenia ekranu w rozdz. 18.
Skrót w `CLAUDE.md`, rozdział „Kreator statystyk (etap 6)”. Definicje statystyk wbudowanych: [`statystyki.md`](statystyki.md),
układ ekranu WYNIKI: [`wyniki.md`](wyniki.md), partyjki: [`partyjka.md`](partyjka.md).

Wszystkie przykłady są fikcyjne (Gracz A–F, Grupa 1–2, Miejsce X–Y; ID typu `gr_g1`).

Oznaczenia: **[zatw.]** = decyzja właściciela (rozdz. 3), **[O-n]** = pytanie z kroku 6-0 (rozdz. 16) – wszystkie propozycje O-1…O-16
właściciel **przyjął** (decyzja K9), więc obowiązują jak decyzje; odnośnik prowadzi do uzasadnienia.

## 1. Cel i kryterium etapu

**Cel:** użytkownik definiuje własną statystykę w formularzu; definicja jest zapisana jako JSON i przeliczana na żywo
przez **ten sam silnik co WYNIKI** (te same dane, ten sam zbiór gier, te same reguły pozycji, passy i progu porównań).
Dalej to samo „Excel”: formuła (definicja) + zakres (filtry); zakres zmienia się w formularzu.

**Kryterium etapu:** własna definicja „wygrane rundy (win + super win) z 3 ostatnich gier” daje **te same liczby**, co kafelek
„Wygrane rundy z 3 ostatnich gier” na pulpicie WYNIKI (przykład 1, rozdz. 5). Sprawdzamy to testem (krok 6-1, dane fikcyjne):
dla zbioru gier jednej grupy wartość kreatora dla każdego gracza = `forma.gracze.get(id).wygraneRundy`, a gracze z maksymalną
wartością = gracze kafelka (`najwiecejWygranych`). Porównujemy **liczby**; wyróżnienia i próg porównań to osobna warstwa
(kafelek nie ma progu, tabela kreatora go ma – gracz poniżej progu jest w kreatorze wyszarzony, ale jego liczba jest ta sama).
Potem sprawdzenie na iPhonie na prawdziwych danych (krok 6-5): kreator i kafelek pokazują to samo.

## 2. Słownik

| Pojęcie | Znaczenie |
|---|---|
| **miejsce** | lokal (lokalizacja) rozgrywek – `lokalizacje` |
| **pozycja** | lokata gracza w grze (suma rosnąco, remis „1, 1, 3”) albo w rankingu |
| **jednostka** | to, co liczymy: **runda** (wiersz gracza w `rundy_wyniki`) albo **gra** (gra ze składu gracza, `gra_gracze`) |
| **wartość** | liczba przypisana jednostce: punkty w rundzie, suma punktów w grze albo pozycja w grze |
| **warunek** | które jednostki się liczą: status rundy albo pozycja w grze |
| **metryka** | co robimy z jednostkami: liczba / suma / średnia / % / max / min / passa |
| **zbiór gier** | gry po filtrach (rozdz. 6); taki sam typ zbioru jak `filtrujGry` w WYNIKACH |
| **grupowanie** | podział wyniku na wiersze: gracz / miejsce / rok (do dwóch poziomów) |
| **grupa stała / partyjka** | `grupy.typ` (`stala` / `partyjka`), [`partyjka.md`](partyjka.md) |
| **kierunek** | `mniej_lepiej` / `wiecej_lepiej` / `neutralny` (jak w `opisy.ts`) |
| **porównywalny** | gracz z co najmniej 20% rund najaktywniejszego gracza zbioru ([`statystyki.md`](statystyki.md), rozdz. 3) |

Nazwy statusów w JSON są nazwami z kodu: `super_win`, `win`, `wyjscie`, `bez_wyjscia` (w poleceniu: „superwin”, „win”,
„wyjscie”, „bezWyjscia”) [O-2].

## 3. Decyzje zatwierdzone (krok 6-0)

| # | Decyzja |
|---|---|
| K1 | **Metryki:** liczba / suma / średnia / % / max / min / passa. Jednostka: runda albo gra. Wartość (suma, średnia, max, min): punkty w rundzie, suma punktów w grze, pozycja w grze. Warunek jednostki: status rundy (super win, win, wyjście, bez wyjścia) albo pozycja w grze (1, 2, 3, …, ostatnia). % = jednostki spełniające warunek / wszystkie jednostki gracza w zbiorze. Passa = najdłuższa seria kolejnych jednostek spełniających warunek, z regułami z etapu 4 (rundy chronologicznie przez granice gier, gra bez gracza nie przerywa passy). |
| K2 | **Filtry zbioru gier:** grupy (≥ 1), lokalizacje, okres (rok / miesiąc / zakres dat od–do), ostatnie N gier. Kolejność: zakończone i nieusunięte → grupy → lokalizacje → okres → ostatnie N (N najnowszych gier CAŁEGO zbioru, sortowanie jak w kafelku). Filtr „gracze” ogranicza tylko wiersze wyniku, nie zbiór gier. „Miejsce” = lokal, „pozycja” = lokata w grze. |
| K3 | **Passy** tylko wtedy, gdy filtr nie rozrywa ciągłości gier: dozwolone grupa, okres, ostatnie N. Przy filtrze lokalizacji metryka passa niedostępna (w formularzu wyszarzona z wyjaśnieniem). Przy okresie passa liczona tylko w okresie, ucięta na granicach. |
| K4 | **Partyjka:** filtr grup pokazuje grupy stałe i partyjki; partyjkę wybiera się tylko samą (zasada jak chipy w WYNIKACH). |
| K5 | **Grupowanie:** gracz / lokalizacja / rok, opcjonalnie drugi poziom (np. gracz × rok dla „Wyniki w podziale na rok”). Liczenie, gdy grupowanie nie zawiera gracza: propozycja w rozdz. 9 (do zatwierdzenia). |
| K6 | **Kierunek** statystyki wybiera się w definicji (z podpowiedzią domyślną). Format i progi jak w `statystyki.md`: przecinek, minus „−”, 1 miejsce po przecinku, brak danych „—”, próg porównań ≥ 20% rund najaktywniejszego gracza. |
| K7 | **Poza kreatorem (wbudowane):** Pojedynki, rekordy gry (z datą i miejscem), comebacki. Oznaczone tak w `statystyki.md`. Pojedynki w kreatorze = lista życzeń. |
| K8 | **Zapis:** IndexedDB, tabela `meta`, klucz `statystykiWlasne` (tablica definicji), pole `wersja: 1` w każdej definicji (pod migracje). Od etapu 7 definicje wchodzą do „Pobierz kopię”. Synchronizacja z arkuszem = lista życzeń. Filtr okresu tylko w kreatorze (bez pigułki okresu w WYNIKACH przed 1.0). |
| K9 | **Propozycje z kroku 6-0 przyjęte** (O-1…O-16, rozdz. 16): m.in. kreator na wspólnych klockach (nowy `policzDefinicje`, wspólne „ostatnie N”, uogólnione wyróżnienia), warunek jako lista (LUB), niedozwolone „runda + pozycja” i „gra + status”, gra bez rund w mianowniku %, `liczba`/`suma` = 0 i reszta „—” bez jednostek, lista miejsc z „bez miejsca”, okres po `gra.data` z końcami włącznie, passa z datami, rozdz. 9 (bez gracza; filtr graczy zawęża jednostki – wyjątek od K2), próg w obrębie wycinka, ID `sd_`, definicje przeżywają „Wyczyść dane”, kreator jako podekran WYNIKÓW. |

## 4. Format definicji

Typy (docelowo `src/model/statystyki/definicja.ts`, krok 6-1):

```ts
import type { StatusRundy } from '../typy.ts' // 'super_win' | 'win' | 'wyjscie' | 'bez_wyjscia'
import type { Kierunek } from './opisy.ts' // 'mniej_lepiej' | 'wiecej_lepiej' | 'neutralny'

export const WERSJA_DEFINICJI = 1

export type Jednostka = 'runda' | 'gra'
export type Metryka = 'liczba' | 'suma' | 'srednia' | 'procent' | 'max' | 'min' | 'passa'
/** Co uśredniamy / sumujemy / szukamy max i min; wymagane przy suma, srednia, max, min */
export type Wartosc = 'punkty_rundy' | 'suma_gry' | 'pozycja_gry'
/** Pozycja w grze: numer (1, 2, 3, …) albo „ostatnia” (najwyższa suma, także ex aequo) */
export type PozycjaWGrze = number | 'ostatnia'

/** Warunek jednostki: lista = „którykolwiek z” (LUB), co najmniej jeden element [O-2] */
export type Warunek =
  | { rodzaj: 'status'; statusy: StatusRundy[] } // tylko jednostka 'runda'
  | { rodzaj: 'pozycja'; pozycje: PozycjaWGrze[] } // tylko jednostka 'gra'

/** Daty to `gra.data` (RRRR-MM-DD, data lokalna), końce włącznie [O-7] */
export type Okres =
  | { rodzaj: 'rok'; rok: number }
  | { rodzaj: 'miesiac'; rok: number; miesiac: number } // 1–12
  | { rodzaj: 'zakres'; od?: string; do?: string } // co najmniej jedno z dwóch

export interface FiltrDefinicji {
  /** Co najmniej jedna grupa; albo same grupy stałe, albo dokładnie jedna partyjka (K4) */
  grupaIds: string[]
  /** Brak pola = wszystkie miejsca; `null` w liście = gry bez zapisanego miejsca [O-6] */
  lokalizacjaIds?: (string | null)[]
  okres?: Okres
  /** N najnowszych gier zbioru po filtrach wcześniejszych; liczba całkowita ≥ 1 */
  ostatnieN?: number
  /** Tylko wiersze wyniku (nie zbiór gier) – ale patrz [O-9] przy grupowaniu bez gracza */
  graczIds?: string[]
}

export type Wymiar = 'gracz' | 'lokalizacja' | 'rok'

export interface DefinicjaStatystyki {
  /** Wersja formatu (`WERSJA_DEFINICJI`); migracje czytają to pole */
  wersja: 1
  /** `sd_` + losowe znaki [O-12]; unikalne w tablicy */
  id: string
  nazwa: string
  /** ISO UTC */
  utworzono: string
  zmieniono: string
  jednostka: Jednostka
  metryka: Metryka
  wartosc?: Wartosc
  /** Wymagany przy `procent` i `passa`; opcjonalny przy pozostałych (brak = wszystkie jednostki) */
  warunek?: Warunek
  filtr: FiltrDefinicji
  /** 1–2 wymiary, bez powtórzeń; domyślnie ['gracz'] */
  grupuj: Wymiar[]
  kierunek: Kierunek
}
```

### Znaczenie metryk

„Jednostki gracza” = jego wiersze w zbiorze gier po wszystkich filtrach. Warunek zawęża jednostki; brak warunku = wszystkie.

| Metryka | jednostka `runda` | jednostka `gra` |
|---|---|---|
| `liczba` | ile rund spełnia warunek (bez warunku: rozegrane rundy) | ile gier ze składu spełnia warunek (bez warunku: rozegrane gry) |
| `suma` | suma `punkty_rundy` spełniających warunek | suma `suma_gry` w grach spełniających warunek |
| `srednia` | średnia `punkty_rundy` (np. „średnia przy bez wyjścia”) | średnia `suma_gry` albo `pozycja_gry` |
| `max` / `min` | największy / najmniejszy wynik w jednej rundzie | największa / najmniejsza suma w grze albo pozycja |
| `procent` | rundy spełniające warunek / wszystkie rundy gracza w zbiorze | gry spełniające warunek / gry ze składu gracza w zbiorze |
| `passa` | najdłuższa seria kolejnych rund spełniających warunek | najdłuższa seria kolejnych gier spełniających warunek |

Dopuszczalne kombinacje (walidator, krok 6-1; niedozwolone są w formularzu wyszarzone z wyjaśnieniem):

- jednostka `runda` ⇒ `wartosc` = `punkty_rundy` (gdy wymagana), warunek = `status` albo brak;
- jednostka `gra` ⇒ `wartosc` ∈ {`suma_gry`, `pozycja_gry`} (gdy wymagana), warunek = `pozycja` albo brak;
- `liczba`: bez `wartosc`; `procent` i `passa`: bez `wartosc`, `warunek` wymagany; `suma`, `srednia`, `max`, `min`: `wartosc` wymagana;
- `suma` z `pozycja_gry` niedostępna (suma lokat nic nie znaczy);
- `passa` niedostępna przy filtrze lokalizacji, przy grupowaniu po lokalizacji i bez gracza w grupowaniu (K3, rozdz. 7, 9);
- kombinacje „runda + warunek pozycji” i „gra + warunek statusu” są poza formatem v1 [O-3].

Reguły liczenia wspólne z silnikiem WYNIKÓW:

- **Pozycja w grze** = `pozycjaWGrze` (suma rosnąco, remis „1, 1, 3”); „ostatnia” = najwyższa suma, także ex aequo. Podwójne zaliczenie
  w grach 2–3-osobowych (2. / 3. pozycja i ostatnia) i gdy wszyscy mają tę samą sumę (każdy 1. i ostatni) jest zamierzone, tak jak w
  sekcji POZYCJE W GRACH – procenty różnych warunków nie muszą się sumować do 100%.
- **Gra bez rund gracza** (jest w składzie, nie ma wyników): liczy się w `liczba` i w mianowniku `procent` (jak `pozycje.udzial`),
  ale nie ma pozycji ani sumy, więc nie wchodzi do wartości (`suma`, `srednia`, `max`, `min`) i nie spełnia warunku pozycji [O-4].
- Tylko gry zakończone i nieusunięte oraz nieusunięte rundy i składy ([`statystyki.md`](statystyki.md), rozdz. 2).

### Podpowiedź kierunku (K6)

Formularz podpowiada kierunek, użytkownik może go zmienić; zapisany jest wybór użytkownika. Podpowiedź wzorowana na tabeli wierszy w `statystyki.md`:

| Definicja | Podpowiedź |
|---|---|
| statusy tylko z {`super_win`, `win`} (`liczba`, `procent`, `passa`) | więcej lepiej |
| statusy = {`bez_wyjscia`} | mniej lepiej |
| inne statusy i mieszanki | neutralny |
| pozycje = {1} | więcej lepiej |
| pozycje = {`ostatnia`} | mniej lepiej |
| inne pozycje i mieszanki | neutralny |
| `srednia`, `max`, `min` (wartość: punkty albo pozycja) | mniej lepiej |
| `suma` (punkty) i `liczba` bez warunku | neutralny (zależą od liczby rund / gier) |

Dla `suma`, `srednia`, `max`, `min` z warunkiem decyduje metryka (wiersz „średnia, max, min”), nie warunek.

## 5. Przykłady

### 5.1 Kryterium etapu: wygrane rundy z 3 ostatnich gier

```json
{
  "wersja": 1,
  "id": "sd_k7m2q9",
  "nazwa": "Wygrane rundy z 3 ostatnich gier",
  "utworzono": "2026-12-20T18:00:00.000Z",
  "zmieniono": "2026-12-20T18:00:00.000Z",
  "jednostka": "runda",
  "metryka": "liczba",
  "warunek": { "rodzaj": "status", "statusy": ["super_win", "win"] },
  "filtr": { "grupaIds": ["gr_g1"], "ostatnieN": 3 },
  "grupuj": ["gracz"],
  "kierunek": "wiecej_lepiej"
}
```

Odpowiada kafelkowi: `policzForme(gry)` z oknem 3 = `ostatnieN: 3` (te same gry, ta sama kolejność: data, `utworzono`, ID), `wygraneRundy` =
`liczba` rund o statusie `super_win` albo `win`.

### 5.2 Średnia punktów na rundę w 2026

```json
{
  "wersja": 1,
  "id": "sd_p4x8d1",
  "nazwa": "Średnia punktów na rundę w 2026",
  "utworzono": "2026-12-20T18:05:00.000Z",
  "zmieniono": "2026-12-20T18:05:00.000Z",
  "jednostka": "runda",
  "metryka": "srednia",
  "wartosc": "punkty_rundy",
  "filtr": { "grupaIds": ["gr_g1", "gr_g2"], "okres": { "rodzaj": "rok", "rok": 2026 } },
  "grupuj": ["gracz"],
  "kierunek": "mniej_lepiej"
}
```

### 5.3 Wyniki w podziale na rok

```json
{
  "wersja": 1,
  "id": "sd_w1z5c3",
  "nazwa": "Wyniki w podziale na rok",
  "utworzono": "2026-12-20T18:10:00.000Z",
  "zmieniono": "2026-12-20T18:10:00.000Z",
  "jednostka": "runda",
  "metryka": "srednia",
  "wartosc": "punkty_rundy",
  "filtr": { "grupaIds": ["gr_g1"] },
  "grupuj": ["gracz", "rok"],
  "kierunek": "mniej_lepiej"
}
```

Wynik: wiersze = gracze, kolumny = lata (średnia punktów na rundę gracza w danym roku). Który zestaw metryk ma szablon – [O-14].

## 6. Zbiór gier i kolejność filtrów

```
DaneRemika ─przygotujGry─▶ 1. zakończone, nieusunięte
  ─▶ 2. grupy ─▶ 3. lokalizacje ─▶ 4. okres ─▶ 5. ostatnie N ─▶ jednostki ─▶ 6. grupowanie ─▶ metryka ─▶ 7. filtr graczy (wiersze)
```

1. `przygotujGry` – gry zakończone i nieusunięte, posortowane chronologicznie (jak dziś).
2. **Grupy:** `gra.grupaId` ∈ `grupaIds` (jak `filtrujGry`). Pusta lista jest niedozwolona w definicji (K2: ≥ 1).
3. **Lokalizacje:** `gra.lokalizacjaId` ∈ `lokalizacjaIds`; `null` w liście = gry bez miejsca. Brak pola = bez ograniczenia [O-6].
4. **Okres:** `gra.data` w przedziale (rok, miesiąc albo od–do, końce włącznie; porównanie tekstów `RRRR-MM-DD`) [O-7].
5. **Ostatnie N:** sortowanie `porownajChronologicznie` (data, `utworzono`, ID), bierzemy N ostatnich gier **całego zbioru po krokach 1–4**
   – okno wspólne dla wszystkich graczy, jak `policzForme`. Gdy gier jest mniej niż N, bierzemy wszystkie. W kodzie okno powinno
   wyliczać **jedna wspólna funkcja** dla formy i kreatora (krok 6-1), żeby kryterium etapu nie rozjechało się po zmianie [O-1].
6. **Grupowanie** dzieli jednostki na wiersze wyniku (rozdz. 9); metryka liczy się w każdym wierszu osobno.
7. **Filtr graczy** ukrywa wiersze innych graczy. Zbiór gier, progi i pozycje w rankingu liczą się z pełnego zbioru (K2) [O-9].

Zbiór bez gier po filtrach: komunikat zamiast tabeli (jak w WYNIKACH). Linia „N gier · M rund · od–do” = `opisZbioru` zbioru po kroku 5.

## 7. Passy

- Liczone **chronologicznie przez granice gier**: dla rund – wiersze gracza w kolejności (gra, numer rundy), dla gier – gry gracza,
  w których ma rundy. Gra, w której gracz nie grał (albo nie ma w niej rund), passy **nie przerywa** (decyzja 24 w `statystyki.md`).
- Kilka serii tej samej długości u jednego gracza → **najnowsza** (jak `liczPasse` w silniku).
- Wynik passy: długość; w szczegółach daty gier „od – do” [O-8].
- **Filtry (K3):** dozwolone: grupa, okres, ostatnie N. Filtr lokalizacji wyłącza passę (rozrywa ciągłość, jak dziś w WYNIKACH).
  Okres i ostatnie N: passa liczona tylko w wybranych grach, **ucięta na granicach** (passa trwająca przed okresem zaczyna się
  od pierwszej gry okresu). Filtr grup: gry innych grup nie należą do zbioru, więc nie przerywają i nie wydłużają passy – tak samo
  jak w WYNIKACH [O-8].
- **Grupowanie:** po roku każdy rok liczy się osobno (passa ucięta na granicy roku, jak okres); po lokalizacji passa niedostępna;
  bez gracza w grupowaniu niedostępna (passa jest cechą gracza) [O-9].
- W silniku są dziś tylko passy: wygrane, wyjście, bez wyjścia oraz pozycje 1., 2., 3., ostatnia. Kreator ma passę **ogólną**
  (dowolna lista statusów albo pozycji, np. samych super win) – wymaga uogólnienia `liczPasse` w kroku 6-1 [O-1, O-8].

## 8. Partyjka

- Filtr grup w formularzu pokazuje **grupy stałe** (wielokrotny wybór, co najmniej jedna) i **partyjki** (najnowsza pierwsza). Partyjka wybierana
  jest **tylko sama**: wybranie partyjki odznacza grupy stałe i na odwrót; w JSON: `grupaIds` = same grupy stałe albo dokładnie jedna
  partyjka (K4, jak chipy i pigułka „PARTYJKA” w WYNIKACH).
- Walidator definicji odrzuca (przy odczycie z `meta` – ostrzeżenie, nie kasowanie) mieszankę partyjki z innymi grupami [O-12].
- Reszta filtrów (miejsca, okres, ostatnie N, grupowanie) działa na partyjce jak na grupie stałej. Gracze partyjkowi są zwykłymi
  graczami zbioru; filtr graczy oferuje tylko graczy zbioru.
- Ta sama osoba w dwóch partyjkach = dwa rekordy `gracze` – brak statystyk łącznych między partyjkami (zgodnie z `partyjka.md`).

## 9. Grupowanie (K5, zasady bez gracza zatwierdzone – K9)

Wymiary: `gracz`, `lokalizacja` (gry bez miejsca → wiersz „—”), `rok` (z `gra.data`, rok założenia gry). Jeden albo dwa, bez powtórzeń;
domyślnie `['gracz']`. Dwa poziomy = tabela: pierwszy wymiar to wiersze, drugi to kolumny (np. gracz × rok).

**Liczenie, gdy grupowanie zawiera gracza [zatw. przez K1/K5]:** jednostki gracza w danym wycinku (np. gracz × rok = jego rundy z gier
tego roku). Dla `procent` mianownik = jednostki tego gracza **w tym wycinku**.

**Liczenie, gdy grupowanie NIE zawiera gracza (np. `['lokalizacja']`, `['rok']`) [zatw. – K9]:**

| Zasada | Szczegół |
|---|---|
| Jednostką jest wiersz gracza | liczymy „występy graczy”: rundy (gracz × runda) albo gry (gracz × gra) wszystkich graczy wycinka łącznie. `suma`, `srednia`, `max`, `min`, `procent` liczone po tych wierszach. |
| Wyjątek: `liczba` bez warunku | liczy **unikalne** gry (jednostka `gra`) albo unikalne rundy (jednostka `runda`): „liczba gier w lokalu X” = gry, nie suma składów. |
| Pozycja niedostępna | `pozycja_gry` i warunek pozycji bez gracza nic nie znaczą (w każdej grze ktoś jest 1.) – wyszarzone. |
| Passa niedostępna | passa jest cechą gracza (rozdz. 7). |
| Filtr graczy | zawęża jednostki do wybranych graczy (jedyny sposób zapytania „wygrane rundy Gracza A w każdym lokalu”) – świadomy wyjątek od K2 (K9) [O-9]. |
| Próg porównań | nie ma graczy do porównania, więc bez progu i bez „k z n”; wyróżnienia najlepszy / najgorszy wśród wszystkich wierszy wyniku [O-10]. |
| Kolejność wierszy | według wartości wymiaru (lata rosnąco, miejsca po ID, „bez miejsca” na końcu), nie według wartości metryki. |

## 10. Wynik, próg, kierunek, format

- **Wiersz wyniku:** klucz (gracz / miejsce / rok), wartość (surowa, bez zaokrągleń) albo brak, dla `procent` także licznik i mianownik,
  dla `passa` długość i daty, przy grupowaniu po graczu: `porownywalny` i pozycja.
- **Próg porównań (gdy grupowanie zawiera gracza):** gracz jest porównywalny, gdy ma co najmniej 20% **rund** najaktywniejszego gracza
  zbioru (`progPorownan`, w górę, co najmniej 1) – także dla metryk na grach, jak sekcja POZYCJE W GRACH. Poniżej progu: wiersz
  wyszarzony, na końcu, pozycja „—”, bez wyróżnień. Przy drugim poziomie próg liczony w obrębie wycinka drugiego wymiaru [O-10].
- **Kolejność wierszy:** porównywalni przed resztą; według wartości zgodnie z kierunkiem (mniej lepiej – rosnąco, więcej lepiej – malejąco),
  remis alfabetycznie. Dla neutralnego: malejąco według wartości, remis alfabetycznie, bez wyróżnień i bez „k z n” [O-10].
- **Wyróżnienia i „k z n”:** jak w tabeli Porównania (granat – najlepszy, czerwień – najgorszy, tylko wśród porównywalnych, gdy jest ich co
  najmniej dwóch i wartości nie są równe; remis = równość wartości dokładnych, remis pozycji „1, 1, 3”).
- **Format:** przecinek dziesiętny, minus „−”. Liczba, suma, max, min, passa – całkowite; średnia i średnia pozycja – 1 miejsce po
  przecinku; `procent` – 1 miejsce po przecinku z liczbami („37,5% · 6 z 16”); brak danych „—”.
- **Brak danych (silnik zwraca `null`):** `srednia`, `max`, `min`, `procent` bez jednostek → „—”. `liczba` i `suma` dla gracza obecnego
  w zbiorze (w składzie którejś gry) = 0 [O-5]. Passa bez ani jednej jednostki spełniającej warunek = 0, gracz bez rund = „—” [O-8].
- **Max / min:** wartość; data i miejsce rekordu – wbudowane rekordy (K7), w kreatorze tylko jeśli właściciel zdecyduje [O-11].

## 11. Zapis

- IndexedDB, magazyn `meta`, klucz `statystykiWlasne` = tablica `DefinicjaStatystyki[]` (K8). Baza zostaje w wersji 1 – `meta` jest
  magazynem klucz–wartość, więc nowy klucz nie zmienia schematu (podbicie wersji zablokowałoby starą wersję aplikacji).
- Każda definicja ma `wersja: 1`. Odczyt przechodzi przez walidator: definicja nieczytelna lub z nieznaną wersją jest pomijana i
  zgłoszona (ostrzeżenie), reszta działa. Migracje przyszłych wersji czytają to pole.
- `meta` nie synchronizuje się z arkuszem (K8: synchronizacja = lista życzeń). Definicje są więc tylko na tym telefonie. Od etapu 7
  wchodzą do „Pobierz kopię”.
- Definicje przechowują ID grup, miejsc i graczy; co z odwołaniami do nieistniejących rekordów i z „Wyczyść dane” – [O-12, O-13].
- Zapis i usuwanie definicji nie dotyka `kolejka` ani danych gry; w odróżnieniu od `zapiszRekordy` nie trafia do synchronizacji.

## 12. Silnik: jak spełnić „ten sam silnik” (zrobione w 6-1)

`policzStatystyki(gry)` liczy **stały zestaw** statystyk, a nie definicje – nie da się go wywołać z definicją. „Ten sam silnik” oznacza
**te same klocki**, na których zbudowany jest WYNIKI:

| Klocek | Skąd (stan po 6-1) |
|---|---|
| zbiór gier | `przygotujGry` + `filtrujGry` (nowe pola `lokalizacjaIds`, `okres`; funkcja `wOkresie`) + `ostatnieGry` – z niej korzysta też `policzForme` |
| pozycja w grze | `pozycjaWGrze`, `miejsca` (`obliczenia.ts`) |
| chronologia | `porownajChronologicznie` |
| próg porównań | `progPorownan` |
| passy | `liczPasse` (eksportowana z `silnik.ts`, typ `StanPassy`) – ta sama reguła remisu długości |
| wyróżnienia, „k z n” | `wyroznieniaWartosci`, `pozycjeWartosci` (`opisy.ts`) – z nich korzystają też `wyroznienia` i `pozycjePrzyStatystyce` |
| formaty i teksty | `karty.ts`, `skrot.ts`, `opisZbioru` (krok 6-2) |

Pliki kreatora (`src/model/statystyki/`):

- `definicja.ts` – typy z rozdz. 4, `bledyDefinicji` (lista `{ pole, komunikat }` – formularz wyszarza pole i pokazuje powód),
  `podpowiedzKierunku`, `sprawdzOdwolania` (grupy, miejsca, gracze; partyjka sama; `blokuje` przy braku grupy), `odczytajDefinicje`
  i `odczytajDefinicjeZMeta` (odczyt tablicy z `meta`: wpisy z błędem, nieznaną wersją albo powtórzonym ID pomijane i zgłaszane),
  `KLUCZ_META_DEFINICJI = 'statystykiWlasne'`. Sam zapis do IndexedDB – krok 6-3.
- `definicje.ts` – `zbiorGierDefinicji` (kolejność filtrów z rozdz. 6) i `policzDefinicje(gry, definicja) → { gry, gier, rund, wiersze }`.
  Wiersz: klucz (gracz / miejsce / rok), wartość surowa (procent jako udział 0–1 + licznik i mianownik), passa z datami, liczba jednostek,
  rundy gracza w wycinku, `porownywalny`, „k z n” i wyróżnienie. Niepoprawna definicja = wyjątek (formularz sprawdza wcześniej).
- `id.ts` – przedrostek `sd_`.
- Testy `definicje.test.ts` (dane fikcyjne): kryterium etapu (te same gry, liczby i najlepsi co kafelek), **parytet z silnikiem** dla każdego
  gracza (rundy, gry, suma, średnia i ranking, cztery udziały i wygrane, średnie przy wyjściu / bez wyjścia, max w rundzie, max i min w grze,
  średnia pozycja, cztery udziały pozycji, 7 pass), filtry, okres ucinający passę, gracz × rok z progiem w roku, grupowanie bez gracza,
  walidator, podpowiedź kierunku, odwołania, odczyt z `meta`.

Drobne ustalenia z implementacji (zgodne z K9):

- Remis wartości w wierszach graczy – kolejność po ID; kolejność alfabetyczną po imieniu ustala widok (jak w silniku WYNIKÓW).
- Wycinki (np. lata przy gracz × rok) idą w kolejności wartości wymiaru; w wycinku porównywalni przed resztą, potem wartość według kierunku
  (neutralny – malejąco), brak wartości na końcu.

## 13. Plan kroków

| Krok | Zakres | Wersja (plan) | Stan |
|---|---|---|---|
| 6-0 | Dokumentacja: ten plik, `CLAUDE.md`, oznaczenia w `statystyki.md`. Bez kodu. | 0.19.0 | ✅ |
| 6-1 | Silnik: typy i walidator definicji, filtr z lokalizacjami i okresem, wspólne „ostatnie N”, `policzDefinicje` (metryki, passy, grupowanie), testy tylko na danych fikcyjnych, w tym test kryterium etapu (parytet z kafelkiem) i parytet z silnikiem. Bez zmian widocznych. | 0.19.0 | ✅ |
| 6-2 | Formularz z podglądem na żywo (jednostka, metryka, wartość, warunek, filtry, kierunek); wejście do kreatora i nawigacja – po zgodzie właściciela (`App.tsx`) [O-16]. | 0.19.1 | ✅ (rozdz. 18) |
| 6-3 | Zapis jako karty (`meta`), edycja, usuwanie, powielanie; wyniki zapisanych statystyk. | 0.19.2 | |
| 6-4 | Grupowanie rok / lokalizacja (także dwa poziomy) i szablon „Wyniki w podziale na rok”. | 0.19.3 | |
| 6-5 | Zamknięcie: sprawdzenie kryterium na iPhonie, dokumentacja, porządki. | 0.20.0 | |

Numeracja wersji wg `CLAUDE.md` (ostatnia liczba +1 przy zmianie widocznej, środkowa przy zakończeniu większego kroku) – do potwierdzenia
przy każdym pushu. Po każdym kroku: build bez błędów, testy przechodzą; na końcu lista „co sprawdzić na iPhonie”. Następny krok po „OK”.
Prace na branchu `etap-6-kreator`; `main` = publikacja, wchodzi dopiero po zgodzie właściciela.

## 14. Wbudowane statystyki a format kreatora

Sprawdzian kompletności formatu: czy każdą statystykę z [`statystyki.md`](statystyki.md) da się zapisać jako definicja.
Skróty definicji: `R` = jednostka runda, `G` = jednostka gra; `sw+w` = statusy [`super_win`, `win`].

| Statystyka wbudowana | W kreatorze? | Jak / dlaczego nie |
|---|---|---|
| Pozycja w rankingu | tak (wynik pochodny) | nie jest metryką: kreator układa wiersze według wartości i kierunku (remis „1, 1, 3”, tylko porównywalni) |
| Średnia na rundę | tak | R, `srednia`, `punkty_rundy` |
| Suma punktów | tak | R, `suma`, `punkty_rundy` |
| Gry / Rundy | tak | G / R, `liczba` bez warunku |
| Wygrane (super win + win), % i liczba | tak | R, `procent`, statusy sw+w |
| Super win / Win / Wyjście / Bez wyjścia (% i liczba) | tak | R, `procent`, jeden status |
| Śr. przy wyjściu / przy bez wyjścia | tak | R, `srednia`, `punkty_rundy`, warunek statusu |
| Regularność (odchylenie standardowe) | nie | brak metryki „odchylenie”; poza 7 metrykami z K1 → lista życzeń |
| Najwięcej pkt w rundzie | tak (wartość) | R, `max`, `punkty_rundy`; karta rekordu z datą i miejscem = wbudowana (K7) |
| Najwięcej / Najmniej pkt w grze | tak (wartość) | G, `max` / `min`, `suma_gry`; karta rekordu = wbudowana |
| 1. / 2. / 3. / Ostatnia pozycja (% i liczba) | tak | G, `procent`, warunek pozycji; mianownik = gry ze składu, jak w silniku |
| Średnia pozycja | tak | G, `srednia`, `pozycja_gry` (tylko gry z rundami) |
| Comebacki | nie | wymaga sumy po połowie gry (stan w trakcie gry) – wbudowane (K7) |
| Joker: losował / wylosował / % wylosowań | nie | brak warunku „Joker”; losującego wylicza kolejność przy stole (`losujacyRundy`) – lista życzeń |
| Rozdawał (rund) | nie | brak warunku „rozdawał” (`rundy_wyniki.rozdawal`) – lista życzeń; łatwe rozszerzenie warunku |
| Gdy rozdawał: kto wygrywa / ma najwięcej pkt | nie | wynik to imiona, nie liczba |
| Passa: wygrane rundy, rundy z wyjściem, rundy bez wyjścia | tak | R, `passa`, warunek statusu |
| Passa: gry na 1. / 2. / 3. / ostatniej pozycji | tak | G, `passa`, warunek pozycji |
| Forma z 3 gier: wygrane rundy / super win / win | tak | R, `liczba`, statusy, `ostatnieN: 3` (kryterium etapu) |
| Forma z 3 gier: suma punktów | tak | R, `suma`, `punkty_rundy`, `ostatnieN: 3` |
| Forma z 3 gier: średnia pozycja | tak, z różnicą | G, `srednia`, `pozycja_gry`, `ostatnieN: 3`; wbudowana wymaga ≥ 2 gier z pozycją, kreator pokazuje średnią od 1 gry [O-5] |
| Forma z 3 gier: kropki z pozycjami | nie | wynik to wektor pozycji, nie liczba |
| Trend formy ▲▼ | nie | okno to 5 ostatnich gier **gracza** (nie zbioru) wobec jego ogółu, od 8 gier; kreator ma okno zbioru |
| Liderzy (8 par ▲▼) | nie (widok) | zestawienie ekranu; kreator pokazuje własne wyróżnienia najlepszy / najgorszy |
| % rund / wyjść / bez wyjścia w jednej grze (rekordy 8–10) | nie | rekord jednej gry z pozycją (K7) – wbudowane |
| Różnice punktów w jednej grze (19–21) | nie | rekord jednej gry, wymaga porównania graczy w grze (K7) – wbudowane |
| Najdłuższa / najkrótsza gra (rundy), rekordy czasu gry i rundy | nie | rekordy gry (K7); brak wartości „liczba rund gry” i „czas” → lista życzeń |
| Tempo gry (średnia i mediana czasu) | nie | brak wartości „czas” i metryki „mediana” → lista życzeń |
| Pojedynki (bilans każdy z każdym) | nie | K7 – wbudowane, w kreatorze lista życzeń |
| Kafelek „Ostatnia gra” | nie | opis gry, nie statystyka gracza |
| Kafelek „Najlepsza forma” | częściowo | średnia pozycja w 3 grach jest do zapisania; reguła „≥ 2 gry w oknie” nie ma odpowiednika [O-5] |
| Kafelek „Wygrane rundy z 3 ostatnich gier” | tak | przykład 5.1 – kryterium etapu |
| Ranking łączny partyjki (Udostępnij wynik): suma, średnia na rundę | tak | R, `suma` i `srednia`, filtr: jedna partyjka |
| Wyniki w podziale na rok (z listy dawnego 4f) | tak | przykład 5.3 (grupowanie gracz × rok) |

Wniosek: format v1 pokrywa wszystkie statystyki liczbowe gracza oparte na rundach i pozycjach w grach, passy i wyniki w podziale na rok.
Poza nim zostają: rekordy jednej gry, comebacki, Pojedynki (K7), Joker i „rozdawał”, regularność, trend, czas i kropki formy.

## 15. Lista życzeń (poza formatem v1)

- Pojedynki w kreatorze (K7).
- Warunek rundy „rozdawał” (łatwy, jedno pole w `rundy_wyniki`) i „Joker” (wymaga losującego z kolejności przy stole).
- Metryki: odchylenie standardowe, mediana; wartości: liczba rund gry, czas gry i rundy.
- Synchronizacja definicji z arkuszem (K8); dzielenie definicji między telefonami (etap 8).
- Filtr okresu jako pigułka w WYNIKACH – dopiero po 1.0 (K8).
- Dynamiczna lista grup („wszystkie grupy stałe”) [O-12].
- Kontekst rekordu (data, miejsce) przy max / min [O-11].

## 16. Pytania z kroku 6-0 (rozstrzygnięte – K9)

Wszystko, co w kodzie silnika było niejasne albo kolidowało z decyzjami z kroku 6-0. **Właściciel przyjął wszystkie propozycje** (K9) –
„*Propozycja*” niżej to obowiązująca zasada. Dwa podpytania bez propozycji rozstrzygnięto w 6-1 najprostszą drogą: O-5 – bez „minimum
jednostek” (nie dodajemy); O-14 – „karta czy formularz” zostaje do kroku 6-4. Nowe pytania: rozdz. 17.

**O-1. Silnik a „ten sam silnik”.** `policzStatystyki` liczy stałą listę statystyk; nie przyjmuje definicji. `opisy.ts` (`OpisStatystyki.wartosc`,
`porownywane`, `wyroznienia`, `pozycjePrzyStatystyce`) jest związany z typem `StatystykiGracza`. Okno „ostatnie N” istnieje tylko wewnątrz
`policzForme`; `liczPasse` zna tylko 7 rodzajów pass.
*Propozycja:* nowy `policzDefinicje` na wspólnych klockach (rozdz. 12); wyciągnięcie funkcji „ostatnie N gier” ze wspólnym użyciem w
`policzForme` (zmiana bez wpływu na liczby – pilnują ją istniejące testy i test parytetu); uogólnienie `porownywane` / `wyroznienia` do
wejścia `{ graczId, porownywalny, wartosc }`. Czy możemy ruszyć `forma.ts` i `opisy.ts` w 6-1, czy kreator ma mieć własne kopie?

**O-2. Warunek jako lista; nazwy statusów.** K1 podaje „status rundy (superwin, win, wyjscie, bezWyjscia)”, a kryterium etapu wymaga
„win + super win”, więc warunek musi być listą (LUB). Dotyczy też pozycji (np. „1. lub 2.”). W JSON używam nazw z kodu (`super_win`,
`bez_wyjscia`), nie „superwin” / „bezWyjscia” z polecenia. *Propozycja:* jak w rozdz. 4.

**O-3. Kombinacje jednostka × warunek.** K1 nie mówi, czy „runda + warunek pozycji” (np. rundy z gier, w których gracz był 1.) i „gra +
warunek statusu” (np. gry z co najmniej jednym super win) są dozwolone. *Propozycja:* niedozwolone w v1 (rozdz. 4); `suma` z `pozycja_gry`
niedostępna.

**O-4. Gra w składzie bez rund gracza.** Silnik: `pozycje.udzial` = gry na pozycji / `gier` (skład), ale pozycji i rekordów gry takiej
gry nie ma (`pozycjaWGrze` → `null`). K1 mówi „gry ze składu gracza”. *Propozycja:* liczy się w `liczba` i w mianowniku `procent`, a nie w
wartościach (`suma`, `srednia`, `max`, `min`) ani w warunku pozycji. W poprawnych danych to przypadek nieistniejący (aplikacja nie kończy gry
bez rund, a runda wymaga wyniku każdego gracza), ale niespójne dane są obsłużone w `przygotujGry`.

**O-5. Gracz bez jednostek i gracze spoza okna.** Silnik: `forma.gracze` ma wszystkich graczy zbioru (suma 0, wygrane 0), `sredniaPozycja` = `null`
poniżej 2 gier. K1/K2 nie mówią, kto jest wierszem wyniku przy „ostatnie N” (gracze, którzy w ostatnich N grach nie grali) ani czy `liczba`
bez jednostek to 0 czy „—”. *Propozycja:* wiersz mają gracze ze składu którejś z gier **po** kroku „ostatnie N”; `liczba` i `suma` = 0, a
`srednia`, `max`, `min`, `procent` = „—”; test parytetu traktuje brak wiersza jako 0. Kafelek „Najlepsza forma” ma regułę „≥ 2 gry w oknie” –
przenosimy jako opcjonalne „minimum jednostek” czy pomijamy?

**O-6. Filtr lokalizacji.** `FiltrGier.lokalizacjaId` ma dziś **jedną** wartość (`null` = gry bez miejsca, brak pola = wszystkie); K2 mówi
„lokalizacje” (liczba mnoga). *Propozycja:* `lokalizacjaIds: (string | null)[]` i rozszerzenie `filtrujGry`; `null` w liście = „bez miejsca”.

**O-7. Okres.** Okres filtruje po `gra.data` (data lokalna **założenia** gry), nie po `zakonczono`; gra rozpoczęta w Sylwestra liczy się do starego roku.
Rok w grupowaniu też z `data`. Zakres „od–do”: oba końce opcjonalne (otwarty zakres) czy wymagane? *Propozycja:* po `gra.data`, końce włącznie,
co najmniej jeden z dwóch.

**O-8. Passy.** (a) Silnik ma 7 rodzajów pass, kreator ma mieć dowolny warunek (np. sama passa super win) – nowa implementacja, test parytetu
względem istniejących pass (`passy.test.ts`). (b) Wynik: sama długość czy długość + daty „od – do” (silnik zwraca `Passa` z datami)? (c) Brak
passy: silnik daje `null`, tabela Porównania pokazuje „0” dla gracza z rundami i „—” bez rund. (d) Filtr grup: gry innych grup znikają ze zbioru,
więc nie przerywają passy – tak samo działa dziś WYNIKI, ale to też „rozrywanie ciągłości”; K3 dopuszcza grupę. *Propozycja:* (b) długość + daty,
(c) jak w Porównaniu, (d) bez zmian, zgodnie z K3.

**O-9. Grupowanie bez gracza i filtr graczy (K5, K2).** K2: filtr graczy „ogranicza tylko wiersze wyniku”. Przy grupowaniu po lokalu / roku wierszami
są lokale lub lata, więc filtr graczy nie miałby żadnego efektu, a to właśnie on pozwala zapytać o jednego gracza w podziale na lokale.
Zasady liczenia bez gracza – rozdz. 9 (jednostka = wiersz gracza, wyjątek `liczba` bez warunku = unikalne gry/rundy, pozycja i passa niedostępne).
*Propozycja:* przy grupowaniu bez gracza filtr graczy zawęża jednostki. Zatwierdzasz rozdz. 9 i ten wyjątek od K2?

**O-10. Próg i kolejność w kreatorze.** Próg 20% rund (K6) ma sens przy wierszach = gracze. Pytania: (a) przy drugim poziomie (gracz × rok) próg liczymy
w obrębie roku czy całego zbioru; (b) przy grupowaniu bez gracza – brak progu, więc rok z jedną rundą pokaże się obok roku z setką (czy dodać
„minimum jednostek”); (c) kolejność przy kierunku neutralnym (w tabeli Porównania statystyki neutralne nie sortują wierszy). *Propozycja:* (a) w obrębie
wycinka drugiego wymiaru, (b) bez progu, pokazujemy liczbę jednostek obok wartości, (c) malejąco po wartości, bez wyróżnień.

**O-11. Max / min bez kontekstu.** Wbudowane rekordy mają datę, miejsce i regułę „remis → najnowszy” (`maxRunda`, `maxGra`, `minGra`); K7 zostawia rekordy
gry poza kreatorem. *Propozycja:* kreator pokazuje samą wartość; dotknięcie wiersza z datą i miejscem – dopiero jeśli zdecydujesz (lista życzeń).

**O-12. Odwołania do ID.** Definicja trzyma ID grup, lokalizacji i graczy. Niejasne: (a) co po usunięciu rekordu (`usunieto`) albo gdy pobranie z arkusza go
zmieni; (b) partyjka bez zakończonej gry (znika z listy w WYNIKACH) – czy zostaje w formularzu; (c) K2 „grupy (≥ 1)” oznacza stałą listę ID, więc nowa grupa
stała nie wejdzie do starej definicji – czy dodać tryb „wszystkie grupy stałe”; (d) prefiks ID `sd_` – nowy `PrzedrostekId` w `typy.ts` (dziś `gr_`, `gc_`,
`lk_`, `ga_`, `ur_`; definicje nie są `Rekord`em). *Propozycja:* (a) definicja z nieistniejącą grupą pokazuje ostrzeżenie i nie liczy; (b) zostaje, jeśli
jest w definicji; (c) lista życzeń; (d) `sd_`.

**O-13. „Wyczyść dane” i `meta`.** `KLUCZE_META_DO_USUNIECIA` w `db/baza.ts` to `ustawienia`, `ostatniPing`, `importy`, `pobranie` – klucza `statystykiWlasne` tam
nie ma, więc definicje **przeżyją** „Wyczyść dane” (ID z arkusza są stabilne, więc po ponownym pobraniu dalej pasują). Czy tak ma być, czy czyszczenie ma je
kasować? *Propozycja:* zostają (to ustawienia użytkownika, nie dane gry), opisane w ekranie czyszczenia.

**O-14. Szablon „Wyniki w podziale na rok”.** Stary arkusz nie jest w repo, więc nie znam jego dokładnej zawartości; K5 mówi tylko „gracz × rok”. Jedna definicja = jedna
metryka. *Propozycja:* szablon wypełnia formularz średnią punktów na rundę (przykład 5.3), a użytkownik zmienia metrykę; ew. drugi szablon „Liczba gier w roku”.
Czy szablon to gotowa karta zapisana od razu, czy wypełniony formularz?

**O-15. Dokumentacja poza zakresem 6-0.** `docs/raport-stanu.md` używa starej numeracji etapów (rozdz. 3–4: „5. Zarządzanie grupami”, „7. Gra na wielu telefonach”)
i uwagi „Etap 6: przy filtrze okresu trzeba zdecydować, co z passami” – ta uwaga jest teraz rozstrzygnięta przez K3. W `docs/partyjka.md` jest zmiana opisana jako
„17.12.2026” w dokumencie z decyzjami z 16.12.2026 (data zmiany wyprzedza rejestr). Nie ruszałem – do porządków przed 1.0.

**O-16. Wejście do kreatora i nawigacja (krok 6-2).** Skąd otwiera się Kreator (link na pulpicie WYNIKI, osobny przycisk na ekranie głównym)? `CLAUDE.md`: „Widoki
przełącza `widok` w `App.tsx` – przed zmianą nawigacji pytaj”. Czy kreator jest podekranem WYNIKÓW (stan w `StanWynikow`), czy osobnym widokiem, i czy ma pasek
WRÓĆ DO GRY? *Propozycja:* podekran WYNIKÓW (link obok Pojedynków), bez zmian w `App.tsx` poza stanem Wyników; pytanie wróci w kroku 6-2.

## 17. Pytania otwarte (po kroku 6-1)

**O-17. Gracz w składzie bez rund przesuwa pozycje innych.** `przygotujGry` daje takiemu graczowi sumę 0 w `gra.sumy`, więc `gra.miejsca`
liczy go przy pozycjach. Sam nie dostaje pozycji (`pozycjaWGrze` → `null`), ale inni mogą przez niego stracić „ostatnią” pozycję albo spaść
o jedno miejsce (w teście: gra z sumami −30 i −10 i graczem bez rund – gracz z −10 jest 2. z 3, nie ostatni). To zachowanie silnika WYNIKÓW
sprzed etapu 6; kreator je dziedziczy (parytet). W poprawnych danych nie występuje (aplikacja nie kończy gry bez rund, a runda wymaga wyniku
każdego gracza). *Propozycja:* zostawić; ewentualna poprawka w silniku (pozycje tylko wśród graczy z rundami) – osobnym krokiem, bo zmienia
liczby WYNIKÓW na niespójnych danych.

## 18. Krok 6-2: formularz z podglądem (0.19.1)

Ustalenia z implementacji – do potwierdzenia przez właściciela na iPhonie (pytania na końcu).

**Wejście i nawigacja [O-16]:** podekran WYNIKÓW `'kreator'` – przycisk „Kreator statystyk” pod „Pojedynkami” na pulpicie, strzałka wstecz wraca
na pulpit. `App.tsx` bez zmian: szkic leży w `StanWynikow.kreator` (App już pamięta ten stan), więc po wyjściu do gry paskiem WRÓĆ DO GRY i powrocie
formularz jest taki, jak był. Pasek WRÓĆ DO GRY działa jak na innych podekranach WYNIKÓW.

**Zakres:** pasek chipów grup i pigułki PARTYJKA / MIEJSCA ALL z WYNIKÓW są w kreatorze schowane – formularz ma własne pola zakresu (miejsca
wielokrotnie, okres, ostatnie N, gracze), a dwa paski zakresu na jednym ekranie myliłyby. Przy pierwszym otwarciu szkic bierze grupy i miejsce
wybrane w WYNIKACH (`nowySzkic`); „Zacznij od nowa” robi to samo jeszcze raz. Zmiana grup usuwa z filtra miejsca spoza nowych grup i wraca do
„wszyscy gracze”.

**Pola (kolejność na ekranie):**

1. *Co liczymy:* jednostka (RUNDA | GRA), metryka (chipy: Liczba, Suma, Średnia, %, Max, Min, Passa), wartość (tylko przy sumie, średniej,
   max i min; runda – „Punkty w rundzie”, gra – SUMA W GRZE | POZYCJA W GRZE), warunek (chipy statusów albo pozycji 1. … do największego składu
   w grach wybranych grup i „Ostatnia”; kilka = którykolwiek, bez zaznaczenia = wszystkie jednostki).
2. *Zakres:* grupy stałe (chipy, min. jedna) albo partyjka (pigułka), miejsca (Wszystkie / lokale / „Bez miejsca”), okres (CAŁY | ROK | MIES. |
   OD–DO; nowy okres startuje od najnowszej gry zakresu, OD–DO od pierwszej do ostatniej), „Tylko ostatnie gry” (pole liczby, puste = wszystkie),
   gracze w wyniku (chipy; tylko gdy da się policzyć).
3. *Kierunek:* MNIEJ LEPIEJ | WIĘCEJ LEPIEJ | NEUTRALNY; idzie za podpowiedzią (`podpowiedzKierunku`), dopóki użytkownik go nie wybierze.
4. *Podgląd:* linia „N gier · M rund · od – do”, tabela: pozycja („k” z „k z n”; poniżej progu „—”, przy neutralnym pusto), gracz, wartość
   (format z rozdz. 10) z dopiskiem „6 z 16” przy % i datami passy. Granat / czerwień = najlepszy / najgorszy, szary = poniżej progu.

**Dopasowanie pól (`kreator.ts`):** zmiana jednostki zamienia warunek na warunek jej rodzaju (runda – wygrane, gra – 1. pozycja) i wartość na
dozwoloną; % i passa bez warunku dostają warunek domyślny; przejście z liczby / % / passy na sumę, średnią, max albo min **zaczyna bez warunku**
(inaczej „średnia pozycja” odziedziczyłaby „1. pozycja” i dała same 1,0); suma nie zostaje przy pozycji. Niedostępne opcje (passa przy filtrze
miejsca, suma pozycji) są wyszarzone, powód = komunikat `bledyDefinicji` pod chipami – ten sam walidator co przy liczeniu. Błędy szkicu (np. pusty
zakres dat, 0 ostatnich gier) i ostrzeżenia `sprawdzOdwolania` pokazuje czerwona karta zamiast tabeli.

**Start:** szkic = wygrane rundy (super win + win), liczba, więcej lepiej – po wpisaniu „3” w „Tylko ostatnie gry” to kryterium etapu (te same liczby
co kafelek; sprawdzone w Laboratorium i testem `kreator.test.ts`).

**Pytania do właściciela (po obejrzeniu na iPhonie):**

- Podgląd jest na dole – po zmianie pola u góry trzeba przewinąć. Zostawić, czy przenieść podgląd nad formularz?
- Etykiety kierunku łamią się w dwie linie („MNIEJ / LEPIEJ”). Zostawić, czy skrócić (np. MNIEJ | WIĘCEJ | OBOJĘTNE)?


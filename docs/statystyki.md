# Statystyki – definicje (etap 4)

Dokument opisuje, **co dokładnie liczy ekran „Wyniki”** i według jakich zasad.
Układ ekranu (wersja 2: pulpit i ekrany szczegółów) i plan kroków 4P i 4h: [`wyniki.md`](wyniki.md).
Wszystkie przykłady są fikcyjne (Gracz A–F, Grupa 1–2, Miejsce X–Y).

**Nazewnictwo:** „miejsce” = lokal (miejsce rozgrywek), „pozycja” = lokata w grze albo w rankingu.

**Kreator statystyk (etap 6):** własne statystyki liczy ten sam zbiór gier i te same reguły ([`kreator.md`](kreator.md)). Statystyki oznaczone
**„wbudowane, poza kreatorem”** (decyzja K7: Pojedynki, rekordy jednej gry z datą i miejscem, comebacki) zostają wyłącznie wbudowane; Pojedynki w kreatorze
to lista życzeń. Czy pozostałe wiersze da się zapisać jako definicja – tabela w [`kreator.md`](kreator.md), rozdz. 14.

---

## 1. Zasada: jeden silnik, różne zbiory gier

Wszystkie widoki liczą **te same statystyki tą samą funkcją** – różnią się tylko zbiorem gier,
który do niej trafia. Jak w Excelu: formuła jest jedna, zmienia się zakres
(`SUMA(B2:B40)` i `SUMA(B2:B15)`).

```
DaneRemika ──przygotujGry──▶ gry do statystyk ──filtrujGry(filtr)──▶ wycinek ──policzStatystyki──▶ wynik
```

Filtr (od kroku 4P-1): `{ grupaIds?: string[], lokalizacjaId?: string | null }`. Od kroku 6-1 dodatkowo `lokalizacjaIds` (lista miejsc,
`null` = bez miejsca) i `okres` (rok / miesiąc / od–do po `gra.data`) – używa ich tylko kreator ([`kreator.md`](kreator.md)).

| Wybór na ekranie | Filtr (zbiór gier) |
|---|---|
| jedna grupa (dawne Grupowe) | `{ grupaIds: [id] }` – gry organizowane przez grupę |
| kilka grup | `{ grupaIds: [id1, id2] }` – gry tych grup; wszystkie zaznaczone = dawne Globalne |
| filtr miejsca (dawna zakładka MIEJSCE) | jak wyżej + `lokalizacjaId` |

- `grupaIds` pominięte = bez ograniczenia; **pusta lista = brak gier**.
- Gracz grający w kilku zaznaczonych grupach ma **jeden rekord** z sumami ze wszystkich tych grup.

Kod (bez Reacta – na nim stoi kreator statystyk, etap 6, [`kreator.md`](kreator.md)):

| Plik | Co robi |
|---|---|
| `src/model/statystyki/zbiorGier.ts` | `przygotujGry` (gry do statystyk), `filtrujGry` (filtr), `wOkresie`, `ostatnieGry` (okno N gier – forma i kreator), `pozycjaWGrze`, `porownajChronologicznie` |
| `src/model/statystyki/silnik.ts` | `policzStatystyki(gry)` → `{ gier, rund, gracze[], rekordyGier, comebacki[] }` |
| `src/model/statystyki/rekordyGier.ts` | rekordy jednej gry: udziały (od 5 rund), różnice punktów, długość gry |
| `src/model/statystyki/skrot.ts` | `skroc` – remis „do 3, potem +N” |
| `src/model/statystyki/rozdawanie.ts` | `gdyRozdawal` – kto wygrywa i kto ma najwięcej punktów, gdy gracz rozdaje |
| `src/model/statystyki/comeback.ts` | `comebacki` – ostatni w połowie, pierwszy na koniec |
| `src/model/statystyki/lokale.ts` | filtr „Miejsce”: `listaLokali`, `okresGier` |
| `src/model/statystyki/zakres.ts` | `przelaczGrupe`, `opisZbioru`, `wybierzCiekawostke` |
| `src/model/statystyki/opisy.ts` | `OPISY` (etykieta, sekcja, format, kierunek), `wyroznienia`, `pozycjePrzyStatystyce` |
| `src/model/statystyki/forma.ts` | `policzForme` – forma z ostatnich N gier; `policzTrend` – trend formy |
| `src/model/statystyki/pulpit.ts` | kafelki: `ostatniaGra`, `najlepszaForma`, `najwiecejWygranych`, `kandydaciCiekawostek`, `tempoGry` (4i-5) |
| `src/model/statystyki/karty.ts` | `kartyGraczy` – teksty o graczu na ekran |
| `src/model/statystyki/tabela.ts` | `tabelaGraczy` – wiersze i komórki tabeli porównawczej |
| `src/model/statystyki/ogolne.ts` | `zestawienieOgolne` – rekordy, „najwięcej / najmniej” i passy ekranu Rekordy i passy |
| `src/model/statystyki/definicja.ts`, `definicje.ts` | kreator (etap 6): definicja, walidator, `policzDefinicje` – [`kreator.md`](kreator.md), rozdz. 12 |
| `src/model/statystyki/daneTestowe.ts` | budowanie fikcyjnych gier do testów |
| `*.test.ts` obok | testy z ręcznie policzonymi wynikami |

Liczenie odbywa się w telefonie, z danych w IndexedDB – działa także offline.

---

## 2. Które gry i rundy się liczą

- Tylko gry **zakończone** (`status: 'zakonczona'`) i nieusunięte. Gra w toku nie wchodzi do statystyk.
- Tylko **nieusunięte** wyniki rund i składy (np. cofnięta runda się nie liczy).
- **Jeden gracz = jeden rekord** we wszystkich grupach – przy kilku zaznaczonych grupach jego wyniki
  sumują się w jeden wiersz i jedną kartę.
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
| **Pozycja w rankingu** | **średnia na rundę** rosnąco (mniej = lepiej), remis „1, 1, 3, 4”; tylko gracze porównywalni (próg niżej), reszta „—”; przy **każdym** wyborze grup i miejsca |
| Średnia na rundę | suma / rozegrane rundy |
| Sposoby zakończenia | liczba rund i udział: super win, win, wyjście, bez wyjścia; udział = rundy danym sposobem / wszystkie rundy gracza; **cztery udziały = 100%** |
| Wygrana | super win + win: liczba i % – **dodatkowo, poza sumą 100%** |
| Średnia przy „wyjściu” | średnia punktów w rundach o statusie `wyjscie` |
| Średnia przy „bez wyjścia” | średnia punktów w rundach o statusie `bez_wyjscia` |
| Maksymalna liczba punktów | najwyższy wynik w **jednej rundzie**, z datą i miejscem tej gry; remis → najnowszy |
| Najwyższa suma w jednej grze | najwyższa suma gracza w jednej grze, z datą, miejscem i liczbą rund; remis → najnowsza |
| Najniższa suma w jednej grze | najniższa suma gracza w jednej grze, na tych samych zasadach; krótka gra łatwiej daje niski wynik |
| Joker | ile razy gracz losował kartę przed rozdaniem i ile razy wylosował Jokera (+ %) |
| 1. pozycja (**więcej lepiej**) | liczba gier zakończonych na 1. pozycji i % gier gracza |
| 2. pozycja (neutralny) | jw. dla 2. pozycji |
| 3. pozycja (neutralny) | jw. dla 3. pozycji |
| Ostatnia pozycja (**mniej lepiej**) | liczba gier z najwyższą sumą w grze (także ex aequo) i % gier gracza |

Szczegóły:

- **Gracz bez rund** (jest w składzie, nie ma wyników): gra się liczy, rund 0, suma 0. Udziały, średnie
  i maksima są puste („—”), bo nie ma z czego ich liczyć. Jest poniżej progu, więc nie ma pozycji
  w rankingu.
- **Najwyższa i najniższa suma w jednej grze** – tylko gry, w których gracz ma choć jedną rundę.
- **„Najnowszy” przy remisie**: późniejsza gra (data, `utworzono`), a w tej samej grze – późniejsza runda.
  Wynik nie zależy od kolejności gier na wejściu.
- **Joker** (od wersji 0.8.0, `docs/model-danych.md`, rozdz. 4): losuje gracz siedzący przed rozdającym.
  Liczymy tylko rundy, w których informacja o Jokerze jest zapisana (gry z aplikacji od 0.8.0);
  historia z Excela ma `joker: null` i się nie liczy. Udział = wylosował / losował.
- Wartości w silniku są „surowe” (udział 0–1, średnie bez zaokrągleń); procenty i zaokrąglenia robi ekran.

### Pozycje w grach (krok 4e)

- Pozycję w grze liczy ta sama funkcja co Podsumowanie ekranu gry (`miejsca` w
  `src/model/obliczenia.ts`): suma punktów w grze rosnąco, remis „1, 1, 3, 4”.
- Remis liczy się jako ta pozycja: Gracz A i Gracz B z najniższą sumą mają po 1. pozycji, nikt nie ma 2.
- **Podwójne zaliczenie (zamierzone):** w grze 2-osobowej przegrany ma tę grę w „2. pozycja”
  i w „Ostatnia pozycja”, w 3-osobowej – w „3. pozycja” i w „Ostatnia pozycja”. Gdy wszyscy mają tę
  samą sumę, każdy jest i 1., i ostatni. Dlatego procenty w tej sekcji nie sumują się do 100%.
- Procent = gry na pozycji / **rozegrane gry** gracza (gry, w których jest w składzie).
- **Gracz bez rund:** gra liczy się w „Gry” i w mianowniku, ale nie daje mu pozycji (tak samo jak nie
  daje rekordów gry). Gracz bez ani jednej rundy w zbiorze ma „—”. Gra bez żadnej rundy nie daje
  pozycji nikomu. W poprawnych danych takie przypadki nie występują (aplikacja nie kończy gry bez rund,
  a runda wymaga wyniku każdego gracza).
- Próg porównań i wyróżnienia jak w pozostałych wierszach.

### Próg porównań (krok 4d)

- Gracz jest **porównywalny**, gdy ma co najmniej 20% liczby rund najaktywniejszego gracza w zbiorze
  (zaokrąglenie w górę) – i co najmniej jedną rundę.
- **Joker** ma próg osobny: co najmniej 20% liczby losowań gracza, który losował najczęściej, i co
  najmniej jedno losowanie. Wyróżnienie w wierszu Jokera wymaga **obu** progów – szara kolumna nigdy
  nie ma wyróżnień.
- Gracz poniżej progu: kolumna wyszarzona na końcu tabeli (między sobą według średniej), pozycja „—”,
  bez wyróżnień, pomijany w zestawieniu najwięcej / najmniej w OGÓLNE. Rekordy pojedynczych rund i gier
  w OGÓLNE liczą się bez progu.

### Kierunek statystyk i wyróżnienia (krok 4d)

- Każda statystyka ma opis: klucz, etykieta, sekcja, format i **kierunek** (`mniej_lepiej` /
  `wiecej_lepiej` / `neutralny`). Z kierunku wynikają kolory i strzałki; ten sam opis wykorzysta kreator
  statystyk (etap 6). Kierunek każdego wiersza: tabela niżej.
- Wyróżnienia w wierszu: tylko wśród porównywalnych, gdy jest ich co najmniej dwóch i wartości nie są
  wszystkie równe. Najlepsza – granat, pogrubiona; najgorsza – czerwień; remis – wyróżnieni wszyscy;
  neutralne bez wyróżnień. Remis = równość dokładnych wartości, przed zaokrągleniem.

### Wiersze tabeli porównawczej

| Sekcja | Wiersz | Format | Kierunek |
|---|---|---|---|
| PODSUMOWANIE | Pozycja w rankingu | liczba | neutralny (wynika z kolejności) |
| | Średnia na rundę | średnia | mniej lepiej |
| | Suma punktów | liczba | neutralny |
| | Gry | liczba | neutralny |
| | Rundy | liczba | neutralny |
| ZAKOŃCZENIA RUND | Wygrane (super win + win) | % i liczba | więcej lepiej |
| | Super win | % i liczba | więcej lepiej |
| | Win | % i liczba | więcej lepiej |
| | Wyjście | % i liczba | neutralny |
| | Bez wyjścia | % i liczba | mniej lepiej |
| ŚREDNIE | Śr. przy wyjściu | średnia | mniej lepiej |
| | Śr. przy bez wyjściu | średnia | mniej lepiej |
| REKORDY | Najwięcej pkt w rundzie | rekord | mniej lepiej |
| | Najwięcej pkt w grze | rekord | mniej lepiej |
| | Najmniej pkt w grze | rekord | mniej lepiej |
| POZYCJE W GRACH | 1. pozycja | % gier gracza i liczba | więcej lepiej |
| | 2. pozycja | % i liczba | neutralny |
| | 3. pozycja | % i liczba | neutralny |
| | Ostatnia pozycja | % i liczba | mniej lepiej |
| JOKER | Losował | liczba | neutralny |
| | Wylosował | liczba | więcej lepiej |
| | % wylosowań | % | więcej lepiej |
| PASSY (Z RZĘDU) | Wygrane rundy, gry na 1. pozycji | liczba | więcej lepiej |
| | Rundy bez wyjścia, gry na ostatniej pozycji | liczba | mniej lepiej |
| | Rundy z wyjściem, gry na 2. i 3. pozycji | liczba | neutralny |

- W komórkach udziałów procent stoi u góry, a liczba (mała) pod nim.
- Dotknięcie rekordu pokazuje wartość, datę, miejsce, a w rekordzie gry także liczbę rund; przy remisie
  w komórce obowiązuje najnowszy wynik.
- Dotknięcie pozycji w grach pokazuje listę tych gier: data, miejsce, pozycja (od najnowszej).

### Rekordy i Liderzy (dawne OGÓLNE)

- **Rekordy:** bez progu porównań. W rekordzie każdy gracz występuje raz, ze swoim najnowszym takim
  wynikiem; posiadacze idą od najnowszego, w tym samym dniu alfabetycznie. Do 3, potem „+N”.
- **Liderzy** (najwięcej ▲ / najmniej ▼): tylko gracze porównywalni. Udziały porządkujemy według procentu,
  liczba stoi obok (w Jokerze „wylosował / losował”). Remis: wszyscy ex aequo, alfabetycznie, do 3 imion,
  potem „+N”. Przy „więcej lepiej” ▲ jest granatowe, a ▼ czerwone, przy „mniej lepiej” odwrotnie, neutralne
  bez kolorów. Gdy wszyscy mają tę samą wartość (albo porównywalny jest jeden gracz), obie strony pokazują
  te same osoby, bez kolorów. Brak danych: „—”.
- Kod: `src/model/statystyki/ogolne.ts` (`zestawienieOgolne`).

### Pozycja gracza przy statystyce (krok 4P-1)

Na Karcie gracza przy statystyce stoi „k z n”.

- Tylko statystyki z kierunkiem „mniej lepiej” albo „więcej lepiej” i tylko gracze porównywalni. Statystyki
  neutralne i gracze poniżej progu: brak pozycji.
- n = liczba graczy porównywalnych, którzy mają dane w tej statystyce (w Jokerze: z progiem rund i progiem
  Jokera). Porównywalny bez danych (np. nigdy nie miał „wyjścia”) nie ma pozycji i nie liczy się do n.
- k = pozycja według kierunku, remis „1, 1, 3”; remis = równość dokładnych wartości, przed zaokrągleniem.
- Kto się porównuje, rozstrzyga ta sama funkcja co przy wyróżnieniach (`porownywane` w `opisy.ts`).

### Forma z ostatnich N gier (krok 4P-1)

- **Okno** = N ostatnich gier zbioru (data lokalna, potem `utworzono`); domyślnie N = 3. Okno jest wspólne
  dla wszystkich graczy. Gdy zbiór ma mniej niż N gier, okno to wszystkie gry.
- Dla każdego gracza: pozycje w grach okna chronologicznie (brak, gdy gracz nie ma w grze rund), liczba
  wygranych rund (super win + win) w oknie – od 4h-1 także osobno super win i win – suma punktów w oknie
  i liczba gier z pozycją.
- Pozycja w grze jak w Podsumowaniu gry (suma rosnąco, remis „1, 1, 3”).
- **Średnia pozycja** w oknie – tylko gdy gracz ma co najmniej 2 gry z pozycją.

### Kafelki pulpitu (krok 4P-1)

- Remis we wszystkich kafelkach: alfabetycznie, do 3 imion, potem „+N”.
- **Ostatnia gra:** data, lokal, zwycięzcy (1. pozycja, ex aequo) i ich suma.
- **Najlepsza forma:** gracz porównywalny z co najmniej 2 grami w oknie i najniższą średnią pozycją; remis
  ex aequo. Bez takich graczy kafelek nie ma wyniku.
- **Wygrane rundy w oknie:** gracz z największą liczbą wygranych rund, bez progu porównań; remis ex aequo.
- **Ciekawostki:** lista kandydatów z rekordów i pass, każdy z jednym zdaniem opisu, ekranem docelowym
  i flagą „passa” (przy filtrze lokalu widok je pomija). Losuje widok, nie silnik. Zdanie:
  „Najwięcej punktów w jednej rundzie: 215 – Gracz C”. Przy rekordach różnic: najnowsza gra i „+N” dalszych.
  Rekord bez wyniku nie jest kandydatem.

---

## 4. Widoki i kroki

Pełny projekt ekranu: [`wyniki.md`](wyniki.md). Ekrany (wersja 2):

| Ekran | Co pokazuje |
|---|---|
| **Pulpit** | pasek grup, filtr miejsca, ranking z formą, kafelki, linki do pozostałych ekranów |
| **Karta gracza** | wszystkie statystyki jednego gracza, z pozycją „k z n” |
| **Porównanie** | tabela porównawcza (dawna zakładka GRACZ) |
| **Rekordy i passy** | rekordy, Liderzy i najdłuższe passy (dawna zakładka OGÓLNE) |
| **Pojedynki** | bilans każdy z każdym |

Zrobione w układzie z zakładkami OGÓLNE | GRACZ | MIEJSCE: **4b–4g** ✅ (0.9.0–0.15.0), sprawdzone na
iPhonie. Potem przebudowa układu (**4P**) i nowe statystyki (**4h**) ✅ (0.17.0). **Etap 4 zamknięty**,
sprawdzony na iPhonie.

| Krok | Zakres | Wersja |
|---|---|---|
| **4P-1** | silnik: filtr `grupaIds`, forma z N gier, pozycja przy statystyce, dane kafelków | bez zmian (0.15.0) |
| **4P-2** | Pulpit; dawne GRACZ i OGÓLNE jako Porównanie i Rekordy i passy | 0.15.1 |
| **4P-3** | Porównanie ze zwiniętymi sekcjami, sekcje w Rekordach i passach | 0.15.2 |
| **4P-4** | Karta gracza, sprzątanie, dokumentacja | 0.16.0 |
| **4h-1** | nowe statystyki w silniku (rozdz. 6) ✅, sprawdzone na iPhonie | bez zmian (0.16.0) |
| **4h-2** | nowe statystyki w Porównaniu, Karcie gracza, rankingu i Rekordach i passach ✅ | 0.16.1 |
| **4h-3** | ekran Pojedynki i bilans z rywalami na Karcie gracza ✅ | 0.17.0 |

**Wyświetlanie** (`karty.ts` i `tabela.ts` – wynik silnika → teksty; ekrany `src/Statystyki.tsx`,
`src/Pulpit.tsx`, `src/KartaGracza.tsx`, `src/TabelaGraczy.tsx` i `src/Ogolne.tsx`):

- Gracze w kolejności pozycji; przy remisie – alfabetycznie po imieniu; poniżej progu na końcu.
- Liczby po polsku: przecinek, minus „−”. Średnie i procenty z jednym miejscem po przecinku.
- Cztery udziały sposobów pokazują razem dokładnie 100,0% (metoda największych reszt: każdy w dół,
  brakujące dziesiąte dostają udziały z największą resztą). „Wygrana” % = suma pokazanych % super win i win.
- Brak danych (także brak miejsca rozgrywek) → „—”.

---

## 5. Ciekawostki (krok 4g)

21 ciekawostek ze starych arkuszy (arkusz STATYSTYKI, lokalnie poza repo). Gdzie która trafia:
[`wyniki.md`](wyniki.md), rozdz. 8 (nazwy zakładek niżej to układ z 0.15.0). Definicje 1–18 porównane ze skryptem
`aktualizujStatystyki` starego arkusza (07.12.2026); 19–21 były w nim formułami.

Kroki: **4g-1** passy (1–7) ✅; **4g-2** rekordy jednej gry (8–10 i 19–21) ✅.
11–18 zrobione w 4e.

| # | Ciekawostka | Co pokazujemy |
|---|---|---|
| 1 | Najwięcej wygranych rund z rzędu (super win / win) | długość passy, gracz, data gry |
| 2 | Najwięcej rund z rzędu zakończonych „wyjściem” | jw. |
| 3 | Najwięcej rund z rzędu zakończonych „bez wyjścia” | jw. |
| 4–7 | Najdłuższa passa gier na pozycji 1 / 2 / 3 / ostatniej | liczba gier, gracz, od–do (daty) |
| 8 | Największy % rund „bez wyjścia” w jednej grze | %, data gry, liczba rund gry, gracz, zajęta pozycja |
| 9 | Największy % rund z „wyjściem” w jednej grze | jw. |
| 10 | Największy % rund wygranych (super win / win) w jednej grze | jw. |
| 11–18 | Pozycje w grach (dawniej: kto w danym miejscu najczęściej jest 1. / 2. / 3. / 4.) | zasady: rozdz. 3 |
| 19 | Największa różnica punktowa w jednej grze (najwięcej − najmniej) | różnica, obaj gracze z sumami, data gry |
| 20 | Najmniejsza różnica punktowa między dowolnymi dwoma graczami w jednej grze | różnica, para graczy z sumami, data gry |
| 21 | Najmniejsza różnica między 1. a ostatnią pozycją w jednej grze | różnica, obaj gracze z sumami, data gry |

### Wspólne

- **Remis między graczami:** pokazujemy wszystkich ex aequo (do 3, potem „+N”), każdego raz, z najnowszym
  takim wynikiem. Od najnowszego, w tym samym dniu alfabetycznie. (Stary skrypt brał pierwszego z listy.)
- Bez progu porównań – to rekordy.

### Passy (1–7) – zrobione w 4g-1

- Liczymy **chronologicznie, także przez granice gier**.
- Kolejne rundy albo gry **gracza**. Gra, w której nie grał, passy **nie przerywa** (w starym skrypcie
  przerywała).
- Passy pozycji: **1., 2., 3. i ostatnia** (zamiast 4.), pozycje jak w sekcji POZYCJE W GRACH – także
  podwójne zaliczenie w grach 2–3-osobowych. Gra, w której gracz nie ma rund, nie ma pozycji i passy
  nie zmienia.
- „Od – do” = daty gier, w których passa się zaczęła i skończyła.
- Kilka pass tej samej długości u jednego gracza → najnowsza.
- W tabeli GRACZ sekcja PASSY (Z RZĘDU): gracz z rundami, który takiej passy nie miał, ma „0”, bez rund „—”.
  Kierunek: wygrane i 1. pozycja – więcej lepiej; bez wyjścia i ostatnia – mniej lepiej; reszta neutralna.
- Passy stoją na końcu: w OGÓLNE pod „Najwięcej i najmniej”, w GRACZ pod sekcją JOKER.
- W zakładce MIEJSCE pass nie ma.

### Rekordy jednej gry (8–10, 19–21) – zrobione w 4g-2

**Wbudowane, poza kreatorem** (etap 6, decyzja K7: rekordy gry z datą i miejscem).

Tylko w OGÓLNE, w części „Rekordy” (po trzech kartach z 4f). Kod: `src/model/statystyki/rekordyGier.ts`.

- **% w jednej grze (8–10):** wygrane, wyjście, bez wyjścia; udział = takie rundy gracza / rundy gry.
  Tylko gry z **co najmniej 5 rundami** (stary skrypt nie miał minimum). Pokazujemy %, gracza, datę,
  miejsce, liczbę rund i pozycję w grze. Remis → każdy gracz raz, z najnowszą taką grą. Rekord 0% → „—”.
- **19 – największa różnica:** najwyższa suma w grze minus najniższa.
- **20 – najmniejsza różnica między dwoma graczami** w jednej grze. Przy kilku parach z tą samą różnicą
  w grze – para z lepszymi pozycjami.
- **21 – najmniejsza różnica między pierwszym a ostatnim** (w starym arkuszu: 1. i 4.; graczy bywa 2–8).
- 19–21: bez minimum rund; liczą się gracze z co najmniej jedną rundą, gra musi mieć ich dwóch. Pokazujemy
  graczy z sumami (od najniższej; ex aequo na krańcu – wszyscy), datę, miejsce, liczbę rund. Remis między
  grami → do 3 gier od najnowszej, potem „+N” (ten sam gracz może się powtórzyć).

**Różnice względem starych arkuszy:** passy pozycji i 11–18 mogą się różnić, bo pozycje liczymy z rund
(poprawione sumy i połączone gry z importu) – to poprawka danych, nie błąd.

---

## 6. Nowe statystyki (krok 4h)

Podkroki: **4h-1** silnik i testy ✅ (bez zmian widocznych, sprawdzone na iPhonie); **4h-2** widoki ✅ (0.16.1);
**4h-3** ekran Pojedynki ✅ (0.17.0). Całość sprawdzona na iPhonie.
Przydział statystyk do ekranów ([`wyniki.md`](wyniki.md), rozdz. 8):

| Statystyka | Pulpit | Karta gracza | Porównanie | Rekordy i passy | Pojedynki |
|---|---|---|---|---|---|
| Średnia, suma, pozycja w rankingu | ✔ ranking | ✔ | ✔ | — | — |
| Forma z 3 gier (pozycje, wygrane rundy, suma) — 4P-1 | ✔ kropki i kafelki | ✔ | ✔ (sekcja Forma od 4h) | — | — |
| Rekordy i ciekawostki z 4g | losowa ciekawostka | ✔ | ✔ | ✔ | — |
| Passy | losowa ciekawostka | ✔ | ✔ | ✔ | — |
| Liderzy (8 par ▲▼) | — | — | — | ✔ | — |
| Pozycje w grach | — | ✔ | ✔ | — | — |
| 4h: rozbicie formy, średnia pozycja, trend, regularność, gdy rozdawał | trend ▲▼ | ✔ | ✔ | skrajności (opcjonalnie) | — |
| 4h: bilans każdy z każdym | — | ✔ (bilans z rywalami) | — | — | ✔ |
| 4h: comeback | — | liczba | liczba | lista | — |
| 4h: najdłuższa i najkrótsza gra | — | — | — | ✔ | — |

### Definicje i kierunek (4h-1)

Wszystkie liczone z tego samego zbioru gier co reszta, więc **chipy grup i filtr „Miejsce” działają także
tutaj**. Progu porównań silnik tu nie stosuje – dojdzie w widokach tam, gdzie statystyka ma kierunek.

| Statystyka | Definicja w skrócie | Kierunek („lepiej”) |
|---|---|---|
| Super win i win w formie | wygrane rundy z okna formy (3 gry) osobno; razem = „wygrane” | więcej lepiej |
| Średnia pozycja | średnia lokat w grach, w których gracz ma rundy | mniej lepiej |
| Trend formy | średnia pozycja z 5 ostatnich gier gracza wobec średniej ze wszystkich | ▲ gdy ostatnie gry lepsze |
| Regularność | odchylenie standardowe punktów w rundzie | neutralny (mniej = równiejsza gra) |
| Gdy rozdawał | kto wtedy najczęściej wygrywa i kto ma najwięcej punktów | neutralny |
| Comeback | liczba gier wygranych po byciu ostatnim w połowie | więcej lepiej |
| Najdłuższa i najkrótsza gra | liczba rund gry | neutralny |

**Średnia pozycja.** Pozycje jak w Podsumowaniu gry (remis „1, 1, 3”). Nie przeliczamy ich na liczbę graczy:
2. pozycja w grze dwuosobowej liczy się tak samo jak 2. w czteroosobowej. Bez gier z pozycją: „—”.

**Trend formy.** N = 5 **ostatnich gier gracza** w zbiorze (nie wspólne okno jak w formie z 3 gier), tylko gry,
w których ma rundy. Porównujemy je ze średnią ze wszystkich jego gier zbioru (te ostatnie też się w niej liczą).

- ▲ – ostatnie 5 ma **niższą** (lepszą) średnią pozycję niż ogół; ▼ – wyższą; „=” – dokładnie równą.
- „—” – mniej niż **8 gier** (N + 3). Przy 5 grach „ostatnie” to wszystkie (zawsze „=”), a przy 6–7 różnicę
  robią jedna–dwie gry.

**Regularność.** Odchylenie standardowe całej populacji (dzielimy przez liczbę rund, jak `ODCH.STANDARD.POPUL`
w Excelu), bo liczymy wszystkie rundy gracza, nie próbkę. Od 2 rund, inaczej „—”. Neutralna, bo super win
(−100) też zwiększa rozrzut – częsty zwycięzca nie jest przez to gorszy.

**Gdy rozdawał.** Dla każdego gracza: rundy, w których **on rozdawał**, a w nich:

- kto najczęściej wygrywał rundę (super win / win), także on sam,
- kto najczęściej miał w rundzie **najwięcej punktów**; przy remisie na najwyższym wyniku rundę dostaje każdy
  z tym wynikiem.

Przy równej liczbie rund pokazujemy wszystkich. To surowe liczby: kto częściej siedzi przy stole, ma więcej
okazji. Liczymy tylko rundy ze znanym rozdającym (gry z aplikacji; historia z Excela się nie liczy).

**Comeback** (**wbudowane, poza kreatorem**, etap 6, K7). Gracz **ostatni po rundzie ⌊n/2⌋** (n = liczba rund gry; przy 5 rundach po 2.) kończy grę na
**1. pozycji**.

- „Ostatni” = najwyższa suma po tych rundach, także ex aequo. „1. pozycja” też może być ex aequo.
- Gdy po połowie **wszyscy mają tę samą sumę**, nikt nie był z tyłu – comebacku nie ma.
- Gra z jedną rundą nie ma połowy.
- Na liście comebacków: gracz, data, miejsce, liczba rund, suma po połowie i na koniec; od najnowszej.

**Najdłuższa i najkrótsza gra** (rekord jednej gry – **wbudowane, poza kreatorem**, K7). Liczba rund gry; bez minimum (liczy się każda zakończona gra z co najmniej
jedną rundą). Remis → wszystkie takie gry od najnowszej (na ekranie do 3, potem „+N”). Bez progu porównań.

### Na ekranie (4h-2)

| Gdzie | Wiersze |
|---|---|
| FORMA (nowa sekcja) | pozycje w 3 grach (kropki), wygrane rundy, super win, win (więcej lepiej), suma (neutralna), trend |
| ŚREDNIE | + regularność (neutralna) |
| POZYCJE W GRACH | + średnia pozycja (mniej lepiej), comebacki (więcej lepiej) |
| PRZY STOLE (dawna JOKER) | Joker (trzy wiersze jak dotąd), rozdawał (rund), gdy rozdawał: wygrywa / najwięcej pkt |

- Wiersze z kierunkiem mają wyróżnienia i „k z n” jak reszta; próg rund jak wszędzie.
- Gracz nieobecny we wszystkich grach okna formy ma „—” i się nie porównuje.
- **Trend** nie ma „k z n” (porównuje gracza z nim samym). Kolor wynika ze strzałki: ▲ granat, ▼ czerwień;
  poniżej progu bez koloru. Pod strzałką dwie średnie: „ostatnie / wszystkie”. Porównujemy wartości dokładne,
  więc przy „1,8 / 1,8” może stać strzałka.
- **Gdy rozdawał:** do 3 imion (alfabetycznie), potem „+N”, pod nimi liczba rund („4×”).

### Bilans każdy z każdym (4h-3)

**Wbudowane, poza kreatorem** (etap 6, K7); Pojedynki w kreatorze = lista życzeń.

W ilu wspólnych grach który z dwóch graczy był wyżej. Kod: `src/model/statystyki/pojedynki.ts`.

- **Wspólna gra** = obaj mają w niej co najmniej jedną rundę (gry 3- i więcej osobowe liczą się dla każdej pary).
- **Wyżej** = mniejsza suma punktów w grze. Ta sama suma = **remis**, liczony osobno:
  wyżej + niżej + remisy = wspólne gry.
- Pary bez wspólnej gry nie ma na liście.
- **Poniżej 5 wspólnych gier** para nie jest oceniana: szara, bez koloru, na końcu. Próg porównań (20% rund)
  tu nie działa – liczy się tylko liczba wspólnych gier pary.
- Chipy grup i filtr „Miejsce” działają jak wszędzie.

### Rekordy czasu gry i rundy (krok 4i-4)

Rekordy jednej gry i rundy – **wbudowane, poza kreatorem** (K7; brak wartości „czas” w formacie kreatora).

W „Rekordach i passach”, po kartach „Najdłuższa / Najkrótsza gra (rundy)”: cztery karty **Najdłuższa gra (czas)**,
**Najkrótsza gra (czas)**, **Najdłuższa runda (czas)**, **Najkrótsza runda (czas)**. To rekordy surowe, bez progu.
Definicje czasów: CLAUDE.md, rozdz. „Czas gry i czas rundy”; kod: `czasyZbioru` (`czasy.ts`), karty w `ogolne.ts`.

- Wartość karty: czas w formacie „1 h 24 min” / „7 min” / „< 1 min”; wpis: data, miejsce, liczba rund gry
  (dla rundy też numer: „10.01.2024 · runda 2”).
- Remis po dokładnych milisekundach (nie po zaokrągleniu do minut): wszystkie takie gry / rundy, od najnowszej,
  do 3 wpisów, potem „+N”.
- Brak czasu = „—”: gry z importu, gry bez `zakonczono` (karty gier; rundy takiej gry mają czasy), pusty zbiór.
- Karty dotyczą zbioru z filtrów ekranu (grupy, miejsce), tak jak reszta Rekordów. Nie zastępują kart „(rundy)” –
  to inna miara (liczba rund, nie czas).

### Tempo gry na pulpicie (krok 4i-5)

Ostatni kafelek pulpitu Wyników (pod ciekawostką, nad linkami): **Tempo gry** – dwie kolumny, **Gra** i **Runda**,
w każdej „śr.” i „mediana”, a pod spodem podpis „z N gier” / „z N rund” (1 → „z 1 gry” / „z 1 rundy”).
Liczy `czasyZbioru` (`czasy.ts`), teksty składa `tempoGry` (`pulpit.ts`), czas formatuje `formatCzasu`.

- Zbiór = gry po filtrach ekranu (grupy, „Miejsce”), te same co w Rekordach i passach; `czasyZbioru` liczone raz
  w `Statystyki.tsx`.
- Średnia i mediana gry: po grach z czasem (`n` = ich liczba). Średnia i mediana rundy: po **wszystkich** rundach
  z czasem, nie średnia ze średnich gier. Mediana przy parzystej liczbie = średnia dwóch środkowych.
- Brak czasów (same gry z importu, gra bez `zakonczono`): „—” i podpis „brak czasów”, bez błędu. Kolumny są
  niezależne – gra bez czasu gry może mieć czasy rund.

### Przeniesione albo usunięte z dawnej listy

- „% gier na 1. i na ostatnim miejscu” → sekcja POZYCJE W GRACH (krok 4e).
- „Najlepsza gra” → rekord „Najmniej punktów w jednej grze” w OGÓLNE (krok 4f).
- „Wyniki w podziale na rok” → etap 6: szablon kreatora, grupowanie gracz × rok ([`kreator.md`](kreator.md), przykład 5.3).
- Usunięte: „% rund zakończonych” (te same dane co „Wygrane”) i „najgorsza gra” (to „Najwięcej pkt
  w grze”).

---

## 7. Rejestr decyzji

| # | Data | Temat | Decyzja |
|---|---|---|---|
| 1 | 2026-12-06 | Architektura | Jeden silnik (`policzStatystyki`) bez Reacta; widoki różnią się tylko filtrem zbioru gier. |
| 2 | 2026-12-06 | Ranking | ~~Ranking sum we wszystkich widokach, także „Globalne”.~~ **Nieaktualne** (decyzja 11). |
| 3 | 2026-12-06 | Grupa | Widok grupy = gry organizowane przez grupę (`gra.grupaId`), niezależnie od składu. |
| 4 | 2026-12-06 | Gracz bez rund | Gra się liczy; suma 0; udziały, średnie i maksima puste. |
| 5 | 2026-12-06 | Remis przy maksimach | Najnowszy wynik (gra, potem runda). |
| 6 | 2026-12-06 | Joker | Liczone tylko rundy z zapisaną informacją (`joker` ≠ null). |
| 7 | 2026-12-06 | Testy | Tylko dane fikcyjne (Gracz A–F, Miejsce X–Y), wyniki policzone ręcznie. Sprawdzenie na prawdziwych danych – jednorazowym skryptem poza repo, wyniki nie trafiają do repo. |
| 8 | 2026-12-06 | Procenty | Jedno miejsce po przecinku; cztery udziały zawsze razem 100,0% (największe reszty). |
| 9 | 2026-12-07 | Układ WYNIKI | ~~Zakładki OGÓLNE \| GRACZ \| MIEJSCE w Grupowe i Globalne.~~ **Nieaktualne od 4P** (decyzje 27–34). |
| 10 | 2026-12-07 | Opis statystyk | Każda statystyka liczona raz, z opisem i kierunkiem. |
| 11 | 2026-12-07 | Ranking | Pozycja i kolejność kolumn według średniej na rundę (zamiast sumy). |
| 12 | 2026-12-07 | Próg porównań | 20% rund najaktywniejszego gracza; Joker osobno, według losowań. |
| 13 | 2026-12-07 | Nazewnictwo | „Miejsce” = lokal, „pozycja” = lokata w grze lub rankingu. |
| 14 | 2026-12-07 | OGÓLNE | Najwięcej / najmniej według udziału (Joker: % wylosowań); remisy: wszyscy ex aequo, do 3 imion, potem „+N”; dochodzi rekord „najmniej punktów w jednej grze”. |
| 15 | 2026-12-07 | MIEJSCE | Bez przełącznika „wybrana grupa / wszystkie grupy”; sekcja pozycji w grach: 1., 2., 3., ostatnia. |
| 16 | 2026-12-07 | Lista dawnego 4f | Usunięte „% rund zakończonych” i „najgorsza gra”; „wyniki w podziale na rok” → etap 6. |
| 17 | 2026-12-07 | Joker a próg rund | Gracz poniżej progu rund nie jest wyróżniany także w wierszach Jokera. |
| 18 | 2026-12-07 | Rekordy w GRACZ | Dochodzi „Najmniej pkt w grze”, zasady jak „Najwięcej pkt w grze”. |
| 19 | 2026-12-07 | Pozycje w grach | 1., 2., 3., ostatnia; % od rozegranych gier; podwójne zaliczenie w grach 2–3-osobowych zamierzone. |
| 20 | 2026-12-07 | Pozycje a gracz bez rund | Gra liczy się w mianowniku, bez pozycji; bez żadnej rundy w zbiorze „—”. |
| 21 | 2026-12-07 | Domyślny lokal | Lokal najnowszej gry, która ma lokal. |
| 22 | 2026-12-07 | Remis w rekordach OGÓLNE | Każdy gracz raz, ze swoim najnowszym takim wynikiem. |
| 23 | 2026-12-07 | Remis w ciekawostkach | Wszyscy ex aequo, jak w rekordach OGÓLNE. |
| 24 | 2026-12-07 | Passy a nieobecność | Gra bez gracza nie przerywa passy. |
| 25 | 2026-12-07 | Passy pozycji | 1., 2., 3. i ostatnia (zamiast 4.). |
| 26 | 2026-12-07 | % w jednej grze | Tylko gry z co najmniej 5 rundami. |
| 27 | 2026-12-07 | D1: układ WYNIKI | Pulpit i 4 ekrany szczegółów zamiast zakładek; OGÓLNE znika. |
| 28 | 2026-12-07 | D2: zakres | Jeden pasek chipów grup, wielokrotny wybór (dwa zaznaczone = wszystkie), minimum jeden, domyślnie grupa ostatniej gry. |
| 29 | 2026-12-07 | D3: miejsce | Filtr całego ekranu; przy filtrze lokalu passy ukryte. |
| 30 | 2026-12-07 | D4: ranking na pulpicie | Średnia na rundę, suma, forma (kropki z 3 gier); trend po ustaleniu N. |
| 31 | 2026-12-07 | D5: kafelki | 3 stałe i 1 losowa ciekawostka. |
| 32 | 2026-12-07 | D6: Karta gracza | Pozycja przy statystyce i przyciski ‹ ›. |
| 33 | 2026-12-07 | D7: Porównanie | Sekcje zwinięte poza Podsumowaniem; 8 par → Liderzy. |
| 34 | 2026-12-07 | D8: kolejność | Najpierw układ (4P), potem 4h. |
| 35 | 2026-12-07 | Trend formy | N = 5 ostatnich gier gracza wobec wszystkich; od 8 gier; równość „=”; trend także w rankingu pulpitu. |
| 36 | 2026-12-07 | „Zaraz po rozdającym” | Usunięte z planu; „Przy stole” to Joker i „Gdy rozdawał”. |
| 37 | 2026-12-07 | Rozbicie wygranych | Super win i win osobno w formie z 3 gier. |
| 38 | 2026-12-07 | Regularność | Neutralna: bez kolorów i bez „k z n”. |
| 39 | 2026-12-07 | Comeback przy remisie | Gdy po połowie wszyscy mają tę samą sumę, comebacku nie ma. |
| 40 | 2026-12-07 | Długość gry a ciekawostka | Najdłuższa i najkrótsza gra nie wchodzą do losowej ciekawostki. |
| 41 | 2026-12-07 | Lista comebacków | Na ekranie 3 najnowsze, reszta po „Pokaż wszystkie”. |
| 42 | 2026-12-07 | Pojedynki: układ | Wybrany gracz (chipy) i lista jego rywali; ta sama lista na Karcie gracza. |
| 43 | 2026-12-07 | Pojedynki: remis | Liczony osobno („12 : 8, remisy 1”). |
| 44 | 2026-12-07 | Pojedynki: mało gier | Poniżej 5 wspólnych gier szaro, bez koloru, na końcu. |
| 45 | etap 6, 6-0 | Kreator a wbudowane | Pojedynki, rekordy jednej gry (z datą i miejscem) i comebacki są wbudowane, poza kreatorem; Pojedynki w kreatorze = lista życzeń. Pozostałe decyzje: [`kreator.md`](kreator.md), rozdz. 3. |

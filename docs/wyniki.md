# Projekt WYNIKI, wersja 2

Pulpit i ekrany szczegółów zamiast zakładek OGÓLNE | GRACZ | MIEJSCE. Wdrożone w krokach 4P-1…4P-4
i 4h (rozdz. 9); całość od 0.17.0, sprawdzona na iPhonie. Układ z 0.15.0 i poprzednia wersja tego pliku są
w historii gita. Definicje statystyk: [`statystyki.md`](statystyki.md).

Rozdziały 2 i 3 są przeniesione bez zmian, więc używają dawnych nazw: **GRACZ** = Porównanie, **OGÓLNE** =
Rekordy i passy, **MIEJSCE** = filtr miejsca.

## 1. Struktura ekranu

- Nagłówek podstrony: ‹ i tytuł WYNIKI. Stan wewnątrz widoku `statystyki`: podekran = `pulpit` | `karta` |
  `porownanie` | `rekordy` | `pojedynki`, oraz zakres i miejsce. ‹ z podekranu wraca na pulpit (zakres
  i miejsce zostają), z pulpitu na ekran startowy.
- Chipy grup, pigułka Miejsce i linia „N gier · M rund · od–do” są widoczne **na każdym podekranie**
  (decyzja z 4P-2). Pod linią podekran ma swoją nazwę.
- **Pasek zakresu:** chipy wszystkich grup z bazy, wielokrotny wybór. Co najmniej jedna zaznaczona
  (ostatniej nie da się odznaczyć). Domyślnie zaznaczona tylko grupa ostatniej gry. Wszystkie zaznaczone =
  dawne Globalne. Wybór nie jest zapamiętywany po wyjściu z WYNIKI (aplikacja nie przechowuje „bieżącej
  grupy”).
- **Zbiór gier:** gry zakończone, nieusunięte, z `gra.grupaId` wśród zaznaczonych grup; gdy wybrany jest
  lokal, dodatkowo `lokalizacjaId`. Reszta zasad jak dziś (skład gry, widok grupy = gry organizowane przez
  grupę).
- **Filtr miejsca:** pigułka „Miejsce: wszystkie ▾” obok paska zakresu. Lista: lokale z zakończonymi grami
  w bieżącym zbiorze grup (według liczby gier malejąco) + „wszystkie” (domyślnie). Gry bez lokalu liczą się
  tylko przy „wszystkie”. Jeśli po zmianie zakresu wybrany lokal nie ma gier, filtr wraca do „wszystkie”.
  Filtr dotyczy wszystkich podekranów.
- Linia pod paskiem: „N gier · M rund · od–do” (dawny nagłówek MIEJSCE).
- Filtr lokalu ukrywa passy: kartę Najdłuższe passy, sekcję Passy (z rzędu) i passy w puli losowej
  ciekawostki.
- Zbiór bez zakończonych gier: komunikat zamiast treści.

## 2. Opis statystyk

Silnik liczy każdą statystykę raz, dla każdego gracza ze zbioru. Każda statystyka ma opis:

- klucz,
- etykieta,
- sekcja,
- format: liczba / procent z liczbą / średnia / rekord z kontekstem,
- kierunek: `mniej_lepiej` / `wiecej_lepiej` / `neutralny`.

Widoki tylko pokazują te dane:

- **GRACZ:** wszyscy gracze obok siebie w tabeli.
- **OGÓLNE:** skrajności (najwięcej / najmniej) i rekordy pojedynczych rund i gier.
- **MIEJSCE:** tabela GRACZ dla zbioru zawężonego do lokalu.

Z pola kierunek wynikają kolory i strzałki. Ten sam opis wykorzysta kreator statystyk (etap 6).

## 3. Zasady porównań

- **Pozycja w rankingu** = średnia punktów na rundę rosnąco (mniej = lepiej), remis „1, 1, 3”.
  Zastępuje ranking po sumie (decyzja z 06.12.2026). Kolumny idą według pozycji, a przy remisie
  alfabetycznie.
- **Próg porównań:** gracz jest porównywalny, gdy ma co najmniej 20% liczby rund najaktywniejszego
  gracza w zbiorze (zaokrąglenie w górę). Dla Jokera próg liczy się osobno: co najmniej 20% liczby
  losowań gracza, który losował najczęściej, i co najmniej jedno losowanie.
- **Gracz poniżej progu:**
  - kolumna wyszarzona, na końcu tabeli (między sobą według średniej),
  - pozycja „—”,
  - bez wyróżnień,
  - pomijany w zestawieniu najwięcej / najmniej w OGÓLNE.
- Rekordy pojedynczych rund i gier w OGÓLNE liczą się bez progu.
- Gracz w składzie bez rund ma średnią „—” i jest poniżej progu.
- Udziały to procent rund rozegranych przez gracza (jak dziś). Cztery sposoby zakończenia dają razem
  100,0%. Wygrane = super win + win.
- Wyróżnienia w wierszu tabeli liczą się tylko wśród graczy porównywalnych, gdy jest ich co najmniej
  dwóch i wartości nie są wszystkie równe:
  - najlepsza wartość: granat, pogrubiona,
  - najgorsza: czerwień,
  - remis: wyróżnieni wszyscy,
  - statystyki neutralne bez wyróżnień,
  - remis to równość dokładnych wartości, przed zaokrągleniem.
- **Nazewnictwo:** „miejsce” = lokal (miejsce rozgrywek), „pozycja” = lokata w grze albo w rankingu.
- Format bez zmian: przecinek dziesiętny, minus „−”, procenty i średnie z jednym miejscem po
  przecinku, brak danych = „—”.

## 4. Pulpit

### Ranking

Karta, gracze w wierszach (2–8 wierszy, bez przewijania w bok):

- kolumny: pozycja, imię, średnia na rundę (główna, pogrubiona), suma, forma,
- kolejność jak dziś (średnia rosnąco, remis alfabetycznie), gracze poniżej progu na końcu, wyszarzeni,
  pozycja „—”,
- dotknięcie wiersza otwiera Kartę gracza.

### Forma

- Ostatnie N = 3 gry zbioru (wspólne okno dla wszystkich; kolejność: data lokalna, potem `utworzono`),
  najnowsza z prawej.
- Kropka = pozycja gracza w tej grze (jak w Podsumowaniu gry, remis „1, 1, 3”): 1. pozycja granatowa,
  ostatnia pozycja z czerwoną obwódką, pozostałe neutralne. W kropce stoi cyfra pozycji (kolor nie jest
  jedynym nośnikiem).
- Gracz bez rund w tej grze: pusta kropka „–”.
- Gdy zbiór ma mniej niż 3 gry, tyle kropek, ile gier.
- Od 4h-2 obok kropek trend ▲▼ / „=” (N = 5, [`statystyki.md`](statystyki.md), rozdz. 6); poniżej 8 gier „—”.
  Wiersz poniżej progu bez kolorów.

### Kafelki (pod rankingiem)

- **Ostatnia gra:** data, lokal, zwycięzca (1. pozycja; remis: wszyscy ex aequo, do 3 imion, potem „+N”)
  i jego suma.
- **Najlepsza forma:** gracz z najniższą średnią pozycją w oknie 3 gier; tylko gracze porównywalni
  i z co najmniej 2 grami w oknie; remis: ex aequo.
- **Wygrane rundy z 3 ostatnich gier:** gracz z największą liczbą wygranych rund (super win + win)
  w oknie, liczba obok; remis: ex aequo.
- **Losowa ciekawostka:** jedna pozycja z puli rekordów (9 kart) i pass (7), losowana przy otwarciu ekranu
  WYNIKI (nie przy każdym renderze), z dotknięciem prowadzącym do Rekordów i pass. Przy filtrze lokalu pula
  bez pass. Losowanie robi widok; silnik zwraca tylko listę kandydatów.

- **Tempo gry** (od 4i-5, 0.18.8): szeroki kafelek na końcu – średnia i mediana czasu gry oraz rundy z podpisem
  „z N gier / rund”; brak czasów = „—” ([`statystyki.md`](statystyki.md), „Tempo gry na pulpicie”).

### Linki

Porównanie graczy, Rekordy i passy, Pojedynki.

## 5. Karta gracza

- Pełny widok jednego gracza, pionowo. Nagłówek: pozycja, imię, średnia na rundę, liczba gier. Niżej
  sekcje jak w Porównaniu (rozwinięte).
- **Pozycja przy statystyce:** przy każdej statystyce z kierunkiem „mniej lepiej” lub „więcej lepiej”
  napis „k z n”, gdzie n = liczba graczy porównywalnych w zbiorze (dla Jokera: porównywalnych według progu
  Jokera), a k = pozycja według kierunku, remis „1, 1, 3”. Statystyki neutralne i gracz poniżej progu: bez
  pozycji.
- Przyciski ‹ › przełączają na poprzedniego i następnego gracza według kolejności rankingu (gracze poniżej
  progu na końcu). Gest przesunięcia tylko, jeśli nie koliduje z gestem „wstecz” w Safari (w razie
  wątpliwości – zapytać).
- Dotknięcie rekordu → szczegóły (gra, data, lokal); pozycji w grach → lista gier na tej pozycji (jak
  dziś).
- Zrobione w 4P-4: bez gestu przesunięcia (tylko ‹ ›, na końcach rankingu wyłączone, bez zawijania);
  zmiana gracza nie przewija ekranu; ‹ w nagłówku zawsze wraca na pulpit (także po wejściu z Porównania);
  gracz bez gier w nowym zakresie → komunikat zamiast Karty.
- Od 4h-2 karta ma: formę, trend, średnią pozycję, regularność, sekcję Przy stole i liczbę comebacków.
  Od 4h-3 na końcu karta „Bilans z rywalami” (jak w Pojedynkach, rozdz. 7a).

## 6. Porównanie (dawna tabela GRACZ)

- Ta sama tabela: statystyki w wierszach, gracze w kolumnach, przyklejona kolumna nazw, przewijanie w bok,
  wyróżnienia, dotknięcie imienia → Karta gracza. Wiersze, formaty i kierunki:
  [`statystyki.md`](statystyki.md), rozdz. 3.
- Sekcje zwinięte, otwarte tylko Podsumowanie. Sekcje: Podsumowanie, Forma, Zakończenia rund, Średnie,
  Rekordy, Pozycje w grach, Przy stole, Passy (z rzędu; ukryte przy filtrze lokalu).
- Zawartość zależy od zakresu i filtra miejsca.
- Od 4h-2: sekcje Forma i Przy stole (Joker + gdy rozdawał), regularność w Średnich, średnia pozycja
  i liczba comebacków w Pozycjach w grach.

## 7. Rekordy i passy (dawne OGÓLNE)

Trzy sekcje z nagłówkami (bez zwijania; do decyzji po 4h):

- **Rekordy:** 9 kart jak w 0.15.0 (najwięcej pkt w rundzie, najwięcej i najmniej pkt w grze, sześć kart
  z 4g-2); remis: wszyscy ex aequo (do 3, potem „+N”); bez progu. Od 4h-2 także najdłuższa i najkrótsza gra
  (poza losową ciekawostką) oraz lista comebacków: 3 najnowsze, reszta po „Pokaż wszystkie”.
- **Liderzy:** dawne 8 par najwięcej ▲ / najmniej ▼ (zasady i kolejność jak w dawnym OGÓLNE: wygrane;
  super win; win; bez wyjścia; śr. przy bez wyjściu; wyjście; śr. przy wyjściu; Joker). Zasady:
  [`statystyki.md`](statystyki.md), rozdz. 3.
- **Najdłuższe passy:** karta jak w 0.15.0; ukryta przy filtrze lokalu.

## 7a. Pojedynki (4h-3)

- Chipy z imionami (kolejność rankingu), jeden wybrany. Domyślnie pierwszy z rankingu; wybór jest wspólny
  z Kartą gracza (po wyjściu z czyjejś Karty Pojedynki pokazują tę samą osobę).
- Pod chipami karta „… kontra”: wiersz na rywala – imię, liczba wspólnych gier, remisy (gdy są) i bilans
  „wyżej : niżej”. Granat, gdy wybrany gracz prowadzi, czerwień, gdy przegrywa, bez koloru przy równym.
- Rywale w kolejności rankingu; pary poniżej 5 wspólnych gier szare, bez kolorów, na końcu, z dopiskiem.
- Definicja liczenia: [`statystyki.md`](statystyki.md), rozdz. 6.

## 8. Przydział statystyk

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

## 9. Kroki

- **4P-1.** ✅ Silnik: filtr z wieloma grupami, forma z N gier, pozycja gracza przy statystyce, dane kafelków.
  Bez zmian widocznych; numer wersji zostaje (0.15.0).
- **4P-2.** ✅ Pulpit: pasek zakresu, pigułka Miejsce, linia „N gier · M rund · od–do”, ranking z formą,
  kafelki, linki. Dotychczasowe widoki GRACZ i OGÓLNE dostępne jako Porównanie i Rekordy i passy (treść bez
  zmian). Wersja 0.15.1. Zrobione od razu: ukrycie pass przy filtrze lokalu i usunięcie zakładek. Do czasu 4P-4
  dotknięcie wiersza rankingu otwiera dotychczasowe okno gracza.
- **4P-3.** ✅ Porównanie ze zwiniętymi sekcjami; Rekordy i passy z sekcjami Rekordy / Liderzy / Najdłuższe
  passy. Wersja 0.15.2.
- **4P-4.** ✅ Karta gracza z pozycjami i ‹ ›; sprzątanie starych komponentów i stylów (`index.css`, jeśli nic
  innego ich nie używa); dokumentacja. Wersja 0.16.0. (`index.css` bez zmian – służy tylko Ustawieniom.)
- **4h.** Nowe statystyki według rozdz. 8:
  - **4h-1.** ✅ Silnik i testy (definicje: [`statystyki.md`](statystyki.md), rozdz. 6). Bez zmian widocznych.
  - **4h-2.** ✅ Porównanie, Karta gracza, trend w rankingu, Rekordy i passy. Wersja 0.16.1.
  - **4h-3.** ✅ Pojedynki i bilans z rywalami na Karcie gracza. Wersja 0.17.0.

**Kryterium 4P:**

- liczby identyczne jak w 0.15.0 (poza kolejnością, pozycjami i nowymi elementami),
- dwa chipy = dawne Globalne, jeden chip = dawne Grupowe, filtr lokalu = dawne MIEJSCE,
- każdy ekran z 0.15.0 osiągalny: ranking (nowy), karta gracza (wiersz rankingu), tabela porównawcza
  (Porównanie), rekordy, Liderzy i passy (Rekordy i passy), pozycje w grach i szczegóły rekordów
  (Porównanie i Karta),
- czytelne na iPhonie SE i Pro Max.

## 10. Decyzje z 07.12.2026

- **D1:** pulpit + 4 ekrany szczegółów zamiast zakładek; OGÓLNE znika.
- **D2:** jeden pasek chipów grup, wielokrotny wybór (dwa zaznaczone = wszystkie), minimum jeden, domyślnie
  grupa ostatniej gry.
- **D3:** MIEJSCE = filtr całego ekranu; przy filtrze lokalu passy ukryte.
- **D4:** ranking: średnia na rundę, suma, forma (kropki z 3 gier); trend po ustaleniu N.
- **D5:** 3 stałe kafelki + 1 losowa ciekawostka.
- **D6:** Karta gracza z pozycją przy statystyce i ‹ ›.
- **D7:** Porównanie zwinięte poza Podsumowaniem; 8 par → Liderzy.
- **D8:** najpierw układ (4P), potem 4h.

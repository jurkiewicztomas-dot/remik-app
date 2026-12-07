# Projekt WYNIKI

## 1. Struktura ekranu

- Nagłówek podstrony: ‹ i tytuł WYNIKI.
- Przełącznik GRUPOWE | GLOBALNE, domyślnie Grupowe.
- Tylko w Grupowe: wybór grupy (chipy, lista grup z bazy), domyślnie grupa ostatniej gry.
- Zakładki OGÓLNE | GRACZ | MIEJSCE, w tej kolejności. Domyślna jest OGÓLNE.
- Zbiór gier: Grupowe = `{ grupaId }`, Globalne = wszystkie gry. MIEJSCE dodaje `lokalizacjaId`.
  Zasady jak dziś: tylko gry zakończone, bez usuniętych rekordów, widok grupy = gry z `gra.grupaId`.
- Grupowe i Globalne mają identyczny układ. Różni je tylko zbiór gier.
- Zbiór bez zakończonych gier: komunikat zamiast treści.

## 2. Zasada: liczymy raz, oglądamy na trzy sposoby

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

## 4. GRACZ: tabela porównawcza

- Wiersze to statystyki, kolumny to gracze. Nagłówek kolumny: „1. Gracz A” (pozycja i imię).
- Pierwsza kolumna (nazwy statystyk) i wiersz nagłówka są przyklejone. Przy wielu graczach tabela
  przewija się w bok wewnątrz karty.
- Co drugi wiersz ma tło `--szary-wiersz`. Liczby mają `tabular-nums`.
- Sekcje są zwijane (dotknięcie nagłówka sekcji), domyślnie wszystkie rozwinięte.
- W komórkach udziałów procent stoi u góry, a liczba (mała) pod nim.
- Dotknięcie imienia otwiera kartę szczegółów gracza: dzisiejszą treść karty w nowym stylu.
  Nagłówek karty: pozycja, imię, średnia na rundę, liczba gier.
- Dotknięcie komórki rekordu pokazuje szczegóły: wartość, datę, miejsce, a w rekordzie gry także
  liczbę rund.
- Dotknięcie komórki z pozycją w grach pokazuje listę tych gier: data, miejsce, pozycja (od najnowszej).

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
| POZYCJE W GRACH (od 4e) | 1. pozycja | % gier gracza i liczba | więcej lepiej |
| | 2. pozycja | % i liczba | neutralny |
| | 3. pozycja | % i liczba | neutralny |
| | Ostatnia pozycja | % i liczba | mniej lepiej |
| JOKER | Losował | liczba | neutralny |
| | Wylosował | liczba | więcej lepiej |
| | % wylosowań | % | więcej lepiej |
| PASSY (Z RZĘDU) (od 4g; nie w MIEJSCE) | Wygrane rundy, gry na 1. pozycji | liczba | więcej lepiej |
| | Rundy bez wyjścia, gry na ostatniej pozycji | liczba | mniej lepiej |
| | Rundy z wyjściem, gry na 2. i 3. pozycji | liczba | neutralny |

W komórkach rekordów przy remisie obowiązuje nadal najnowszy wynik (jak dziś).
„Najmniej pkt w grze” liczy tylko gry, w których gracz ma co najmniej jedną rundę.

## 5. OGÓLNE (krok 4f) ✅ zrobione w 0.14.0

### A. Rekordy

Karty, bez progu, remis: wszyscy ex aequo, do 3 pozycji, potem „+N”.

- **Najwięcej punktów w jednej rundzie:** gracz, punkty, data, miejsce.
- **Najwięcej punktów w jednej grze:** gracz, punkty, liczba rund, data, miejsce.
- **Najmniej punktów w jednej grze:** gracz, punkty, liczba rund, data, miejsce. Liczą się tylko gry,
  w których gracz ma co najmniej jedną rundę.
- **Od 4g-2 (0.15.0)** sześć kolejnych kart: największy % wygranych, „wyjścia” i „bez wyjścia” w grze
  (od 5 rund) oraz największa i dwie najmniejsze różnice punktów ([`statystyki.md`](statystyki.md), rozdz. 5).

### B. Najwięcej ▲ / najmniej ▼

Jeden wiersz to jedna statystyka z dwiema stronami. Biorą w nim udział tylko gracze porównywalni.
Udziały porządkujemy według procentu, liczba stoi obok. Przy remisie pokazujemy wszystkich ex aequo,
do 3 imion, potem „+N”. Kolejność wierszy:

1. Wygrane (super win + win): gracz, %, liczba
2. Super win: gracz, %, liczba
3. Win: gracz, %, liczba
4. Bez wyjścia: gracz, %, liczba
5. Śr. przy bez wyjściu: gracz, średnia
6. Wyjście: gracz, %, liczba
7. Śr. przy wyjściu: gracz, średnia
8. Joker: gracz, % wylosowań (wylosował / losował), liczba wylosowanych

Kolory wynikają z kierunku. Przy „więcej lepiej” ▲ jest granatowe, a ▼ czerwone. Przy „mniej lepiej”
odwrotnie. Neutralne bez kolorów. Brak danych (np. Joker w grach z historii): „—”.

Decyzje przy wykonaniu (07.12.2026):

- W rekordzie każdy gracz występuje raz, ze swoim najnowszym takim wynikiem (jak w tabeli GRACZ).
  Posiadacze rekordu idą od najnowszego, w tym samym dniu alfabetycznie.
- W „najwięcej / najmniej” remisujący idą alfabetycznie. Gdy wszyscy mają tę samą wartość (albo
  porównywalny jest jeden gracz), obie strony pokazują te same osoby, bez kolorów.
- Kod: `src/model/statystyki/ogolne.ts` (`zestawienieOgolne`), widok `src/Ogolne.tsx`.

### C. Najdłuższe passy (od 4g-1)

Ostatnia część zakładki: jedna karta z siedmioma passami (długość, gracz, okres), bez progu porównań.

## 6. MIEJSCE (krok 4e) ✅ zrobione w 0.13.0

- Chipy lokali: tylko lokale z zakończonymi grami w bieżącym zbiorze (Grupowe: gry grupy, Globalne:
  wszystkie gry). Kolejność według liczby gier malejąco. Domyślnie lokal ostatniej gry w zbiorze.
  Gry bez lokalu są pomijane.
- Karta nagłówka: liczba gier, liczba rund, okres (data pierwszej i ostatniej gry).
- Tabela taka sama jak w GRACZ, ze wszystkimi sekcjami, dla gier tego lokalu.
- Nie ma przełącznika „wybrana grupa / wszystkie grupy” (z dawnego planu 4d), bo zastępuje go
  GRUPOWE | GLOBALNE.
- **Pozycje w grach:** 1., 2., 3. i ostatnia pozycja. Sekcja jest widoczna także w GRACZ, bo to ta
  sama tabela. Zasady:
  - pozycję w grze liczymy tak samo jak w Podsumowaniu ekranu gry (suma rosnąco, remis „1, 1, 3”),
  - remis liczy się jako ta pozycja,
  - ostatnia pozycja to najwyższa suma w grze, także ex aequo,
  - w grze 2- i 3-osobowej ta sama gra liczy się zarówno w „2./3. pozycja”, jak i w „Ostatnia
    pozycja”,
  - procent liczymy od liczby gier gracza w zbiorze.

Decyzje przy wykonaniu (07.12.2026):

- Sekcja POZYCJE W GRACH stoi po REKORDACH, przed JOKEREM.
- Gracz w składzie bez rund: gra liczy się w jego „Gry” (i w mianowniku procentów), ale nie daje
  pozycji. Gracz bez ani jednej rundy ma w tej sekcji „—”. Szczegóły: [`statystyki.md`](statystyki.md),
  rozdz. 3.
- Domyślny lokal: lokal najnowszej gry, która ma lokal (nowsza gra bez lokalu się nie liczy).
- Chip pokazuje samą nazwę lokalu; liczba gier jest w karcie nagłówka.
- Okres w nagłówku to jedna data, gdy wszystkie gry są z jednego dnia.
- Wybór lokalu wraca na domyślny po zmianie zakresu, grupy lub zakładki.
- Kod: `src/model/statystyki/lokale.ts` (lista lokali, domyślny, okres); zawężenie gier robi istniejące
  `filtrujGry`.

## 7. Przydział ciekawostek (4g) i nowych statystyk (4h)

| Statystyka | OGÓLNE | GRACZ | MIEJSCE |
|---|---|---|---|
| Ciekawostki 1–7 (passy rund i gier) | najdłuższa passa (gracz, długość, od–do) | najdłuższa passa każdego | — |
| Ciekawostki 8–10 i 19–21 (rekordy jednej gry) | ✔ rekordy | — | — |
| Ciekawostki 11–18, „% gier na 1. i ostatnim miejscu” z dawnego 4f | — | sekcja POZYCJE W GRACH | ta sama sekcja dla lokalu |
| Forma z N gier, średnia pozycja, trend formy, regularność, „gdy rozdawał”, „zaraz po rozdającym” | skrajności (opcjonalnie) | ✔ wiersze | ✔ |
| Bilans każdy z każdym | — | osobna tabela gracz × gracz pod główną | — |
| Comeback | lista zdarzeń | liczba | — |
| Najdłuższa i najkrótsza gra | ✔ rekordy | — | — |

Usunięte z dawnego 4f:

- „% rund zakończonych”, bo to te same dane co „Wygrane”,
- „najgorsza gra”, bo to „Najwięcej pkt w grze”.

Przeniesione z dawnego 4f:

- „najlepsza gra” do rekordów OGÓLNE w kroku 4f („Najmniej pkt w grze”),
- „wyniki w podziale na rok” do etapu 6 (filtr okresu).

## 8. Kroki

- **4d.** Szkielet WYNIKI w nowym stylu, tabela GRACZ, w silniku ranking według średniej, próg i opis
  statystyk.
- **4e.** MIEJSCE i sekcja POZYCJE W GRACH (także w GRACZ). ✅ 0.13.0
- **4f.** OGÓLNE: skrajności i rekordy, testy, widok. ✅ 0.14.0
- **4g.** Ciekawostki 1–21 (dawne 4e), według przydziału z rozdz. 7. ✅ 4g-1 (passy), 4g-2 (rekordy jednej gry). Definicje: [`statystyki.md`](statystyki.md), rozdz. 5.
- **4h.** Nowe statystyki (dawne 4f), według przydziału z rozdz. 7.

WYNIKI w nowym stylu są od wersji 0.10.7 (krok W4 etapu 4W, zamkniętego w 0.11.0). Krok 4d zmienia ich
układ: zamiast kart graczy jest tabela porównawcza.

## 9. Decyzje z 07.12.2026

- W Grupowe i Globalne są zakładki OGÓLNE | GRACZ | MIEJSCE (wcześniej Gracze i Miejsca).
- Każda statystyka jest liczona raz i ma opis z kierunkiem. GRACZ to tabela porównawcza, OGÓLNE to
  skrajności i rekordy, MIEJSCE to tabela z filtrem lokalu.
- Pozycja w rankingu i kolejność kolumn według średniej na rundę (zamiast sumy).
- W OGÓLNE najwięcej / najmniej według udziału w rundach gracza, z liczbą obok. Joker według
  % wylosowań.
- Próg porównań: 20% rund najaktywniejszego gracza.
- Remisy w OGÓLNE: wszyscy ex aequo, do 3 imion, potem „+N”.
- „Miejsce” oznacza lokal, a „pozycja” lokatę w grze lub rankingu.
- Przełącznik „wybrana grupa / wszystkie grupy” w MIEJSCE usunięty.
- MIEJSCE ma sekcję pozycji w grach: 1., 2., 3. i ostatnia pozycja.
- W OGÓLNE dochodzi rekord „najmniej punktów w jednej grze”.
- Usunięte z 4f: „% rund zakończonych” i „najgorsza gra”. „Wyniki w podziale na rok” przechodzą do
  etapu 6.
- Próg Jokera: co najmniej 1 losowanie i ≥20% losowań najczęściej losującego.
- Rekord „Najmniej pkt w grze” przeniesiony z 4f do 4d (tabela GRACZ).

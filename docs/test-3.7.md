# Krok 3.7 – lista kontrolna pełnego testu

Test całego przepływu na **arkuszu testowym** („Remik TEST”), przed przejściem na właściwy arkusz.
Przechodzisz go na iPhonie (aplikacja z ekranu początkowego), a arkusz sprawdzasz na komputerze.
Każdy punkt ma **oczekiwany wynik** – gdy wygląda inaczej, zapisz numer punktu i co widzisz.

> Gry założone w tym teście zostają tylko w arkuszu testowym. Przed przejściem na właściwy arkusz
> telefon jest czyszczony („Wyczyść dane”), więc nie trafią do prawdziwych danych.

Nazwy w przykładach są fikcyjne – użyj dowolnych graczy z listy w aplikacji.

---

## 0. Przygotowanie

- [ ] Stopka aplikacji pokazuje wersję **0.7.0** (albo nowszą).
- [ ] Pasek stanu: **Remik TEST** i „✓ wszystko wysłane”.
- [ ] ⚙ → **Sprawdź połączenie** → ✅ „Połączono z arkuszem „Remik TEST””, bez ostrzeżenia o zegarze.
- [ ] ⚙ → „To urządzenie” → **Pamięć trwała: tak**.
- [ ] Zapisz liczbę gier z listy (filtr „wszystkie”, napis „gier: X”): **X = ____**.

## 1. Import (ponowny)

- [ ] **Importuj** → ten sam `remik-import.json` co wcześniej.
  Oczekiwane: liczba gier się nie zmienia (X), pasek wraca do „✓ wszystko wysłane”.
- [ ] Arkusz: liczba wierszy w zakładkach `gry` i `rundy_wyniki` **nie wzrosła** (upsert po `id`).

## 2. Nowa gra

- [ ] **Nowa gra** → grupa, data = dziś, **+ Nowe miejsce…** → „Test 3.7”, **3 graczy**,
  kolejność ustawiona ▲▼ → **Utwórz grę**.
  Oczekiwane: otwiera się ekran gry, „Runda 1”, znaczek **R** przy pierwszym graczu.
- [ ] Arkusz: w `gry` nowy wiersz ze `status` = `w_toku`; w `gra_gracze` 3 wiersze z `miejscePrzyStole`
  1, 2, 3; w `lokalizacje` nowe miejsce „Test 3.7”.

## 3. Rundy

- [ ] Runda 1: **SUPER WIN** u jednego gracza, pozostałym np. 25 i 120 → **Zapisz rundę**.
- [ ] Runda 2: **WIN** u innego gracza, reszta np. 10 i 80 → zapisz. **R** przesunęło się na gracza 2.
- [ ] Runda 3: zapisz dowolną poprawną rundę. **R** u gracza 3.
- [ ] Runda 4: **R** wraca do gracza 1 (3 graczy → co trzecia runda). Zapisz.
- [ ] Blokady (przed zapisem rundy 5, potem wyczyść pola):
  - dwóch graczy z WIN → „Zapisz rundę” nieaktywne,
  - nikt bez WIN/SUPER WIN → nieaktywne,
  - punkty 1, 301 albo −60 → nieaktywne (z opisem błędu).
- [ ] „Podsumowanie”: miejsca, sumy i liczby zakończeń zgadzają się z tym, co wpisałeś.
- [ ] Arkusz: w `rundy_wyniki` 12 wierszy tej gry (4 rundy × 3 graczy), `rozdawal` = `TRUE` w jednym
  wierszu każdej rundy.

## 4. Poprawka rundy

- [ ] ✎ przy rundzie 2 → nagłówek „Poprawka rundy 2”, pola z obecnymi punktami, **R** jak w rundzie 2.
- [ ] Zmień punkty jednego gracza (np. 10 → 15) → **Zapisz poprawkę**.
  Oczekiwane: tabela pokazuje nową wartość, podsumowanie się przelicza.
- [ ] „Zapisz poprawkę” jest nieaktywne, dopóki nic nie zmienisz (sprawdź na innej rundzie, potem **Anuluj**).
- [ ] Arkusz: wiersz tej rundy ma **to samo `id`** i nowsze `zmieniono` – nie przybyło wierszy.

## 5. Cofnięcie rundy

- [ ] **Cofnij rundę 4** → **Tak, cofnij**. Oczekiwane: runda 4 znika, formularz „Runda 4” pusty.
- [ ] Arkusz: 3 wiersze rundy 4 mają `usunieto` = `TRUE`.
- [ ] Wpisz rundę 4 jeszcze raz (inne punkty) → zapisz.
  Arkusz: **te same 3 wiersze** (te same `id`), `usunieto` = `FALSE`, nowe punkty.
- [ ] Wpisz jakieś punkty w formularzu rundy 5, nie zapisuj: „Cofnij rundę” i „Zakończ grę” są
  nieaktywne, widać podpowiedź o niezapisanych punktach. Wyczyść pola.

## 6. Koniec i wznowienie

- [ ] **Zakończ grę** → **Tak, zakończ**. Oczekiwane: znaczek „zakończona”, brak formularza i ✎.
- [ ] Lista gier: przy tej grze przycisk **Pokaż grę**.
- [ ] **Pokaż grę** → widać termin wznowienia (24 h od założenia) i **Wznów grę** → gra znów „w toku”,
  formularz „Runda 5”.
- [ ] **Zakończ grę** jeszcze raz.
- [ ] Arkusz: `gry.status` = `zakonczona`.

## 7. Bez internetu

- [ ] Włącz **tryb samolotowy**. Załóż drugą grę (2 graczy) i zapisz jedną rundę.
  Oczekiwane: pasek „czeka: N”, gra działa normalnie.
- [ ] Zamknij aplikację (lista otwartych aplikacji → przesuń w górę) i otwórz ją znowu – nadal „czeka: N”,
  gra i runda są na miejscu.
- [ ] Wyłącz tryb samolotowy. Po kilku sekundach (albo ⚙ → **Wyślij teraz**) – „✓ wszystko wysłane”.
- [ ] Arkusz: druga gra i jej runda są w zakładkach.

## 8. Usunięcie gry

- [ ] Otwórz drugą grę → **Usuń grę…** (potwierdzenie pokazuje datę i liczbę rund) → **Tak, usuń grę**.
  Oczekiwane: powrót do listy, gry nie ma.
- [ ] Arkusz: gra, jej `gra_gracze` i `rundy_wyniki` mają `usunieto` = `TRUE` (wiersze **zostały**).
- [ ] Gra z historii (bez kolejności przy stole) nie ma przycisku „Pokaż grę” ani „Usuń grę”.

## 9. „Nowy telefon”

Według [`apps-script/README.md`](../apps-script/README.md), sekcja F2 (najpierw „✓ wszystko wysłane”).

- [ ] Po usunięciu ikony, ponownym dodaniu i wpisaniu adresu i klucza dane pobierają się same.
- [ ] Liczba gier = **X + 1** (X z punktu 0, plus gra z punktów 2–6; usunięta gra się nie liczy).
- [ ] Gra z punktów 2–6: zakończona, 4 rundy, poprawka z punktu 4 widoczna, runda 4 z punktów
  wpisanych ponownie, miejsce „Test 3.7”.
- [ ] ⚙ → „Ostatnie pobranie”: bez „Pominięto … wierszy”.

## 10. Kopia zapasowa (na arkuszu testowym)

Według [`apps-script/README.md`](../apps-script/README.md), sekcja G – z adresem **arkusza testowego**.

- [ ] `wlaczKopie` kończy się bez błędu; w dzienniku „Codzienna kopia włączona…” i „Zrobiono kopię…”.
- [ ] Dysk Google: folder „Remik – kopie zapasowe” z plikiem „Remik kopia RRRR-MM-DD”; w kopii są
  wszystkie zakładki z danymi.
- [ ] Następnego dnia: w folderze dwie kopie, w „Wykonania” projektu „Remik Kopie” nocne uruchomienie
  `kopiaZapasowa` ze stanem „Ukończono”.

---

## Wynik

- [ ] Wszystkie punkty zgodne → można przechodzić na właściwy arkusz (README, sekcja H).
- Uwagi / problemy (numer punktu i opis):

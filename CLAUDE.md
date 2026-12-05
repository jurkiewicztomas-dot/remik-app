# CLAUDE.md – Remik App

## O projekcie

PWA do zapisywania wyników i statystyk gry w remika, używana na iPhonie z ekranu początkowego.
Projekt hobbystyczny. Właściciel zna podstawy programowania, pracuje na Windows i uczy się.

## Sposób pracy

- Odpowiadaj po polsku.
- Pracuj małymi krokami.
- Przy każdej zmianie wyjaśniaj CO robisz, JAK i DLACZEGO.
- Przy niejasnościach pytaj, zamiast zgadywać.

## Architektura

- PWA: Vite + TypeScript (propozycja: React – decyzja w etapie 1).
- Hosting: GitHub Pages.
- Źródło prawdy: Google Sheets + API w Apps Script (JSON).
- Na telefonie: IndexedDB – kopia robocza i kolejka offline.

## Model danych (format długi)

| Tabela | Pola |
|---|---|
| `grupy` | id, nazwa, progi punktów |
| `gracze` | id, imię |
| `grupa_gracze` | grupa, gracz, kolejność |
| `lokalizacje` | grupa, nazwa |
| `gry` | id, grupa, data, lokalizacja, status (w toku / zakończona) |
| `rundy_wyniki` | gra, nr rundy, gracz, punkty, status, czy rozdawał |

Zasady:

- Sumy i miejsca liczone z rund – nigdy nie przechowywane.
- Wiele grup od początku.
- ID gry nie może być datą.
- Unikalne ID rund.
- Brak twardego usuwania.

## Reguły gry

- Mniej punktów = lepiej.
- Status wynika z punktów:
  - `-100` → super win,
  - `-50` → win,
  - `2–80` → wyjście,
  - `81–300` → bez wyjścia,
  - inne wartości → blokować.
- W każdej rundzie dokładnie jeden gracz ma win albo super win.
- Rozdający: kolejność graczy ustalana w rundzie 1; rozdaje gracz nr
  `((nr_rundy - 1) mod liczba_graczy) + 1`. Informację zapisywać w bazie.

## Gość

- Dostęp przez link z kodem gry.
- Widzi tylko pola punktów bieżącej rundy.
- Używa osobnego, ograniczonego klucza.

## BEZPIECZEŃSTWO (repo jest publiczne)

- Nigdy nie commituj kluczy dostępu, haseł ani adresu API z kluczem – klucz użytkownik wpisuje w aplikacji.
- Nigdy nie commituj historii gier, eksportów arkuszy ani ID plików Google.
- W kodzie, testach i dokumentacji używaj tylko fikcyjnych graczy, grup i miejsc.
- Przed każdym commitem sprawdź, czy te zasady są spełnione.

## Etapy

0. Przygotowanie
1. Szkielet PWA
2. Model danych i import historii
3. Gra na żywo i synchronizacja
4. Statystyki
5. Gość i kopie zapasowe
6. Zarządzanie grupami
7. Kreator statystyk
8. Dopieszczenie

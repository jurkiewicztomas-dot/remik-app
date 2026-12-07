# Remik App – raport stanu projektu (07.12.2026)

## 1. W skrócie

- Aplikacja PWA do zapisywania wyników i statystyk remika, używana na iPhonie z ekranu początkowego.
- Opublikowana wersja: **0.15.0** (GitHub Pages). Ostatni krok sprawdzony na iPhonie: **działa**.
- Źródło prawdy: Arkusz Google + Apps Script; w telefonie IndexedDB i kolejka offline.
- Gotowe: etapy 0–3, etap 4W (nowy wygląd) i etap 4 do kroku **4g** włącznie.
- Następny krok: **4h** (nowe statystyki). Potem etapy 5–8.

## 2. Wykonane

| Etap | Zakres | Stan |
|---|---|---|
| 0. Przygotowanie | repozytorium, zasady pracy i bezpieczeństwa | ✅ |
| 1. Szkielet PWA | Vite + React + TypeScript, publikacja, offline, autoaktualizacja | ✅ sprawdzony na iPhonie |
| 2. Model danych i import | model „długi”, IndexedDB, import historii z Excela, lista gier | ✅ sprawdzony na iPhonie |
| 3. Gra na żywo i synchronizacja | API, kolejka, pobieranie, nowa gra, rundy, poprawki, kopie zapasowe, właściwy arkusz (3.1–3.7) | ✅ |
| 4W. Nowy wygląd | ekran główny, HISTORIA, Nowa gra, ekran gry, WYNIKI, ikona (W1–W5) | ✅ 0.11.0, sprawdzony na iPhonie |

### Etap 4. Statystyki

| Krok | Zakres | Wersja |
|---|---|---|
| 4.0 | Joker przed rozdaniem | 0.8.0 |
| 4a | silnik statystyk | 0.8.1 |
| 4b, 4c | widoki Globalne i Grupowe | 0.9.0, 0.10.0 |
| 4d | tabela porównawcza GRACZ | 0.12.0 |
| 4e | zakładka MIEJSCE i pozycje w grach | 0.13.0 |
| 4f | zakładka OGÓLNE: rekordy i „najwięcej / najmniej” | 0.14.0 |
| **4g-1** | passy rund i gier (ciekawostki 1–7) | 0.14.1, 0.14.2 |
| **4g-2** | rekordy jednej gry (ciekawostki 8–10, 19–21) | 0.15.0 |

Ciekawostki 11–18 ze starego arkusza weszły wcześniej jako „Pozycje w grach” (4e).
**Wszystkie 21 ciekawostek jest więc w aplikacji.**

### Ostatnia sesja (krok 4g)

- OGÓLNE: sześć nowych kart w „Rekordach” i karta „Najdłuższe passy” na końcu ekranu.
- GRACZ: sekcja „Passy (z rzędu)” na końcu tabeli. MIEJSCE: bez pass.
- Testy: 348, wszystkie przechodzą (dane fikcyjne); build i lint bez błędów.

Decyzje (świadome różnice względem starego arkusza):

- remis → wszyscy ex aequo (do 3, potem „+N”);
- gra bez gracza nie przerywa jego passy;
- passy pozycji: 1., 2., 3. i **ostatnia** (zamiast 4.);
- rekordy „% rund w grze” tylko z gier mających **co najmniej 5 rund**;
- „pierwszy a ostatni” zamiast „1. a 4.”, bo graczy bywa od 2 do 8.

## 3. Do zrobienia

### Krok 4h – nowe statystyki (kończy etap 4)

| Statystyka | Gdzie | Do ustalenia |
|---|---|---|
| Forma z ostatnich N gier (domyślnie 3) | GRACZ, MIEJSCE (opcjonalnie OGÓLNE) | – |
| Średnia pozycja i trend formy | jw. | N dla trendu |
| Regularność (odchylenie standardowe punktów w rundzie) | jw. | – |
| „Gdy rozdawał” (kto wtedy wygrywa i przegrywa) | jw., tylko gry z aplikacji | – |
| „Zaraz po rozdającym” | jw., tylko gry z aplikacji | co dokładnie liczymy |
| Bilans każdy z każdym | osobna tabela w GRACZ | – |
| Comeback (od ostatniego miejsca w połowie gry do wygranej) | OGÓLNE: lista, GRACZ: liczba | – |
| Najdłuższa i najkrótsza gra | OGÓLNE: rekordy | – |

### Kolejne etapy

| Etap | Zakres |
|---|---|
| 5. Zarządzanie grupami | nowy gracz przy zakładaniu gry, „Szybka gra”, „+ Dodaj grupę”, zmiana nazwy grupy, ekran progów statusów |
| 6. Kreator statystyk | własne zestawienia, filtr po okresie (w tym wyniki w podziale na rok) |
| 7. Gra na wielu telefonach | role Admin / Gracz, osobny klucz na osobę, zapis warunkowy, pobieranie przyrostowe, eksport CSV/JSON |
| 8. Dopieszczenie | wykresy, „Pobierz kopię”, poprawki wyglądu, Ustawienia w nowym stylu |

## 4. Uwagi na przyszłość

- Zakładka OGÓLNE jest długa; po sprawdzeniu na telefonie zaakceptowana. Statystyki z 4h jeszcze ją
  wydłużą, więc na początku 4h warto zdecydować, czy sekcje mają być zwijane (propozycja).
- Etap 7 wymaga na początku decyzji, jak pogodzić zapis tylko z internetem z obecną kolejką offline.

Szczegóły: `CLAUDE.md`, `docs/statystyki.md`, `docs/wyniki.md`, `docs/synchronizacja.md` (rozdz. 10 i 11).

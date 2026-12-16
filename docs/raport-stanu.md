# Remik App – raport stanu projektu (07.12.2026)

> **Uwaga (16.12.2026):** numeracja etapów od 5 się zmieniła – 5 PARTYJKA, 6 kreator, 7 wersja 1.0, 8 gra na wielu
> telefonach. Aktualny plan: `CLAUDE.md`, sekcja „Etapy”. Poniższy raport to zapis z 07.12.2026.

## 1. W skrócie

- Aplikacja PWA do zapisywania wyników i statystyk remika, używana na iPhonie z ekranu początkowego.
- Opublikowana wersja: **0.17.0** (GitHub Pages). Sprawdzona na iPhonie: **działa**.
- Źródło prawdy: Arkusz Google + Apps Script; w telefonie IndexedDB i kolejka offline.
- Gotowe: etapy 0–3, etap 4W (nowy wygląd) i **etap 4** (statystyki).
- Następny krok: **etap 5** (zarządzanie grupami). Potem etapy 6–8.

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

### Przebudowa WYNIKÓW i nowe statystyki (4P, 4h)

| Krok | Zakres | Wersja |
|---|---|---|
| 4P-1…4P-4 | pulpit, Porównanie, Rekordy i passy, Karta gracza zamiast zakładek | 0.15.1 – 0.16.0 |
| 4h-1, 4h-2 | forma, trend, średnia pozycja, regularność, „Gdy rozdawał”, comeback, długość gry | 0.16.1 |
| 4h-3 | Pojedynki i bilans z rywalami na Karcie gracza | 0.17.0 |

- Testy: 411, wszystkie przechodzą (dane fikcyjne); build i lint bez błędów. Ekrany nie mają testów
  automatycznych.
- Decyzje z tych kroków: `docs/statystyki.md`, rozdz. 7.

## 3. Do zrobienia

### Kolejne etapy

| Etap | Zakres |
|---|---|
| 5. Zarządzanie grupami | nowy gracz przy zakładaniu gry, „Szybka gra”, „+ Dodaj grupę”, zmiana nazwy grupy, ekran progów statusów |
| 6. Kreator statystyk | własne zestawienia, filtr po okresie (w tym wyniki w podziale na rok) |
| 7. Gra na wielu telefonach | role Admin / Gracz, osobny klucz na osobę, zapis warunkowy, pobieranie przyrostowe, eksport CSV/JSON |
| 8. Dopieszczenie | wykresy, „Pobierz kopię”, poprawki wyglądu, Ustawienia w nowym stylu |

## 4. Uwagi na przyszłość

- Ekran „Rekordy i passy” jest długi; decyzja o zwijaniu sekcji nadal otwarta.
- Etap 5: „Szybka gra” jako zwykła grupa otwierałaby po sobie WYNIKI (domyślna grupa = grupa ostatniej gry)
  i mieszała się z resztą przy zaznaczeniu wszystkich grup – do przemyślenia.
- Etap 6: przy filtrze okresu trzeba zdecydować, co z passami (dziś filtr miejsca je ukrywa).
- Etap 7 wymaga na początku decyzji, jak pogodzić zapis tylko z internetem z obecną kolejką offline.

Szczegóły: `CLAUDE.md`, `docs/statystyki.md`, `docs/wyniki.md`, `docs/synchronizacja.md` (rozdz. 10 i 11).

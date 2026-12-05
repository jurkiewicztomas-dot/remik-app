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

- PWA: Vite + React + TypeScript (decyzja z etapu 1).
- Hosting: GitHub Pages.
- Źródło prawdy: Google Sheets + API w Apps Script (JSON).
- Na telefonie: IndexedDB – kopia robocza i kolejka offline.

## Stos technologiczny

- Vite 8, React 19, TypeScript 7, lint: oxlint.
- PWA: `vite-plugin-pwa` (Workbox), `registerType: 'autoUpdate'` – service worker
  cache'uje wszystkie pliki (offline) i sam podmienia aplikację na nową wersję.
- Ikony: źródło `public/favicon.svg`; PNG (w tym `apple-touch-icon-180x180.png`)
  generuje `@vite-pwa/assets-generator` wg `pwa-assets.config.ts`. Wygenerowane PNG są w repo.
- Wersja na ekranie: `version` z `package.json` + skrót commita + data builda
  (stałe `__APP_VERSION__`, `__APP_COMMIT__`, `__BUILD_DATE__` z `define` w `vite.config.ts`).
- `base: '/remik-app/'` – ścieżka strony na GitHub Pages.
- Dane w telefonie: `idb` (IndexedDB). Tylko do narzędzi: `exceljs` (odczyt xlsx w skrypcie
  importu), `vitest` (testy, konfiguracja w `vitest.config.ts`).
- Skrypty w `scripts/` to TypeScript uruchamiany wprost przez Node (bez kompilacji) –
  bez `enum` i innej składni wymagającej kompilacji; importy z rozszerzeniem `.ts`.
- `npm audit` zgłasza ostrzeżenia (moderate) w `glob`/`minimatch`/`uuid` z `workbox-build`
  i `exceljs` – tylko narzędzia, nie trafiają do aplikacji (`npm audit --omit=dev` = 0). Nie używać `npm audit fix --force`
  (cofa `vite-plugin-pwa` do starej wersji).

## Struktura plików

- `src/` – kod aplikacji (`main.tsx` start, `App.tsx` ekran, `index.css` style).
- `src/model/` – typy i czysta logika wspólna dla aplikacji i skryptu (reguły gry, sumy,
  miejsca, ID, scalanie importu, lista gier) + testy `*.test.ts`.
- `src/db/baza.ts` – IndexedDB (otwarcie bazy, wczytanie importu, odczyt danych).
- `scripts/` – import historii: `import-historii.ts` (odczyt xlsx, zapis), `import-logika.ts`
  (budowa rekordów, testowana na fikcyjnych wierszach), `import-config.example.json`.
- `public/` – pliki kopiowane bez zmian (ikony, favicon).
- `vite.config.ts` – build, `base`, manifest i service worker.
- `.github/workflows/deploy.yml` – publikacja na GitHub Pages.
- `docs/` – dokumentacja projektowa (`model-danych.md`).

## Komendy

| Komenda | Co robi |
|---|---|
| `npm install` | instaluje zależności (raz, po sklonowaniu) |
| `npm run dev` | serwer deweloperski z podglądem na żywo |
| `npm run build` | sprawdzenie typów + build produkcyjny do `dist/` |
| `npm run preview` | podgląd zbudowanej wersji (z service workerem) |
| `npm run lint` | oxlint |
| `npm run ikony` | regeneruje ikony PNG po zmianie `public/favicon.svg` |
| `npm test` | testy (vitest) |
| `npm run import` | import historii z Excela → `C:\Projekty\remik-dane\` (konfiguracja: `import-config.json` tamże) |
emik-dane\` (konfiguracja: `import-config.json` tamże) |

## Publikacja

- Workflow `.github/workflows/deploy.yml`: każdy push na `main` → `npm ci` → `npm run build`
  → publikacja `dist/` na GitHub Pages (można też uruchomić ręcznie z zakładki Actions).
- W repo na GitHubie: Settings → Pages → Source: **GitHub Actions** (ustawione).
- Push na `main` = publikacja dla wszystkich – commit i push tylko po pokazaniu listy zmian
  i zgodzie właściciela. Git commituje z adresu noreply GitHuba (już skonfigurowane).
- Service workera (offline) nie da się sprawdzić w przeglądarce wbudowanej w Claude –
  testować na iPhonie (tryb samolotowy) po publikacji.
- Adres: `https://jurkiewicztomas-dot.github.io/remik-app/`.
- Na iPhonie: Safari → Udostępnij → „Do ekranu początkowego”. Nowa wersja wczytuje się
  po ponownym otwarciu aplikacji (czasem trzeba ją zamknąć i otworzyć drugi raz).
- Przy publikowaniu nowej wersji warto podbić `version` w `package.json`.

## Model danych (format długi)

Pełny projekt: [`docs/model-danych.md`](docs/model-danych.md) (typy TS, IndexedDB, import).

| Tabela | Pola |
|---|---|
| `grupy` | id, nazwa, progi (zakresy punktów statusów) |
| `gracze` | id, imię |
| `grupa_gracze` | grupa, gracz, kolejność (wyświetlania) |
| `lokalizacje` | id, nazwa – wspólny słownik dla wszystkich grup |
| `gry` | id, grupa, data, lokalizacja, status (w toku / zakończona) |
| `gra_gracze` | gra, gracz, miejsce przy stole (null w historii) |
| `rundy_wyniki` | gra, nr rundy, gracz, punkty, status, czy rozdawał (null w historii) |

Każdy rekord ma też: `utworzono`, `zmieniono` (ISO UTC, przy konflikcie wygrywa nowszy), `usunieto`.

Zasady:

- Sumy, miejsca i składy liczone z rund / `gra_gracze` – nigdy nie przechowywane.
- Wiele grup od początku. **Grupa** = paczka organizująca grę (lista graczy, progi, gość);
  **skład** = faktyczni gracze gry (bywa inny niż grupa). Do gry można dodać dowolnego gracza.
- ID: losowe z przedrostkiem (`gr_`, `gc_`, `lk_`, `ga_`); tabele łączące mają ID złożone
  (`grupaId:graczId`, `graId:graczId`, `graId:nrRundy:graczId`). ID nie może być datą.
- Brak twardego usuwania (`usunieto: true`).
- Data gry: tekst `RRRR-MM-DD` (data lokalna). Wiele gier jednego dnia – sortowane po `utworzono`.
- Ten sam człowiek = jeden rekord `gracze`, nawet gdy gra w kilku grupach.
- Statystyki: globalnie (po `graczId`), według składu (zbiór graczy gry – odpowiednik dawnych
  osobnych plików Excel) oraz z filtrami (lokalizacja, okres, grupa).
  Remis w miejscach: ranking „1, 1, 3, 4”. Wygrana runda = win albo super win.

## Import historii (etap 2)

- Źródło: stare pliki Excel (arkusze `BAZA_RUND`, `BAZA_GIER`) w `C:\Projekty\remik-dane\` – tylko do odczytu.
- Skrypt `scripts/import-historii.ts` (`npm run import`) → `remik-import.json` (z polem `wersja`) + raport
  niezgodności. Wyniki i konfiguracja z prawdziwymi imionami leżą **poza repo**, w `C:\Projekty\remik-dane\`.
- Rundy są źródłem prawdy; `BAZA_GIER` tylko do raportu niezgodności i jako źródło lokalizacji.
- Jeden plik Excel = jedna grupa; te same osoby z różnych plików scalane w jednego gracza
  (mapowanie w lokalnej konfiguracji). Lokalizacje o tej samej nazwie scalane w jedną.
- ID z importu są deterministyczne (skrót klucza źródłowego) – ponowny import nie dubluje danych.
  Aplikacja wczytuje plik „wstaw albo nadpisz po `id`” i odrzuca nieznaną `wersja`;
  rekord z pliku nadpisuje lokalny tylko, gdy jego `zmieniono` nie jest starsze.
- Historia: `miejscePrzyStole` i `rozdawal` = null (nieznane), gry mają status `zakonczona`.
- Błędy w historii poprawiamy w `import-config.json` (np. `scalGry` – gra zapisana jako dwie),
  nie w Excelu. Usunięte gry trafiają do importu jako `usunieto: true` z czasem poprawki,
  więc po ponownym wczytaniu znikają też z telefonu. Opis: `docs/model-danych.md`, rozdz. 9.
- Stare pliki (Excel, arkusze Google) zostają bez zmian jako archiwum. Miejsca policzone z rund
  mogą się nieznacznie różnić od dawnego arkusza statystyk (brał je z `BAZA_GIER`) – to zamierzone.

## Reguły gry

- Mniej punktów = lepiej.
- Status wynika z punktów:
  - `-100` → super win,
  - `-50` → win,
  - `2–80` → wyjście,
  - `81–300` → bez wyjścia,
  - inne wartości → blokować.
- W każdej rundzie dokładnie jeden gracz ma win albo super win (oba = wygrana runda,
  różnią się sposobem wygrania i punktami).
- Progi statusów są ustawieniem grupy organizującej grę (powyżej wartości domyślne).
- Status ustawia aplikacja na podstawie punktów – nie wybiera się go ręcznie.
- Poprawna runda: każdy gracz gry ma dokładnie jeden wynik (liczba całkowita), numery rund 1, 2, 3… bez luk.
- Rozdający: kolejność przy stole wpisywana **przy zakładaniu gry**, w kierunku rozdawania;
  miejsce 1 rozdaje w rundzie 1; w rundzie n rozdaje miejsce `((n - 1) mod liczba_graczy) + 1`.
  Na ekranie znaczek „R”, zapis w `rundy_wyniki.rozdawal`. Bez ręcznej zmiany rozdającego.
- Wpisywanie rundy: przyciski SUPER WIN / WIN przy graczach, reszcie wpisuje się punkty,
  „Zapisz” aktywne tylko dla poprawnej rundy.

## Gość

- Dostęp przez link z kodem gry.
- Widzi tylko pola punktów bieżącej rundy.
- Używa osobnego, ograniczonego klucza.

## BEZPIECZEŃSTWO (repo jest publiczne)

- Nigdy nie commituj kluczy dostępu, haseł ani adresu API z kluczem – klucz użytkownik wpisuje w aplikacji.
- Nigdy nie commituj historii gier, eksportów arkuszy ani ID plików Google.
- W kodzie, testach i dokumentacji używaj tylko fikcyjnych graczy, grup i miejsc.
- Nie wpisuj do repo nazw plików źródłowych z danymi (mogą zawierać inicjały) ani wyników ich analizy.
- `remik-import.json`, raport importu i `import-config.json` zapisywane tylko poza repo
  (`C:\Projekty\remik-dane\`); dodatkowo blokuje je `.gitignore`. W repo tylko
  `import-config.example.json` z fikcyjnymi danymi.
- Przed każdym commitem sprawdź, czy te zasady są spełnione.

## Etapy

0. Przygotowanie ✅
1. Szkielet PWA ✅ (opublikowany, działa na iPhonie: offline i autoaktualizacja)
2. Model danych i import historii ← w toku (część 1: projekt ✅; część 2: typy, IndexedDB,
   skrypt importu, przycisk „Importuj”, lista gier ✅; do sprawdzenia: import na iPhonie)
3. Gra na żywo i synchronizacja
4. Statystyki
5. Gość i kopie zapasowe
6. Zarządzanie grupami
7. Kreator statystyk
8. Dopieszczenie

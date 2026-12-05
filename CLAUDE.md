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
- `npm audit` zgłasza ostrzeżenia (moderate) w `glob`/`minimatch` z `workbox-build` –
  tylko narzędzia builda, nie trafiają do aplikacji. Nie używać `npm audit fix --force`
  (cofa `vite-plugin-pwa` do starej wersji).

## Struktura plików

- `src/` – kod aplikacji (`main.tsx` start, `App.tsx` ekran, `index.css` style).
- `public/` – pliki kopiowane bez zmian (ikony, favicon).
- `vite.config.ts` – build, `base`, manifest i service worker.
- `.github/workflows/deploy.yml` – publikacja na GitHub Pages.

## Komendy

| Komenda | Co robi |
|---|---|
| `npm install` | instaluje zależności (raz, po sklonowaniu) |
| `npm run dev` | serwer deweloperski z podglądem na żywo |
| `npm run build` | sprawdzenie typów + build produkcyjny do `dist/` |
| `npm run preview` | podgląd zbudowanej wersji (z service workerem) |
| `npm run lint` | oxlint |
| `npm run ikony` | regeneruje ikony PNG po zmianie `public/favicon.svg` |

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

0. Przygotowanie ✅
1. Szkielet PWA ✅ (opublikowany, działa na iPhonie: offline i autoaktualizacja)
2. Model danych i import historii ← następny
3. Gra na żywo i synchronizacja
4. Statystyki
5. Gość i kopie zapasowe
6. Zarządzanie grupami
7. Kreator statystyk
8. Dopieszczenie

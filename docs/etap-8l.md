# Etap 8L: Laboratorium wyglądu

Narzędzie deweloperskie: właściciel sam zmienia wygląd wszystkich ekranów w edytorze i od razu widzi efekt.
Logika aplikacji (dane, synchronizacja, import, statystyki, nawigacja, treści) zostaje bez zmian.

## 1. Postęp

| Krok | Zakres | Stan |
|---|---|---|
| L1 | Tablica ekranów (`#lab`) | zrobiony, czeka na sprawdzenie przez właściciela |
| L2 | Panel tokenów (+ nowe tokeny rozmiarów i odstępów) | – |
| L3 | Inspektor elementów (+ klasy ekranów `w-ekran-…`) | – |
| L4 | Porządki pod edytor (m.in. Ustawienia na klasy `w-`) | – |

## 2. Decyzje (z polecenia i z inwentaryzacji)

- Laboratorium działa tylko w `npm run dev` / `npm run lab`; kod w `src/lab/` ładowany dynamicznie pod
  `import.meta.env.DEV` (w buildzie to stała `false`, więc nic nie trafia do GitHub Pages – sprawdzane grepem po `dist/`).
- Dane laboratorium wyłącznie fikcyjne (`src/lab/daneLab.ts`: Gracz A–F, Grupa 1–2, Miejsce X–Y). Baza to
  `fake-indexeddb` (IndexedDB w pamięci, osobna w każdej ramce), `uruchomSynchronizacje()` się nie wykonuje,
  `fetch` jest podmieniony – nic nie dotyka prawdziwej bazy ani sieci.
- Ramka = `<iframe>` z `#lab/ekran/<scenariusz>?gora=…&dol=…`. `RamkaEkranu.tsx` jest lustrem `App.tsx`
  (te same ekrany i propsy, widok początkowy ze scenariusza); `App.tsx` nietknięty.
- Stany wewnętrzne ekranów (Karta gracza, poprawka rundy, potwierdzenia…) ustawia skrypt kliknięć
  (`kroki.ts`, kroki w `scenariusze.ts`), bez zmian w komponentach.
- Strefy bezpieczne: wtyczka w `vite.config.ts` (tylko serwer dev) przepisuje w CSS `env(safe-area-inset-X)` na
  `var(--lab-safe-X, env(…))`. Pliki w repo bez zmian. Ramka na prawdziwym iPhonie (adres bez parametrów) używa
  prawdziwego `env(…)`.
- Zgody właściciela (12.12.2026): klasy `w-ekran-…` w 6 miejscach TSX (L3); nowe tokeny rozmiarów i odstępów (L2);
  `fake-indexeddb` jako zależność dev; podgląd na iPhonie po „Zapisz” (bez podglądu niezapisanych zmian).

## 3. Jak uruchomić (L1)

1. `npm install` (raz, po pobraniu gałęzi – dochodzi `fake-indexeddb`).
2. `npm run lab` (to `vite --host`): wypisuje adresy `Local` i `Network`.
3. Komputer: `http://localhost:5173/remik-app/#lab`.
4. iPhone (to samo Wi-Fi): adres `Network` z terminala + `#lab`, np. `http://192.168.1.20:5173/remik-app/#lab`.
   Na wąskim ekranie laboratorium pokazuje listę scenariuszy; dotknięcie otwiera jeden ekran na całą stronę.
   Przy pierwszym uruchomieniu Windows pyta o zaporę dla Node.js: zaznacz „Sieci prywatne” i „Zezwól na dostęp”.

## 4. Scenariusze (29)

Start ×7 (stany stopki, „dane się wczytują”), Historia ×3, Nowa gra ×3, Gra ×6 (w toku, poprawka, potwierdzenia
zakończenia / cofnięcia / usunięcia, zakończona), Wyniki ×7 (pulpit, Karta gracza, Porównanie, Rekordy i passy,
Pojedynki, okno szczegółów, brak gier), Ustawienia ×3. Nowy scenariusz = jeden wpis w `src/lab/scenariusze.ts`.

## 5. Dziennik

- 12.12.2026: L1 zrobiony. Wszystkie 29 scenariuszy sprawdzone Playwrightem (bez błędów w konsoli, kroki
  skryptów działają); zmiana telefonu (iPhone / SE / Pro Max) aktualizuje ramki; zwykła aplikacja bez `#lab`
  działa jak dotąd; w `dist/` brak śladów laboratorium. Build, lint, 411 testów bez błędów.

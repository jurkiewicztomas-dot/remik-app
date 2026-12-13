# Etap 4K: punkty karne ze zdjęcia kart

**Etap zakończony 13.12.2026 (0.18.0)**, sprawdzony na iPhonie.

**Kryterium (spełnione):** zdjęcie → lista kart → poprawka → suma (z dopłatą) w polu punktów gracza,
na iPhonie, bez zapisywania zdjęć.

## 1. Zasady punktacji

- 2–10 wg figury, J / Q / K = 10, As = 11, Joker = 30.
- Co najmniej 13 kart na zatwierdzonej liście: suma = punkty z kart + 50.
- Status rundy wynika wyłącznie z liczby punktów – przy statusie nic się nie dolicza.
- Sumę i dopłatę liczy kod aplikacji, nie model.
- Karta niepewna („?”) nie wlicza się do sumy, ale liczy się do 13 kart. Dopóki taka jest na liście,
  ZATWIERDŹ jest zablokowane.
- Duplikaty (ta sama figura i kolor, także dwa Jokery) tylko oznaczamy – w grze są powtarzające się karty.
- Zdjęć nie zapisujemy (aplikacja, arkusz, logi). Ręczne wpisywanie zostaje i działa offline.

## 2. Jak to działa

1. 📷 przy polu punktów gracza (nowa runda i poprawka; bez sieci nieaktywny).
2. Telefon zmniejsza zdjęcie (dłuższy bok 1600 px, JPEG).
3. Akcja API `karty`: Apps Script wysyła zdjęcie do Claude i zwraca listę kart.
4. Okno „Karty do poprawy”: zmiana figury, Joker, usunięcie, dodanie, „Dobrze” przy karcie „?”.
5. ZATWIERDŹ wpisuje sumę do pola. Rundę nadal zapisuje „Zapisz rundę”.

| Co | Gdzie |
|---|---|
| punktacja, duplikaty, poprawianie listy | `src/model/punktyKart.ts` |
| okno „Karty do poprawy” | `src/KartyZeZdjecia.tsx` |
| zmniejszanie zdjęcia, stan sieci | `src/zdjecie.ts`, `src/useInternet.ts` |
| zapytanie i sprawdzenie odpowiedzi | `src/sync/api.ts` (`odczytajKarty`) |
| akcja `karty`, prompt, limity | `apps-script/remik-api.gs` |

Szczegóły API: [`synchronizacja.md`](synchronizacja.md), rozdz. 2. Wdrożenie i próba z komputera:
[`../apps-script/README.md`](../apps-script/README.md), sekcja I.

## 3. Decyzje

- Model `claude-sonnet-5-5`, effort `medium`, prompt zatwierdzony przez właściciela.
- Bez modelu zapasowego: przy odmowie błąd i ręczne wpisywanie.
- Limit 30 zdjęć dziennie na arkusz; klucz Claude tylko we właściwości `ANTHROPIC_API_KEY`.
- Koszt z próby: ok. 1,1 centa USD za zdjęcie 13 kart (3482 tokeny wejścia, 391 wyjścia, 7,8 s).
- „Karty do poprawy” to okno nad ekranem gry, nie nowy widok; dotknięcie tła go nie zamyka.

## 4. Kroki

| Krok | Co | Stan |
|---|---|---|
| 4K-1 | logika punktacji | ✅ bez zmian widocznych |
| 4K-2 | Apps Script i API Claude | ✅ próba na arkuszu TEST |
| 4K-3 | interfejs | ✅ 0.17.1 |
| 4K-4 | zamknięcie: iPhone, wersja, dokumentacja | ✅ 0.18.0 |

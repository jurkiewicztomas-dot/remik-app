# API Remika w Google Apps Script

Kod `remik-api.gs` wkleja się do edytora Apps Script **wewnątrz arkusza Google**.
Projekt protokołu: [`docs/synchronizacja.md`](../docs/synchronizacja.md).

> Adres API i klucz są tajne. Nie wpisuj ich do repo, do plików projektu ani do zgłoszeń.
> Trzymasz je tylko w Google i w aplikacji na telefonie.

Nazwy menu podane są dla polskiej wersji Google. Po angielsku: Rozszerzenia = Extensions,
Wdróż = Deploy, Właściwości skryptu = Script Properties.

---

## A. Pierwsze uruchomienie (arkusz testowy)

### 1. Nowy arkusz

1. Otwórz <https://sheets.google.com> → **Pusty arkusz** (duży „+”).
2. Kliknij w nazwę „Arkusz bez tytułu” (lewy górny róg) i wpisz **Remik TEST** → Enter.

### 2. Edytor skryptu

1. W menu arkusza: **Rozszerzenia → Apps Script**. Otworzy się nowa karta z edytorem.
2. Kliknij w nazwę „Projekt bez tytułu” (u góry) i wpisz **Remik API** → **Zmień nazwę**.
3. Po lewej jest plik **Kod.gs** z kilkoma linijkami (`function myFunction…`).
   Kliknij w kod, zaznacz wszystko (**Ctrl+A**) i usuń (**Delete**).
4. Otwórz w repo plik `apps-script/remik-api.gs`, skopiuj całą zawartość i wklej do edytora.
5. Zapisz: **Ctrl+S** (albo ikona dyskietki). Kropka przy nazwie pliku zniknie.

### 3. Zakładki i klucz – funkcja `przygotuj`

1. Na pasku nad kodem jest lista funkcji (obok przycisków **Uruchom** i **Debuguj**).
   Wybierz z niej **przygotuj**.
2. Kliknij **Uruchom**.
3. Za pierwszym razem Google poprosi o zgodę:
   - okno „Wymagana autoryzacja” → **Sprawdź uprawnienia**,
   - wybierz swoje konto Google,
   - ekran „**Google nie zweryfikował tej aplikacji**” – to normalne dla własnego skryptu.
     Kliknij **Zaawansowane** (mały link na dole) → **Otwórz Remik API (niebezpieczne)**,
   - lista uprawnień – powinno być tylko „Wyświetlanie i edytowanie arkuszy kalkulacyjnych,
     w których zainstalowano tę aplikację” (dzięki `@OnlyCurrentDoc`) → **Zezwól**.
4. Na dole otworzy się **Dziennik wykonywania**. Zobaczysz m.in.:
   - `Utworzono nowy klucz.`
   - `Arkusz: „Remik TEST” – zakładki gotowe.`
   - `KLUCZ API (…): abcd-efgh-…` – 8 grup po 4 znaki.
5. Zaznacz myszką sam klucz (np. `abcd-efgh-…`, bez tekstu przed nim), skopiuj (**Ctrl+C**)
   i wklej tymczasowo do Notatnika. **Nie zapisuj tego pliku w folderze projektu.**
6. Przejdź na kartę z arkuszem: na dole są nowe zakładki `grupy`, `gracze`, …, `rundy_wyniki`,
   `_dziennik`, każda z nagłówkami w wierszu 1. Pustą zakładkę „Arkusz1” możesz usunąć
   (prawy przycisk na zakładce → Usuń) albo zostawić – skrypt jej nie używa.

Klucz zawsze można podejrzeć: w edytorze skryptu ikona koła zębatego (**Ustawienia projektu**)
→ na dole **Właściwości skryptu** → `KLUCZ_API`.

### 4. Wdrożenie jako aplikacja internetowa

1. W edytorze, w prawym górnym rogu: **Wdróż → Nowe wdrożenie**.
2. Przy „Wybierz typ” kliknij koło zębate → **Aplikacja internetowa**.
3. Wypełnij:
   - **Opis**: `Remik API`,
   - **Wykonaj jako**: **Ja** (twój adres),
   - **Kto ma dostęp**: **Każdy**.
4. **Wdróż**. (Jeśli znów poprosi o autoryzację – jak w punkcie 3.3.)
5. Pojawi się **Adres URL aplikacji internetowej** – długi adres zaczynający się od
   `https://script.google.com/macros/s/` i kończący na **`/exec`**. Kliknij **Kopiuj**
   i wklej do Notatnika obok klucza. → **Gotowe**.

**Dlaczego „Każdy”?** Aplikacja na telefonie nie loguje się do Google. Przy innym ustawieniu
Google zamiast danych pokazałby stronę logowania. Obcych zatrzymuje klucz: bez niego API
odpowiada tylko „Nieprawidłowy klucz” i nic nie zdradza. Adres bez klucza jest bezużyteczny,
ale i tak go nie rozpowszechniaj.

---

## B. Sprawdzenie połączenia

### Na komputerze (przed publikacją)

1. W terminalu w folderze projektu: `npm run dev`.
2. Otwórz adres z terminala (np. `http://localhost:5173/remik-app/`).
3. Kliknij **⚙** (prawy górny róg) → ekran **Ustawienia**.
4. Wklej **Adres API** i **Klucz** z Notatnika → **Sprawdź połączenie**.
5. Powinieneś zobaczyć: **✅ Połączono z arkuszem „Remik TEST”** i różnicę zegarów
   (kilka sekund). Możliwe błędy:
   - „Nieprawidłowy klucz” – klucz przepisany z błędem (spacje i wielkość liter
     aplikacja poprawia sama),
   - „Serwer zwrócił stronę HTML…” albo „Brak połączenia z serwerem…” – zły adres
     albo wdrożenie bez dostępu „Każdy” (popraw w **Wdróż → Zarządzaj wdrożeniami**).

### Na iPhonie (po publikacji nowej wersji)

1. Prześlij sobie adres i klucz na telefon tak, jak zwykle przesyłasz sobie tekst
   (np. notatka albo wiadomość do siebie), **a po wpisaniu je stamtąd usuń**.
   Klucz da się też przepisać ręcznie – nie ma w nim liter mylących się z cyframi.
2. Otwórz aplikację Remik z ekranu początkowego (jeśli nie ma ⚙, zamknij ją i otwórz
   jeszcze raz – wczyta się nowa wersja).
3. **⚙** → wklej adres (przytrzymaj palec w polu → **Wklej**) i klucz → **Sprawdź połączenie**.
4. Zobaczysz to samo co na komputerze: ✅ i nazwę arkusza. Jeśli pojawi się ⚠️ o zegarze:
   iPhone → Ustawienia → Ogólne → Data i czas → włącz **Ustaw automatycznie**.
5. W sekcji „To urządzenie” sprawdź **Pamięć trwała** – „tak” oznacza, że iOS nie usunie
   danych aplikacji przy braku miejsca.

Z Notatnika na komputerze usuń adres i klucz (zamknij bez zapisywania).

---

## C. Zmiana kodu skryptu (kolejne kroki etapu 3)

Po wklejeniu nowej wersji `remik-api.gs` i zapisaniu (**Ctrl+S**) zmiana **nie działa od razu**
dla aplikacji – trzeba wdrożyć nową wersję **tego samego** wdrożenia (adres się nie zmieni):

1. **Wdróż → Zarządzaj wdrożeniami**.
2. Zaznacz wdrożenie „Remik API” → ikona ołówka (**Edytuj**).
3. **Wersja** → **Nowa wersja** → **Wdróż** → **Gotowe**.

Nie wybieraj „Nowe wdrożenie” – powstałby nowy adres i trzeba by go wpisywać w telefonie.

## D. Wymiana klucza

Gdyby klucz wyciekł: w edytorze wybierz funkcję **nowyKlucz** → **Uruchom**. Nowy klucz
pojawi się w dzienniku wykonywania; stary przestaje działać od razu. Wpisz nowy w Ustawieniach
aplikacji na każdym telefonie.

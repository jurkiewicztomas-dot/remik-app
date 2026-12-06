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

> **Kroki 3.2 i 3.3 zmieniają kod skryptu** (akcje `zapisz` i `pobierz`): po każdej aktualizacji
> wklej nowy `remik-api.gs` i wdróż nową wersję według poniższych punktów, zanim zaczniesz test
> z sekcji E albo F.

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

---

## E. Test wysyłania danych (krok 3.2)

Po wdrożeniu nowej wersji skryptu (sekcja C) i po publikacji nowej wersji aplikacji.
Testujesz na **arkuszu testowym** „Remik TEST”.

### Na iPhonie (albo na komputerze w `npm run dev`)

1. Otwórz aplikację. Na górze, pod nagłówkiem, jest **pasek stanu** z nazwą arkusza
   i napisem „✓ wszystko wysłane” (gdy nic nie czeka).
2. Kliknij **Importuj** i wybierz plik `remik-import.json` (ten z historią).
   - Na iPhonie plik musi być dostępny w aplikacji Pliki (np. przez iCloud Drive lub Dysk Google).
3. Po wczytaniu pasek pokaże **„czeka: N”** (N = liczba rekordów w pliku, to kilka tysięcy), a liczba zacznie maleć w skokach po 500:
   dane wysyłają się paczkami. Całość może potrwać kilkadziesiąt sekund do kilku minut.
   Aplikacji można w tym czasie używać.
4. Gdy pasek pokaże **„✓ wszystko wysłane”**, zajrzyj do arkusza „Remik TEST”:
   - zakładki `grupy`, `gracze`, `grupa_gracze`, `lokalizacje`, `gry`, `gra_gracze`,
     `rundy_wyniki` są wypełnione (liczba wierszy = liczba rekordów),
   - zakładka `_dziennik` ma po jednym wierszu na każdy wysłany rekord
     (czas, urządzenie, tabela, id, wynik `przyjety`).
5. Wczytaj ten sam plik jeszcze raz. Nowe wpisy w kolejce powstaną tylko dla rekordów,
   które import faktycznie zapisał; po wysłaniu w arkuszu **nie przybędzie wierszy**
   (upsert po `id`), a w `_dziennik` dojdą nowe wpisy.

### Test odporności (opcjonalnie, ale warto)

- **Tryb samolotowy:** włącz tryb samolotowy, wczytaj import. Pasek pokaże „czeka: N”.
  Wyłącz tryb samolotowy – po kilku sekundach kolejka sama się opróżni.
- **Zamknięcie aplikacji w trakcie:** zamknij aplikację (zamknij ją na liście otwartych
  aplikacji), gdy „czeka” jest jeszcze duże. Po ponownym otwarciu wysyłanie rusza dalej,
  nic nie ginie.
- **Błędy:** jeśli pasek pokaże czerwony komunikat, przeczytaj go (np. „Serwer zwrócił
  stronę HTML…” = problem z wdrożeniem; „Nieprawidłowy klucz”). Kolejka zostaje nietknięta,
  a po naprawie dane wyślą się same (albo przyciskiem **Wyślij teraz** w Ustawieniach).

### Dopisanie wpisów ręcznie w arkuszu

Możesz dodać w arkuszu własną kolumnę (na końcu) albo zmienić kolejność kolumn – skrypt szuka
kolumn po nazwie nagłówka. **Nie zmieniaj nazw nagłówków** w wierszu 1 i nie wpisuj nic
w kolumnach `id` ani `zmieniono` istniejących wierszy.

---

## F. Test pobierania i „nowego telefonu” (krok 3.3)

Po wdrożeniu nowej wersji skryptu (sekcja C) i po publikacji nowej wersji aplikacji (stopka:
„wersja 0.4.0”). Testujesz na arkuszu **Remik TEST**.

### F1. Pobieranie na obecnym telefonie

1. ⚙ → sekcja **Synchronizacja** → **Pobierz z arkusza**.
2. Po kilku sekundach pod przyciskami pojawi się: **„Ostatnie pobranie (…): nowe 0, zaktualizowane 0,
   bez zmian N”**, gdzie N to liczba wszystkich rekordów (kilka tysięcy). Telefon ma już wszystko,
   więc nic nie jest „nowe”.
3. Pasek stanu dalej pokazuje „✓ wszystko wysłane” – pobranie nie dodaje nic do kolejki.
4. Jeśli pojawi się „Pominięto … wierszy z arkusza”, przepisz mi komunikat (tabela, id, powód).
   To znaczy, że ktoś (np. Ty ręcznie) zmienił komórkę na wartość, której aplikacja nie rozumie.

### F2. Test „nowego telefonu” (sedno kroku 3.3)

> **Uwaga:** usunięcie ikony z ekranu początkowego kasuje dane aplikacji na telefonie. Rób to
> **tylko wtedy, gdy pasek stanu pokazuje „✓ wszystko wysłane”** (czyli wszystko jest w arkuszu).

1. Zapisz sobie, ile gier pokazuje lista („gier: X” nad listą) przy filtrze „wszystkie”.
2. Przygotuj **adres API** i **klucz**, bo nowa instalacja ich nie zna (usunąłeś je z notatek):
   - adres: edytor skryptu → **Wdróż → Zarządzaj wdrożeniami** → przy wdrożeniu „Remik API”
     skopiuj **Adres URL aplikacji internetowej** (kończy się na `/exec`),
   - klucz: edytor skryptu → koło zębate (**Ustawienia projektu**) → na dole **Właściwości
     skryptu** → `KLUCZ_API` (jeśli wartość jest ukryta, kliknij **Edytuj właściwości skryptu**).
   Prześlij je sobie na telefon (np. wiadomością do siebie).
3. Na iPhonie: przytrzymaj ikonę Remika → **Usuń zakładkę** (albo **Usuń aplikację**) → potwierdź.
4. W Safari otwórz `https://jurkiewicztomas-dot.github.io/remik-app/` → **Udostępnij** →
   **Do ekranu początkowego** → **Dodaj**. Otwórz nową ikonę.
5. Zobaczysz pusty ekran: „Nie połączono z arkuszem” i „Brak gier”.
6. ⚙ → wklej **Adres API** i **Klucz** → **Sprawdź połączenie**. Po ✅ aplikacja **sama** zacznie
   pobierać (pasek: „Pobieram dane z arkusza…”), a po kilku–kilkunastu sekundach na liście
   pojawią się wszystkie gry.
7. Sprawdź: liczba gier zgadza się z punktem 1, a w Ustawieniach widać „Ostatnie pobranie: nowe N …”.
8. Usuń adres i klucz z wiadomości, którą sobie wysłałeś.

### F3. „Wyczyść dane” (opcjonalnie, ale warto raz zobaczyć)

1. ⚙ → przewiń na dół do **Strefa ryzyka** → **Wyczyść dane z telefonu…**.
2. Aplikacja najpierw wyśle kolejkę. Przy pustej kolejce zobaczysz pytanie z przyciskiem
   **Tak, wyczyść**. Po kliknięciu telefon wraca do stanu „jak nowy” (pola adresu i klucza są puste).
3. Wpisz adres i klucz jeszcze raz → **Sprawdź połączenie** → dane wracają z arkusza.
4. Blokadę (gdy w kolejce są niewysłane zmiany) zobaczysz tylko, jeśli wyczyścisz dane w trybie
   samolotowym po zrobieniu jakiejś zmiany. Wtedy przycisk „Wyczyść mimo to” działa dopiero po
   wpisaniu **USUŃ** – i **bezpowrotnie traci** niewysłane zmiany. W teście nie wymuszaj tego.

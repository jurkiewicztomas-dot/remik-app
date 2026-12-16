# API Remika w Google Apps Script

Kod `remik-api.gs` wkleja się do edytora Apps Script **wewnątrz arkusza Google**.
Projekt protokołu: [`docs/synchronizacja.md`](../docs/synchronizacja.md).
Codzienną kopię arkusza robi osobny projekt z kodem `remik-kopie.gs` – sekcja G.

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
   - lista uprawnień – powinny być tylko dwa: „Wyświetlanie i edytowanie arkuszy kalkulacyjnych,
     w których zainstalowano tę aplikację” (dzięki `@OnlyCurrentDoc`) i łączenie się z usługą
     zewnętrzną (API Claude, sekcja I) → **Zezwól**.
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

1. Otwórz aplikację i wejdź w ⚙. W sekcji **Synchronizacja** jest **pasek stanu** z nazwą arkusza
   i napisem „✓ wszystko wysłane” (gdy nic nie czeka). Na ekranie głównym w stopce widać skrót
   („zsynchronizowano” albo np. „3 w kolejce”).
2. Na ekranie głównym wybierz **HISTORIA** → **IMPORT** i wskaż plik `remik-import.json` (ten z historią).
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

Po wdrożeniu nowej wersji skryptu (sekcja C) i po publikacji nowej wersji aplikacji (numer widać
w stopce ekranu głównego). Testujesz na arkuszu **Remik TEST**.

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

1. Zapisz sobie, ile gier pokazuje **HISTORIA** („gier: X” nad listą) przy filtrze „wszystkie”.
2. Przygotuj **adres API** i **klucz**, bo nowa instalacja ich nie zna (usunąłeś je z notatek):
   - adres: edytor skryptu → **Wdróż → Zarządzaj wdrożeniami** → przy wdrożeniu „Remik API”
     skopiuj **Adres URL aplikacji internetowej** (kończy się na `/exec`),
   - klucz: edytor skryptu → koło zębate (**Ustawienia projektu**) → na dole **Właściwości
     skryptu** → `KLUCZ_API` (jeśli wartość jest ukryta, kliknij **Edytuj właściwości skryptu**).
   Prześlij je sobie na telefon (np. wiadomością do siebie).
3. Na iPhonie: przytrzymaj ikonę Remika → **Usuń zakładkę** (albo **Usuń aplikację**) → potwierdź.
4. W Safari otwórz `https://jurkiewicztomas-dot.github.io/remik-app/` → **Udostępnij** →
   **Do ekranu początkowego** → **Dodaj**. Otwórz nową ikonę.
5. Na ekranie głównym w stopce widać **„● nie połączono”**, a w **HISTORII** „Brak gier…”.
6. Wróć na ekran główny → **⚙** → wklej **Adres API** i **Klucz** → **Sprawdź połączenie**. Po ✅ aplikacja
   **sama** zacznie pobierać (pasek w sekcji Synchronizacja: „Pobieram dane z arkusza…”), a po
   kilku–kilkunastu sekundach w **HISTORII** pojawią się wszystkie gry.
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

---

## G. Codzienna kopia arkusza na Dysku (krok 3.7)

Kopię robi **osobny projekt** Apps Script „Remik Kopie” (plik `remik-kopie.gs`), a nie API.
**Dlaczego osobno?** Kopiowanie plików wymaga uprawnienia do całego Twojego Dysku Google. API jest
dostępne z internetu („Każdy”), więc zostaje z wąskim uprawnieniem (tylko swój arkusz). Projekt
„Remik Kopie” nie jest wdrażany – nie ma adresu, uruchamia go tylko wyzwalacz czasowy (aktywator).

Co robi: raz dziennie (między 3:00 a 4:00) kopiuje arkusz do folderu **„Remik – kopie zapasowe”**
pod nazwą **„Remik kopia RRRR-MM-DD”**. Zostaje **30 ostatnich** kopii; starsze idą do **kosza Dysku**
(Google trzyma je tam jeszcze 30 dni). Inne pliki w tym folderze są nietknięte.

> ID arkusza (część jego adresu) wpisujesz tylko we Właściwościach skryptu – nie do repo ani plików projektu.

### G1. Nowy projekt

1. Otwórz <https://script.google.com> → **Nowy projekt**.
2. Kliknij w nazwę „Projekt bez tytułu” → wpisz **Remik Kopie** → **Zmień nazwę**.
3. W pliku **Kod.gs** zaznacz wszystko (**Ctrl+A**) i usuń; wklej całą zawartość `apps-script/remik-kopie.gs`
   z repo → **Ctrl+S**.

### G2. Strefa czasowa i adres arkusza

1. Koło zębate (**Ustawienia projektu**) → **Strefa czasowa**: `(GMT+01:00) Warsaw` (Europe/Warsaw).
   Od niej zależy data w nazwie kopii i godzina wyzwalacza.
2. Otwórz arkusz, którego kopie mają powstawać, i skopiuj jego adres z paska przeglądarki
   (`…/spreadsheets/d/…/edit…`). To arkusz, w którym siedzi API – jego nazwę aplikacja pokazuje
   na pasku stanu:
   - **teraz, podczas testu** (lista `docs/test-3.7.md`, punkt 10): arkusz **Remik TEST**,
   - **po przejściu** (sekcja H7): arkusz **Remik** – wtedy podmieniasz adres na nowy.

   Jak go znaleźć: <https://drive.google.com> → w polu wyszukiwania wpisz `Remik TEST` → otwórz arkusz.
   Poznasz go po zakładkach na dole: `grupy`, `gracze`, …, `rundy_wyniki`, `_dziennik`.
   (Nie chodzi o stare arkusze z wynikami ani o pliki Excel – tych kopia nie dotyczy.)
3. Wróć do **Ustawień projektu** → na dole **Właściwości skryptu** → **Dodaj właściwość skryptu**:
   - **Właściwość**: `ID_ARKUSZA`
   - **Wartość**: wklej adres arkusza (cały adres albo samo ID – skrypt wyciągnie ID sam)
   → **Zapisz właściwości skryptu**.

### G3. Włączenie

1. Wróć do **Edytora** (ikona `< >`), z listy funkcji wybierz **wlaczKopie** → **Uruchom**.
2. Autoryzacja jak w punkcie A.3 („Google nie zweryfikował…” → Zaawansowane → Otwórz).
   Lista uprawnień będzie tym razem szersza – mniej więcej:
   - **dostęp do wszystkich plików na Dysku Google** – potrzebny do zrobienia kopii i przeniesienia
     starych do kosza (skrypt rusza tylko swój arkusz i folder kopii; widać to w kodzie),
   - **uruchamianie, gdy nie korzystasz z aplikacji** – dla nocnego wyzwalacza.
   → **Zezwól**.
3. Dziennik wykonywania powinien pokazać:
   - `Utworzono folder „Remik – kopie zapasowe” na Dysku.` (tylko za pierwszym razem),
   - `Codzienna kopia włączona: między 3:00 a 4:00, strefa czasowa projektu: Europe/Warsaw.`
   - `Zrobiono kopię „Remik kopia RRRR-MM-DD” arkusza „…”.`
4. Sprawdź na <https://drive.google.com>: folder **Remik – kopie zapasowe** i w nim kopia. Otwórz ją –
   są wszystkie zakładki z danymi.
5. Po lewej w edytorze **Aktywatory** (ikona budzika; ang. Triggers): jeden aktywator `kopiaZapasowa`,
   „Na podstawie czasu”, codziennie 3–4.

`wlaczKopie` można uruchomić wiele razy: aktywator zawsze jest jeden, a drugiej kopii tego samego
dnia skrypt nie zrobi. **kopiaZapasowa** uruchomiona ręcznie robi kopię „od ręki” (np. przed większą zmianą).

### G4. Na co dzień

- **Wykonania** (ikona listy po lewej; ang. Executions) – historia nocnych uruchomień i ich błędy.
- Gdy kopia się nie uda, Google wyśle Ci **e-mail** o błędzie aktywatora. Najczęstsze przyczyny:
  arkusz trafił do kosza albo zmienił się adres → popraw `ID_ARKUSZA` (G2) i uruchom `kopiaZapasowa`.
- **Wyłączenie**: funkcja **wylaczKopie** → Uruchom. Istniejące kopie zostają.
- **Zmiana kodu** (`remik-kopie.gs`): wklej i zapisz (**Ctrl+S**) – wystarczy, ten projekt nie ma wdrożeń.
- Kopia arkusza zawiera też jego skrypt (kod API) – Google kopiuje go razem z arkuszem. Kopia **nie ma
  wdrożenia ani adresu**, więc nikt się do niej nie połączy. Nie wdrażaj kodu w kopiach.
- **Przywracanie**: kopię otwierasz jak zwykły arkusz i możesz z niej przepisać/skopiować dane.
  Nie podmieniaj arkusza w pośpiechu – telefon ma swoją kopię roboczą i kolejkę, więc sposób
  przywrócenia zależy od tego, co się zepsuło. Wtedy ustalamy to razem.

---

## H. Przejście na właściwy arkusz (krok 3.7)

Robisz to raz, po przejściu całej listy [`docs/test-3.7.md`](../docs/test-3.7.md). Zaplanuj ok. godziny,
kiedy nikt nie gra. Kolejność ma znaczenie – nie przeskakuj punktów.

### H0. Warunki

- Lista `docs/test-3.7.md` przeszła bez problemów.
- Pasek stanu na telefonie: **„✓ wszystko wysłane”**.
- **Gry zapisane w aplikacji na arkuszu testowym NIE przejdą** do właściwego arkusza – telefon zostanie
  wyczyszczony, a import zawiera tylko historię ze starych arkuszy. Jeśli w aplikacji są prawdziwe gry
  (nie testowe), **zatrzymaj się tutaj** – najpierw ustalimy, jak je przenieść.

### H1. Świeży eksport starych arkuszy (archiwum)

1. Utwórz folder `C:\Projekty\remik-dane\archiwum\RRRR-MM-DD\` (dzisiejsza data). To folder **poza repo**.
2. Każdy stary arkusz Google z wynikami: **Plik → Pobierz → Microsoft Excel (.xlsx)** → zapisz w tym folderze.
3. Od teraz nowe gry zapisujesz już tylko w aplikacji – stare arkusze zostają bez zmian jako archiwum.

### H2. Nowy plik importu

1. Jeśli w starych arkuszach przybyły gry od ostatniego importu: przenieś dotychczasowe pliki źródłowe
   (te z pola `plik` w `C:\Projekty\remik-dane\import-config.json`) do archiwum z poprzednim eksportem,
   a na ich miejsce skopiuj świeże pliki z H1 **pod tymi samymi nazwami**.
2. W terminalu w folderze projektu: `npm run import`.
3. Przeczytaj raport niezgodności (jak w etapie 2). Nowe błędy w historii poprawiamy w `import-config.json`.
4. Udostępnij nowy `remik-import.json` telefonowi tak jak wcześniej (iCloud Drive / Dysk Google → aplikacja Pliki).

Ponowny import jest bezpieczny: ID z importu są stałe, więc nic się nie zdubluje.

### H3. Właściwy arkusz i API

Zrób sekcję **A** jeszcze raz, z dwiema różnicami:

- arkusz nazwij **Remik** (nie „Remik TEST”) – tę nazwę aplikacja pokazuje na pasku stanu,
- w punkcie A.4 to jest **Nowe wdrożenie** w nowym arkuszu – powstaje **nowy adres** i (z `przygotuj`) **nowy klucz**.

Adres i klucz – tymczasowo w Notatniku (bez zapisywania w folderze projektu).

### H4. Wyczyszczenie telefonu

1. ⚙ → **Wyślij teraz** → pasek „✓ wszystko wysłane”.
2. ⚙ → **Strefa ryzyka** → **Wyczyść dane z telefonu…** → **Tak, wyczyść**.
3. Jeśli zamiast tego pojawi się ⛔ „W kolejce jest N niewysłanych zmian” – **nie** wpisuj USUŃ.
   Anuluj i sprawdź połączenie z arkuszem testowym; jeśli zmiany nie chcą przejść, przepisz mi komunikat.

### H5. Połączenie z właściwym arkuszem

1. ⚙ → wklej **nowy** adres i klucz → **Sprawdź połączenie**.
2. Oczekiwane: ✅ **„Połączono z arkuszem „Remik””** – sprawdź, że **nie** „Remik TEST”.
3. Aplikacja sama pobierze dane z (pustego) arkusza – lista gier zostaje pusta. To normalne.

### H6. Import historii do właściwego arkusza

1. **HISTORIA** → **IMPORT** → nowy `remik-import.json`.
2. Pasek: „czeka: N” maleje w skokach po 500 → **„✓ wszystko wysłane”** (do kilku minut).
3. Arkusz „Remik”: zakładki `grupy` … `rundy_wyniki` wypełnione, `_dziennik` z wynikami `przyjety`.
4. Liczba gier w HISTORII (filtr „wszystkie”) = liczba `gry:` z podsumowania `npm run import` w terminalu
   (bez gier „usuniętych” podanych w nawiasie).

### H7. Kopie zapasowe właściwego arkusza

1. Projekt **Remik Kopie** → Ustawienia projektu → Właściwości skryptu → `ID_ARKUSZA` → **Edytuj** →
   wklej adres arkusza **Remik** → Zapisz.
2. Dysk → folder **Remik – kopie zapasowe** → przenieś do kosza kopie z testu (to kopie arkusza testowego;
   bez tego skrypt uznałby, że dzisiejsza kopia już jest).
3. Edytor → **wlaczKopie** → Uruchom. W dzienniku: „Zrobiono kopię … arkusza „Remik””.

### H8. Test „nowego telefonu” na właściwym arkuszu

Sekcja **F2** z nowym adresem i kluczem. Liczba gier po pobraniu = liczba z H6.

### H9. Arkusz testowy i sprzątanie

- Arkusz **Remik TEST** i jego wdrożenie zostają – przydadzą się do testów w kolejnych etapach.
  Testuj na nim z komputera (`npm run dev` – przeglądarka ma osobne dane), a telefon zostaw na arkuszu „Remik”.
- Usuń adres i klucz z Notatnika i z wiadomości, którą przesłałeś je na telefon.
- Daj znać, że wszystko przeszło – wtedy krok 3.7 zostanie oznaczony jako zakończony.

---

## I. Odczyt kart ze zdjęcia (etap 4K)

Akcja `karty` wysyła zdjęcie do API Claude i zwraca listę kart. **Najpierw tylko arkusz „Remik TEST”** –
w arkuszu „Remik” robimy I1–I3 dopiero, gdy próby przejdą.

Wymaga właściwości skryptu `ANTHROPIC_API_KEY` (klucz z <https://platform.claude.com>; konto ze środkami
i limitem wydatków). Klucz trzymamy tylko tam. Limit: **30 zdjęć dziennie** na arkusz (licznik we
właściwości `LICZNIK_KART`, tworzy się sam; liczy każde zdjęcie wysłane do Claude, także nieudane).

### I1. Nowy kod

1. Otwórz arkusz **Remik TEST** → **Rozszerzenia → Apps Script** → po lewej **Kod.gs**.
2. Kliknij w kod, **Ctrl+A**, **Delete**, wklej całą zawartość `apps-script/remik-api.gs` → **Ctrl+S**.
   Kropka przy nazwie pliku zniknie.

### I2. Zgoda i sprawdzenie klucza – koniecznie PRZED wdrożeniem

1. Z listy funkcji nad kodem wybierz **sprawdzClaude** → **Uruchom**.
2. Okno „Wymagana autoryzacja” → **Sprawdź uprawnienia** → konto → **Zaawansowane** →
   **Otwórz Remik API (niebezpieczne)** → na liście dojdzie łączenie się z usługą zewnętrzną
   (jeśli są pola wyboru, zaznacz wszystkie) → **Zezwól** / **Dalej**.
3. W **Dzienniku wykonywania**: `Połączenie z Claude działa: model claude-sonnet-5-5 jest dostępny.`
   To sprawdzenie nic nie kosztuje (nie sprawdza też salda). Czerwony błąd zamiast tego – przeczytaj
   komunikat (najczęściej: błędna nazwa właściwości albo klucz).

Gdyby wdrożyć bez tej zgody, całe API (także synchronizacja) odpowiadałoby błędem; kolejka w telefonie
by została.

### I3. Nowa wersja wdrożenia

1. **Wdróż → Zarządzaj wdrożeniami** → przy wdrożeniu ikona ołówka (**Edytuj**).
2. **Wersja** → **Nowa wersja** → **Wdróż** → **Gotowe**. Adres się nie zmienia.

### I4. Próba z komputera

1. Plik z adresem i kluczem arkusza TEST (poza repo). W PowerShell:

   ```powershell
   notepad C:\Projekty\remik-dane\test-api.json
   ```

   Notatnik zapyta, czy utworzyć plik → **Tak**. Wklej, uzupełnij i zapisz (**Ctrl+S**):

   ```json
   {"adresApi": "https://script.google.com/macros/s/…/exec", "klucz": "…"}
   ```

   Adres: **Wdróż → Zarządzaj wdrożeniami** → **Adres URL aplikacji internetowej**. Klucz: **Ustawienia
   projektu → Właściwości skryptu → `KLUCZ_API`** (to klucz aplikacji, nie klucz Claude).
2. Zdjęcie (JPEG, dłuższy bok ok. 1600 px): otwórz w **Paint** → **Zmień rozmiar** → **Piksele**, przy
   zachowanych proporcjach wpisz 1600 w dłuższym boku → **OK** → **Plik → Zapisz jako → Obraz JPEG** →
   `C:\Projekty\remik-dane\karty1.jpg`. Jeśli karty leżą bokiem, najpierw **Obróć**.
3. W PowerShell w folderze projektu:

   ```powershell
   npm run test-karty -- "C:\Projekty\remik-dane\karty1.jpg"
   ```

4. Oczekiwane: nazwa arkusza (**Remik TEST**), czas odpowiedzi, lista kart (`?` = niepewna, `DUPLIKAT`),
   suma z dopłatą, tokeny i szacowany koszt.
5. W arkuszu, w zakładce `_dziennik`, **nie** przybywa wierszy.

Typowe błędy: „Nieznana akcja: karty” – brak nowej wersji (I3); „brak zgody” – I2; „HTTP 400 … credit
balance” – brak środków na koncie Anthropic.

### I5. Właściwy arkusz „Remik”

Gdy próby na arkuszu TEST przejdą, powtórz **I1, I2 i I3** w arkuszu **Remik** (nie TEST). Bez tego
przycisk 📷 na telefonie pokaże „Serwer: Nieznana akcja: karty”. Adres i klucz w telefonie się nie
zmieniają. Kod do schowka (PowerShell w folderze projektu):

```powershell
Get-Content apps-script\remik-api.gs -Raw -Encoding utf8 | Set-Clipboard
```

## J. Kolumna `zakonczono` w zakładce `gry` (etap 4i-1)

Aplikacja zapisuje czas zakończenia gry w polu `zakonczono`. Kolumna powstaje w arkuszu sama przy pierwszym
zapisie, ale nowy kod skryptu (`TABELE.gry` ma `zakonczono`) ustawia ją na stałe i `przygotuj` dopisuje ją od razu.
**Najpierw arkusz TEST, właściwy arkusz dopiero po potwierdzeniu.** Zawsze ten sam plik `remik-api.gs`:
zmiana to jedna linijka w liście pól tabeli `gry`.

1. **Nowy kod:** w arkuszu → **Rozszerzenia → Apps Script** → **Kod.gs** → **Ctrl+A**, **Delete**, wklej całą zawartość
   `apps-script/remik-api.gs` → **Ctrl+S** (kropka przy nazwie pliku znika).
2. **Kolumna:** z listy funkcji nad kodem wybierz **przygotuj** → **Uruchom**. W Dzienniku wykonywania: „Klucz już
   istniał – zostaje bez zmian.” i „Arkusz: … – zakładki gotowe.” (klucz zostaje ten sam). W zakładce **gry** na końcu
   nagłówków (wiersz 1) pojawia się **zakonczono**, istniejące wiersze są bez zmian.
3. **Nowa wersja wdrożenia:** **Wdróż → Zarządzaj wdrożeniami** → ołówek (**Edytuj**) → **Wersja → Nowa wersja** →
   **Wdróż** → **Gotowe**. Adres się nie zmienia (nie wybieraj „Nowe wdrożenie”).
4. **Sprawdzenie:** zakończ w aplikacji grę (arkusz TEST: `npm run dev`, adres i klucz TEST w Ustawieniach) – w zakładce
   **gry** w wierszu tej gry kolumna **zakonczono** ma czas zakończenia (UTC, np. `2026-12-16T19:42:10.000Z`).
   Dla starszych gier z aplikacji kolumna wypełni się po pierwszym starcie nowej wersji aplikacji (kopia czasu `zmieniono`).


## K. Kolumna `typ` w zakładce `grupy` (etap 5-1, PARTYJKA)

Partyjka to grupa z polem `typ` (`partyjka`; grupy stałe zostają z pustą komórką). Kolumna powstaje w arkuszu sama przy
pierwszym zapisie partyjki, więc **aplikacja działa także bez tego wdrożenia** – ale nowy kod skryptu (`TABELE.grupy` ma `typ`)
ustawia kolumnę na stałe, a `przygotuj` dopisuje ją od razu. **Najpierw arkusz TEST, właściwy arkusz „Remik” dopiero po
potwierdzeniu.** Zawsze ten sam plik `remik-api.gs`; zmiana to jedna linijka w liście pól tabeli `grupy`.

### K1. Arkusz TEST

1. **Nowy kod:** w arkuszu TEST → **Rozszerzenia → Apps Script** → **Kod.gs** → **Ctrl+A**, **Delete**, wklej całą zawartość
   `apps-script/remik-api.gs` (z repo, po wypchnięciu zmian z kroku 5-1) → **Ctrl+S** (kropka przy nazwie pliku znika).
2. **Kolumna:** z listy funkcji nad kodem wybierz **przygotuj** → **Uruchom**. W Dzienniku wykonywania: „Klucz już
   istniał – zostaje bez zmian.” i „Arkusz: … – zakładki gotowe.” (klucz zostaje ten sam). W zakładce **grupy** na końcu
   nagłówków (wiersz 1) pojawia się **typ**; istniejące grupy mają w niej pustą komórkę – to znaczy „grupa stała”. Nic
   innego się nie zmienia.
3. **Nowa wersja wdrożenia:** **Wdróż → Zarządzaj wdrożeniami** → ołówek (**Edytuj**) → **Wersja → Nowa wersja** →
   **Wdróż** → **Gotowe**. Adres się nie zmienia (nie wybieraj „Nowe wdrożenie”).
4. **Sprawdzenie:** w aplikacji z adresem i kluczem TEST (`npm run dev`) w Ustawieniach **Sprawdź połączenie** → „Połączono
   z arkuszem „Remik TEST””. Wykonaj **Pobierz z arkusza** – bez błędów, grupy i gry bez zmian. (Partyjkę założysz dopiero po
   kroku 5-2; wtedy w zakładce **grupy** jej wiersz ma w kolumnie **typ** wartość `partyjka`.)

### K2. Arkusz „Remik”

Po potwierdzeniu, że K1 przeszło: te same cztery kroki w arkuszu **Remik** (kod wklejasz do projektu Apps Script tego
arkusza, a w kroku 4 sprawdzasz połączenie na iPhonie: Ustawienia → **Sprawdź połączenie**). Kopie zapasowe (`remik-kopie.gs`)
nie wymagają zmian.

### Gdyby coś poszło nie tak

Stary kod skryptu też działa: nieznana kolumna zostanie dołożona przy pierwszym zapisie, a nowa aplikacja czyta pustą kolumnę
`typ` jako grupę stałą. Wiersz z inną wartością niż `stala` / `partyjka` (np. literówka wpisana ręcznie) aplikacja odrzuca
i zgłasza przy pobieraniu – popraw komórkę w arkuszu.

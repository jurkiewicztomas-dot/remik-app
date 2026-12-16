# Etap 5: PARTYJKA

Plan i rejestr decyzji (16.12.2026). Skrót w `CLAUDE.md`, rozdział „Partyjka (etap 5)”. Stan kroków – tabela w rozdz. 7.

**Cel:** gry ze znajomymi spoza grup (np. wakacje), z wynikami i statystykami tylko dla tej ekipy, bez wpływu na grupy stałe.

## 1. Zmiana planu z 16.12.2026

- Nowa numeracja: **5 PARTYJKA**, 6 kreator statystyk, 7 wersja 1.0 (dawny 8: dopieszczenie, „Pobierz kopię”, Ustawienia,
  poprawki; wykresy opcjonalnie na końcu), 8 gra na wielu telefonach + eksport (dawny 7, **po** wersji 1.0).
- „Szybka gra” i dawny etap 5 (zarządzanie grupami) zastępuje PARTYJKA.
- Lista życzeń po 1.0: ekran progów (progi są globalne), edycja lokalizacji, zmiana nazwy grupy.
- Los pozostałych pomysłów z `synchronizacja.md`, rozdz. 10 – tabela tamże.

## 2. Model

- Partyjka = **grupa** z nowym polem `grupy.typ`: `'stala'` | `'partyjka'`. Brak pola = `'stala'` (import, stare wiersze,
  stare wersje aplikacji).
- Bez podbijania wersji IndexedDB (pole opcjonalne – jak `gry.zakonczono`, bo podbicie zablokowałoby starą wersję aplikacji).
- Arkusz: kolumna `typ` dokłada się sama przy pierwszym zapisie grupy; `TABELE.grupy` w `remik-api.gs` dostaje `typ` tylko
  po to, by nowe arkusze miały kolumnę od razu. Wdrożenie skryptu nie jest konieczne do działania, ale robimy je dla porządku
  (`apps-script/README.md`).
- Konwersja z arkusza (`konwersja.ts`): pusta komórka = `stala`, `stala` / `partyjka` – bez zmian, **inna wartość = wiersz
  odrzucony i zgłoszony** (błędnie „stała” partyjka psułaby statystyki grup).
- **Progi:** globalne. Partyjka dostaje w `grupy.progi` kopię `DOMYSLNE_PROGI`; kod gry (`wpisRundy.ts`) nadal czyta
  `grupa.progi`, więc nic się w nim nie zmienia.
- **Seria:** partyjka ma jedną lub kilka gier; statystyki łączne dla wszystkich jej gier. Silnik (`policzStatystyki`) bez zmian
  – partyjka to zwykły filtr zbioru gier (`filtrujGry` z `grupaIds: [partyjkaId]`).
- **Nazwa:** domyślnie „Partyjka <data>”, do zmiany; nazwy partyjek nie powtarzają się (bez względu na wielkość liter i
  nadmiarowe spacje). Nie ma ekranu zmiany nazwy (lista życzeń).
- Partyjka bez żadnej gry (np. jedyna gra usunięta) nie pojawia się na listach wyboru w WYNIKACH (tylko z zakończoną grą).

## 3. Gracze

- Znajomi wpisywani samym imieniem: nowe rekordy `gracze` + `grupa_gracze` tylko tej partyjki, zapisane w tej samej
  transakcji co gra (`zapiszRekordy`).
- **Gracz partyjkowy** = należy do jakiejś partyjki i do żadnej grupy stałej. Funkcja `graczeDoWyboru(dane, tryb, partyjkaId)`:
  - tryb GRUPA: wszyscy poza graczami partyjkowymi;
  - tryb PARTYJKA: gracze grup stałych oraz gracze **tej jednej** partyjki (przy kontynuacji).
- Do partyjki można dodać istniejącego gracza grupy stałej – dostaje wtedy `grupa_gracze` tej partyjki i nadal jest graczem
  grupy stałej (nie staje się partyjkowy).
- 2–8 graczy w grze. Blokady przy wpisywaniu imienia: duplikat w składzie; imię równe graczowi grupy stałej albo graczowi tej
  partyjki („wybierz z listy”).
- Ta sama osoba w dwóch partyjkach = dwa rekordy `gracze`. Konsekwencja: **brak statystyk łącznych między partyjkami**.
- Skład gry może się różnić w kolejnych grach partyjki (nowy znajomy dostaje wtedy `grupa_gracze` tej partyjki).

## 4. Interfejs

- **NOWA GRA:** na górze przełącznik GRUPA | PARTYJKA (`PrzelacznikSegmentowy`). Tryb startowy = typ grupy ostatniej gry; w
  trybie GRUPA domyślna jest ostatnia grupa **stała**. PARTYJKA: nowa (nazwa) albo kontynuacja istniejącej; data, miejsce,
  gracze i kolejność przy stole jak dziś.
- **KOLEJNA GRA** (przycisk po zakończeniu gry partyjki): ta sama partyjka, skład i kolejność z poprzedniej gry, data = dziś,
  miejsce jak poprzednio. Kolejność (i skład) do zmiany przed startem – ekran NOWEJ GRY z wypełnionym formularzem partyjki.
  Wymaga małej zmiany `App.tsx` (propozycja formularza przekazywana do `NowaGra`); właściciel zgodził się na zmianę.
- **WYNIKI:** chipy grup = tylko grupy stałe; obok pigułka „Partyjki ▾” (najnowsza pierwsza). Wybrana partyjka = jedyny zakres
  (nie łączy się z grupami stałymi); chipy grup stałych znikają, powrót przez „brak (grupy stałe)” na liście. **Zmiana 17.12.2026
  (0.18.11):** pigułki PARTYJKA i MIEJSCA ALL w jednej linii, w stylu chipów (odznaczona = tylko napis, wybrana = tylko nazwa);
  domyślnie odznaczone, zakres startowy = grupa stała ostatniej gry (zastępuje wcześniejsze „domyślnie także partyjka”).
- **HISTORIA:** „Wszystkie” obejmuje też partyjki; filtr ma osobną sekcję „Partyjki”.
- **Udostępnij wynik:** Web Share API (tekst), bez obsługi – kopiowanie do schowka; działa offline. Dwa miejsca: ekran
  zakończonej gry partyjki (wynik gry) i pulpit WYNIKI przy wybranej partyjce. Tekst: nazwa, okres, miejsce, ranking łączny
  (pozycja, imię, suma, średnia na rundę), wyniki kolejnych gier. Tekst budowany czystą funkcją (`model/udostepnij.ts`) przed
  kliknięciem, żeby `navigator.share` wywołać bezpośrednio z gestu.
- **„+ Nowa grupa stała”** w NOWEJ GRZE (krok 5-4): ten sam formularz (nazwa i gracze), `typ: 'stala'`, domyślne progi.

## 5. Ryzyka

- **Regresja statystyk grup stałych:** test na danych fikcyjnych – wyniki zakresu grup stałych identyczne z partyjką w bazie i
  bez niej; osobno test, że `graczeDoWyboru` nie oferuje znajomych w trybie GRUPA.
- Wszystkie miejsca czytające `dane.grupy` muszą rozróżniać typ: NowaGra, Statystyki (chipy, domyślny zakres), Historia,
  `domyslnaGrupa` (zwraca grupę ostatniej gry – także partyjkę).
- Stara, nieodświeżona wersja aplikacji widziałaby partyjkę jako zwykłą grupę (jeden telefon, autoaktualizacja – ryzyko znikome).
- `navigator.share` musi być wywołane bez wcześniejszego `await` w tym samym kliknięciu.
- Usunięcie jedynej gry partyjki zostawia pustą partyjkę (bez ekranu zarządzania – patrz rozdz. 2).
- Nowe klasy CSS tylko w `komponenty.css`, kolory tylko z tokenów.

## 6. Kryterium ukończenia etapu (na iPhonie)

Partyjka z 2 grami i nowymi graczami → łączne WYNIKI partyjki, udostępniony tekst, statystyki grup stałych bez zmian, znajomi
niewidoczni przy zakładaniu gry grupy stałej.

## 7. Kroki

| Krok | Zakres | Wersja | Stan |
|---|---|---|---|
| 5-0 | Dokumentacja: numeracja, decyzje, `synchronizacja.md` rozdz. 10 i 11. Bez kodu. | 0.18.8 | ✅ |
| 5-1 | Model (`typ`), konwersja, `remik-api.gs`, `model/partyjka.ts` (`graczeDoWyboru` itd.), testy; instrukcja wdrożenia skryptu (`apps-script/README.md`, sekcja K: arkusz TEST, potem „Remik”). Bez zmian widocznych. | 0.18.8 | ✅ |
| 5-2 | NOWA GRA: przełącznik, partyjka (nowa / kontynuacja), nowi gracze, KOLEJNA GRA. Logika: `model/nowaPartyjka.ts`; `App.tsx` przekazuje `propozycja` do `NowaGra`, `EkranGry` ma przycisk KOLEJNA GRA. | 0.18.9 | ✅ |
| 5-3 | WYNIKI („Partyjki ▾”), HISTORIA (sekcja Partyjki), Udostępnij wynik (`model/udostepnij.ts`: ranking łączny bez progu porównań – w małej partyjce widać wszystkich). | 0.18.10 | ✅ |
| 5-4 | „+ Nowa grupa stała” (`model/nowaGrupa.ts`; opcja na końcu listy grup w NOWEJ GRZE: nazwa unikalna wśród grup stałych, gracze tylko istniejący – bez znajomych z partyjek, pierwsza gra od razu), zamknięcie etapu, dokumentacja. Scenariuszy Laboratorium nie dodawano. | 0.19.0 | ✅ |

Ograniczenie (lista życzeń po 1.0): w grupie stałej nie wpisze się nowego gracza – nowi gracze trafiają do bazy z importu albo jako znajomi partyjki.

Po każdym kroku: build bez błędów, testy przechodzą, commit; push dopiero po zgodzie właściciela, następny krok po „OK”.

### Co sprawdzić na iPhonie po krokach

- **5-1:** po wdrożeniu skryptu „Sprawdź połączenie”; WYNIKI, HISTORIA i NOWA GRA działają jak dotąd.
- **5-2:** partyjka z 3 znajomymi i Tobą; znajomych nie ma w NOWEJ GRZE w trybie GRUPA; blokada duplikatu imienia; KOLEJNA GRA po
  zakończeniu gry (formularz wypełniony, kolejność do zmiany); WRÓĆ DO GRY działa.
- **5-3:** partyjka z 2 grami → łączne WYNIKI; udostępnienie tekstu (także w trybie samolotowym); statystyki grup stałych bez
  zmian; HISTORIA z partyjkami.
- **5-4:** „+ Nowa grupa stała”; pełne kryterium z rozdz. 6.

## 8. Rejestr decyzji

| # | Data | Decyzja |
|---|---|---|
| 1 | 16.12.2026 | Numeracja: 5 PARTYJKA, 6 kreator, 7 wersja 1.0, 8 wielu telefonów + eksport (po 1.0). |
| 2 | 16.12.2026 | Partyjka = grupa z `typ`; progi globalne, bez wyboru; silnik bez zmian. |
| 3 | 16.12.2026 | Partyjki poza zakresami grup stałych; osobna pigułka „Partyjki ▾”. |
| 4 | 16.12.2026 | Znajomi tylko w swojej partyjce; ta sama osoba w dwóch partyjkach = dwa rekordy. |
| 5 | 16.12.2026 | HISTORIA: „Wszystkie” obejmuje partyjki, osobna sekcja „Partyjki” w filtrze. |
| 6 | 16.12.2026 | KOLEJNA GRA: data = dziś, miejsce jak poprzednio, kolejność edytowalna; zmiana `App.tsx` dozwolona. |
| 7 | 16.12.2026 | Nazwy partyjek unikalne (bez względu na wielkość liter). |
| 8 | 16.12.2026 | Wersje: 5-2 → 0.18.9, 5-3 → 0.18.10, 5-4 → 0.19.0. |

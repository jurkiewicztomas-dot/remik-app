/**
 * @OnlyCurrentDoc
 *
 * Remik – API w Google Apps Script. Opis: docs/synchronizacja.md.
 *
 * Ten plik wkleja się do edytora Apps Script arkusza (Rozszerzenia → Apps Script);
 * instrukcja: apps-script/README.md. Nie ma tu adresu ani klucza – klucz leży
 * w Script Properties (Ustawienia projektu → Właściwości skryptu).
 *
 * Adnotacja @OnlyCurrentDoc (na górze) ogranicza uprawnienia skryptu do tego jednego arkusza.
 *
 * Krok 3.1: działa akcja `ping`. `zapisz` i `pobierz` dojdą w krokach 3.2 i 3.3.
 */

const WERSJA_API = 1;
const WLASCIWOSC_KLUCZA = 'KLUCZ_API';
/** Alfabet jak w ID aplikacji – bez liter mylących się z cyframi (i, l, o, u) */
const ALFABET = '0123456789abcdefghjkmnpqrstvwxyz';

/** Zakładki tabel i ich pola – kolejność kolumn przy tworzeniu (później kolumny szukamy po nazwie) */
const TABELE = {
  grupy: ['id', 'nazwa', 'progi', 'utworzono', 'zmieniono', 'usunieto'],
  gracze: ['id', 'imie', 'utworzono', 'zmieniono', 'usunieto'],
  grupa_gracze: ['id', 'grupaId', 'graczId', 'kolejnosc', 'utworzono', 'zmieniono', 'usunieto'],
  lokalizacje: ['id', 'nazwa', 'utworzono', 'zmieniono', 'usunieto'],
  gry: ['id', 'grupaId', 'data', 'lokalizacjaId', 'status', 'utworzono', 'zmieniono', 'usunieto'],
  gra_gracze: ['id', 'graId', 'graczId', 'miejscePrzyStole', 'utworzono', 'zmieniono', 'usunieto'],
  rundy_wyniki: [
    'id', 'graId', 'nrRundy', 'graczId', 'punkty', 'status', 'rozdawal',
    'utworzono', 'zmieniono', 'usunieto',
  ],
};

/** Dziennik zmian – tylko dopisywanie (zapisy dojdą w kroku 3.2) */
const DZIENNIK = '_dziennik';
const POLA_DZIENNIKA = ['czas', 'urzadzenie', 'tabela', 'id', 'zmieniono', 'wynik', 'rekord'];

// ---------------------------------------------------------------------------
// Funkcje uruchamiane ręcznie w edytorze
// ---------------------------------------------------------------------------

/**
 * Tworzy brakujące zakładki i nagłówki, ustawia format tekstowy, tworzy klucz (jeśli go nie ma).
 * Można uruchamiać wiele razy – niczego nie kasuje ani nie nadpisuje.
 */
function przygotuj() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABELE).forEach(function (nazwa) {
    przygotujZakladke(ss, nazwa, TABELE[nazwa]);
  });
  przygotujZakladke(ss, DZIENNIK, POLA_DZIENNIKA);

  let klucz = odczytajKlucz();
  if (klucz) {
    console.log('Klucz już istniał – zostaje bez zmian.');
  } else {
    klucz = losowyKlucz();
    PropertiesService.getScriptProperties().setProperty(WLASCIWOSC_KLUCZA, klucz);
    console.log('Utworzono nowy klucz.');
  }
  console.log('Arkusz: „' + ss.getName() + '” – zakładki gotowe.');
  console.log('KLUCZ API (wpisz go w aplikacji, nie wysyłaj nikomu): ' + klucz);
}

/** Wymienia klucz na nowy (np. gdy wyciekł). Stary przestaje działać od razu. */
function nowyKlucz() {
  const klucz = losowyKlucz();
  PropertiesService.getScriptProperties().setProperty(WLASCIWOSC_KLUCZA, klucz);
  console.log('NOWY KLUCZ API: ' + klucz);
  console.log('Wpisz go w Ustawieniach aplikacji na każdym telefonie – stary już nie działa.');
}

// ---------------------------------------------------------------------------
// API – jedyne wejście z zewnątrz
// ---------------------------------------------------------------------------

/** Zapytanie POST z aplikacji. Zawsze odpowiada JSON-em {ok, ...} albo {ok:false, blad}. */
function doPost(e) {
  let odpowiedz;
  try {
    odpowiedz = obsluzZapytanie(e);
  } catch (blad) {
    odpowiedz = bladOdp('Błąd serwera: ' + (blad && blad.message ? blad.message : String(blad)));
  }
  return ContentService.createTextOutput(JSON.stringify(odpowiedz)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function obsluzZapytanie(e) {
  const tekst = e && e.postData ? e.postData.contents : '';
  let zapytanie;
  try {
    zapytanie = JSON.parse(tekst);
  } catch (_) {
    return bladOdp('Zapytanie nie jest poprawnym JSON-em.');
  }
  if (!zapytanie || typeof zapytanie !== 'object' || Array.isArray(zapytanie)) {
    return bladOdp('Zapytanie nie jest obiektem JSON.');
  }
  if (zapytanie.wersja !== WERSJA_API) {
    return bladOdp(
      'Nieobsługiwana wersja protokołu: ' + zapytanie.wersja + ' (serwer obsługuje ' + WERSJA_API + ').',
    );
  }

  const klucz = odczytajKlucz();
  if (!klucz) return bladOdp('Serwer nie ma klucza – uruchom funkcję przygotuj() w edytorze skryptu.');
  if (typeof zapytanie.klucz !== 'string' || !rowneWStalymCzasie(zapytanie.klucz, klucz)) {
    return bladOdp('Nieprawidłowy klucz.');
  }
  if (typeof zapytanie.urzadzenie !== 'string' || !/^ur_[0-9a-z]{10}$/.test(zapytanie.urzadzenie)) {
    return bladOdp('Brak albo błędne ID urządzenia.');
  }

  switch (zapytanie.akcja) {
    case 'ping':
      return ping();
    case 'zapisz':
    case 'pobierz':
      return bladOdp('Akcja „' + zapytanie.akcja + '” jest jeszcze niedostępna (kolejny krok).');
    default:
      return bladOdp('Nieznana akcja: ' + zapytanie.akcja);
  }
}

/** Sprawdzenie połączenia: nazwa arkusza i zegar serwera */
function ping() {
  return {
    ok: true,
    wersjaApi: WERSJA_API,
    arkusz: SpreadsheetApp.getActiveSpreadsheet().getName(),
    czasSerwera: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Pomocnicze
// ---------------------------------------------------------------------------

function bladOdp(opis) {
  return { ok: false, blad: opis };
}

function odczytajKlucz() {
  return PropertiesService.getScriptProperties().getProperty(WLASCIWOSC_KLUCZA);
}

/**
 * 32 losowe znaki z ALFABET w grupach po 4 (łatwiej przepisać), np. "k2m9-xqa4-…".
 * Apps Script nie ma crypto.getRandomValues, więc źródłem losowości są UUID
 * (losowe, z bezpiecznego generatora Javy) przepuszczone przez SHA-256.
 * 32 znaki × 5 bitów = 160 bitów – nie do odgadnięcia.
 */
function losowyKlucz() {
  const zrodlo = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
  const bajty = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, zrodlo);
  let klucz = '';
  for (let i = 0; i < 32; i++) {
    if (i > 0 && i % 4 === 0) klucz += '-';
    // bajty w Apps Script są ze znakiem (-128..127); 256 dzieli się przez 32 bez reszty
    klucz += ALFABET[(bajty[i] + 256) % 32];
  }
  return klucz;
}

/** Porównanie bez zdradzania (przez czas odpowiedzi), ile pierwszych znaków się zgadza */
function rowneWStalymCzasie(podany, wzorzec) {
  let roznica = podany.length ^ wzorzec.length;
  for (let i = 0; i < wzorzec.length; i++) {
    roznica |= (podany.charCodeAt(i) || 0) ^ wzorzec.charCodeAt(i);
  }
  return roznica === 0;
}

/**
 * Zakładka z nagłówkami w wierszu 1. Istniejące kolumny i dane zostają;
 * brakujące nagłówki dopisywane na końcu. Cały arkusz w formacie tekstowym ('@'),
 * żeby Arkusze nie zamieniały np. "2024-03-01" na datę.
 */
function przygotujZakladke(ss, nazwa, pola) {
  const arkusz = ss.getSheetByName(nazwa) || ss.insertSheet(nazwa);

  const ostatnia = arkusz.getLastColumn();
  const naglowki = ostatnia > 0 ? arkusz.getRange(1, 1, 1, ostatnia).getValues()[0].map(String) : [];
  const brakujace = pola.filter(function (p) {
    return naglowki.indexOf(p) === -1;
  });

  const potrzebneKolumny = naglowki.length + brakujace.length;
  if (arkusz.getMaxColumns() < potrzebneKolumny) {
    arkusz.insertColumnsAfter(arkusz.getMaxColumns(), potrzebneKolumny - arkusz.getMaxColumns());
  }
  arkusz.getRange(1, 1, arkusz.getMaxRows(), arkusz.getMaxColumns()).setNumberFormat('@');

  if (brakujace.length > 0) {
    arkusz.getRange(1, naglowki.length + 1, 1, brakujace.length).setValues([brakujace]);
  }
  arkusz.setFrozenRows(1);
  arkusz.getRange(1, 1, 1, arkusz.getLastColumn()).setFontWeight('bold');
}

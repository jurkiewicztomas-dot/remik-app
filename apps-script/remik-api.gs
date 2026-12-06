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
 * Krok 3.3: działają akcje `ping`, `zapisz` i `pobierz`.
 */

const WERSJA_API = 1;
/** Największa paczka wpisów w jednym `zapisz` (aplikacja wysyła po tyle samo) */
const MAX_WPISOW = 500;
/** Rekord ze `zmieniono` późniejszym niż zegar serwera + tyle jest odrzucany (zepsuty zegar telefonu) */
const MARGINES_ZEGARA_MS = 5 * 60 * 1000;
const CZEKANIE_NA_BLOKADE_MS = 30 * 1000;
/** Komórka arkusza mieści 50 000 znaków – rekord w dzienniku obcinamy z zapasem */
const MAX_DLUGOSC_REKORDU_W_DZIENNIKU = 40000;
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
    'id', 'graId', 'nrRundy', 'graczId', 'punkty', 'status', 'rozdawal', 'joker',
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
      return zapisz(zapytanie.dane, zapytanie.urzadzenie);
    case 'pobierz':
      return pobierz();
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
// Akcja `zapisz` (docs/synchronizacja.md, rozdział 2 i 3)
// ---------------------------------------------------------------------------

/**
 * Zapis paczki wpisów [{seq, tabela, rekord}]. Zwraca wynik dla KAŻDEGO seq:
 *   przyjety  – rekord zapisany (nowy wiersz albo nadpisany),
 *   starszy   – w arkuszu jest nowsza wersja, nic nie zmieniono,
 *   odrzucony – błędny wpis (z powodem); nie wpływa na pozostałe.
 * Błąd całego zapytania (ok:false) – tylko gdy nie da się nic bezpiecznie zapisać
 * (zły format, brak blokady, wyjątek). Aplikacja zostawia wtedy całą kolejkę;
 * ponowne wysłanie jest bezpieczne, bo zapis jest idempotentny (upsert po id).
 */
function zapisz(wpisy, urzadzenie) {
  const blad = sprawdzPaczke(wpisy);
  if (blad) return bladOdp(blad);

  const blokada = LockService.getScriptLock();
  if (!blokada.tryLock(CZEKANIE_NA_BLOKADE_MS)) {
    return bladOdp('Arkusz jest zajęty (trwa inny zapis). Spróbuj za chwilę.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const teraz = new Date();
    const limitCzasu = teraz.getTime() + MARGINES_ZEGARA_MS;
    const tabele = {};
    const wyniki = wpisy.map(function (wpis) {
      const wynik = przetworzWpis(ss, tabele, wpis, limitCzasu);
      wynik.seq = wpis.seq;
      return wynik;
    });

    Object.keys(tabele).forEach(function (nazwa) {
      zapiszTabele(tabele[nazwa]);
    });
    dopiszDoDziennika(ss, teraz, urzadzenie, wpisy, wyniki);
    SpreadsheetApp.flush(); // dane muszą być w arkuszu ZANIM aplikacja dostanie potwierdzenie

    return { ok: true, czasSerwera: new Date().toISOString(), wyniki: wyniki };
  } finally {
    blokada.releaseLock();
  }
}

/** Zwraca opis błędu albo null, gdy paczka ma poprawny kształt */
function sprawdzPaczke(wpisy) {
  if (!Array.isArray(wpisy)) return 'Pole „dane” musi być listą wpisów.';
  if (wpisy.length > MAX_WPISOW) {
    return 'Za dużo wpisów w jednej paczce: ' + wpisy.length + ' (najwyżej ' + MAX_WPISOW + ').';
  }
  const widziane = {};
  for (let i = 0; i < wpisy.length; i++) {
    const wpis = wpisy[i];
    if (!wpis || typeof wpis !== 'object' || !Number.isInteger(wpis.seq)) {
      return 'Wpis nr ' + (i + 1) + ' nie ma poprawnego „seq”.';
    }
    if (widziane['s' + wpis.seq]) return 'Powtórzony „seq”: ' + wpis.seq + '.';
    widziane['s' + wpis.seq] = true;
  }
  return null;
}

/** Przetwarza jeden wpis w pamięci (bez zapisu do arkusza) i zwraca {wynik, powod?} */
function przetworzWpis(ss, tabele, wpis, limitCzasu) {
  const tabela = wpis.tabela;
  if (typeof tabela !== 'string' || !Object.prototype.hasOwnProperty.call(TABELE, tabela)) {
    return { wynik: 'odrzucony', powod: 'Nieznana tabela: ' + tabela + '.' };
  }
  const rekord = wpis.rekord;
  if (!rekord || typeof rekord !== 'object' || Array.isArray(rekord)) {
    return { wynik: 'odrzucony', powod: 'Rekord nie jest obiektem.' };
  }
  if (typeof rekord.id !== 'string' || rekord.id === '' || rekord.id.length > 200) {
    return { wynik: 'odrzucony', powod: 'Brak poprawnego pola „id”.' };
  }
  const zmieniono = typeof rekord.zmieniono === 'string' ? Date.parse(rekord.zmieniono) : NaN;
  if (isNaN(zmieniono)) {
    return { wynik: 'odrzucony', powod: 'Brak poprawnego pola „zmieniono” (ISO 8601).' };
  }
  if (zmieniono > limitCzasu) {
    return {
      wynik: 'odrzucony',
      powod: '„zmieniono” z przyszłości (' + rekord.zmieniono + ') – sprawdź zegar telefonu.',
    };
  }
  const teksty = rekordNaTeksty(rekord);
  if (typeof teksty === 'string') return { wynik: 'odrzucony', powod: teksty };

  const t = tabele[tabela] || (tabele[tabela] = wczytajTabele(ss, tabela));
  const kZmieniono = numerKolumny(t, 'zmieniono');
  const istniejacy = t.indeks[rekord.id];

  if (istniejacy === undefined) {
    const wiersz = [];
    ustawPola(t, wiersz, teksty);
    t.nowe.push(wiersz);
    t.indeks[rekord.id] = { nowy: true, i: t.nowe.length - 1 };
    return { wynik: 'przyjety' };
  }

  const wiersze = istniejacy.nowy ? t.nowe : t.wiersze;
  const stary = wiersze[istniejacy.i];
  const zmienionoWArkuszu = Date.parse(String(stary[kZmieniono] === undefined ? '' : stary[kZmieniono]));
  if (!isNaN(zmienionoWArkuszu) && zmieniono < zmienionoWArkuszu) return { wynik: 'starszy' };

  const wiersz = stary.slice();
  ustawPola(t, wiersz, teksty);
  wiersze[istniejacy.i] = wiersz;
  if (!istniejacy.nowy) t.zmienione[istniejacy.i] = true;
  return { wynik: 'przyjety' };
}

/** Wartość komórki jako tekst (JSON nie przenosi NaN ani nieskończoności – dojdą jako null) */
function naTekst(wartosc) {
  if (wartosc === null || wartosc === undefined) return '';
  if (typeof wartosc === 'boolean') return wartosc ? 'TRUE' : 'FALSE';
  if (typeof wartosc === 'number' || typeof wartosc === 'string') return String(wartosc);
  return JSON.stringify(wartosc);
}

/** {pole: tekst} dla rekordu albo tekst błędu (string) */
function rekordNaTeksty(rekord) {
  const teksty = {};
  const pola = Object.keys(rekord);
  for (let i = 0; i < pola.length; i++) {
    const pole = pola[i];
    if (!/^[A-Za-z0-9_]{1,40}$/.test(pole)) return 'Niedozwolona nazwa pola: ' + pole + '.';
    teksty[pole] = naTekst(rekord[pole]);
  }
  return teksty;
}

/**
 * Czyta całą zakładkę do pamięci. Kolumny rozpoznajemy po nagłówkach (wiersz 1),
 * nie po pozycji. Brakującą zakładkę tworzymy.
 */
function wczytajTabele(ss, nazwa) {
  let arkusz = ss.getSheetByName(nazwa);
  if (!arkusz) {
    przygotujZakladke(ss, nazwa, TABELE[nazwa]);
    arkusz = ss.getSheetByName(nazwa);
  }
  const ostatniaKolumna = arkusz.getLastColumn();
  const ostatniWiersz = arkusz.getLastRow();
  const naglowki =
    ostatniaKolumna > 0 ? arkusz.getRange(1, 1, 1, ostatniaKolumna).getValues()[0].map(String) : [];
  const wiersze =
    ostatniWiersz > 1 && ostatniaKolumna > 0
      ? arkusz.getRange(2, 1, ostatniWiersz - 1, ostatniaKolumna).getValues()
      : [];

  const t = {
    nazwa: nazwa,
    arkusz: arkusz,
    naglowki: naglowki,
    kolumnPoczatkowo: naglowki.length,
    ostatniWiersz: ostatniWiersz,
    wiersze: wiersze, // wiersz arkusza nr (i + 2) = wiersze[i]
    indeks: Object.create(null), // id → {nowy, i}
    zmienione: {}, // i → true (nadpisane wiersze)
    nowe: [], // wiersze do dopisania
  };
  const kId = numerKolumny(t, 'id');
  for (let i = 0; i < wiersze.length; i++) {
    const id = String(wiersze[i][kId] === undefined ? '' : wiersze[i][kId]);
    if (id !== '' && t.indeks[id] === undefined) t.indeks[id] = { nowy: false, i: i };
  }
  return t;
}

/** Numer kolumny (od 0) o danej nazwie; nieznane pole → nowa kolumna na końcu */
function numerKolumny(t, nazwa) {
  let k = t.naglowki.indexOf(nazwa);
  if (k === -1) {
    t.naglowki.push(nazwa);
    k = t.naglowki.length - 1;
  }
  return k;
}

function ustawPola(t, wiersz, teksty) {
  Object.keys(teksty).forEach(function (pole) {
    const k = numerKolumny(t, pole);
    while (wiersz.length <= k) wiersz.push('');
    wiersz[k] = teksty[pole];
  });
}

function dopelnij(wiersz, szerokosc) {
  const kopia = wiersz.slice();
  while (kopia.length < szerokosc) kopia.push('');
  return kopia;
}

/**
 * Zapis jednej zakładki: nowe kolumny, zmienione wiersze (w miejscu, po ciągłych
 * odcinkach) i nowe wiersze (jednym setValues). Nigdy clear().
 */
function zapiszTabele(t) {
  const arkusz = t.arkusz;
  const szerokosc = t.naglowki.length;

  if (szerokosc > t.kolumnPoczatkowo) {
    if (arkusz.getMaxColumns() < szerokosc) {
      arkusz.insertColumnsAfter(arkusz.getMaxColumns(), szerokosc - arkusz.getMaxColumns());
    }
    const nowe = szerokosc - t.kolumnPoczatkowo;
    arkusz.getRange(1, t.kolumnPoczatkowo + 1, arkusz.getMaxRows(), nowe).setNumberFormat('@');
    arkusz
      .getRange(1, t.kolumnPoczatkowo + 1, 1, nowe)
      .setValues([t.naglowki.slice(t.kolumnPoczatkowo)])
      .setFontWeight('bold');
  }

  // Zmienione wiersze: kolejne numery łączymy w odcinki – jedno setValues na odcinek
  const numery = Object.keys(t.zmienione)
    .map(Number)
    .sort(function (a, b) {
      return a - b;
    });
  let od = 0;
  while (od < numery.length) {
    let doo = od;
    while (doo + 1 < numery.length && numery[doo + 1] === numery[doo] + 1) doo++;
    const wartosci = [];
    for (let j = od; j <= doo; j++) wartosci.push(dopelnij(t.wiersze[numery[j]], szerokosc));
    arkusz.getRange(numery[od] + 2, 1, wartosci.length, szerokosc).setValues(wartosci);
    od = doo + 1;
  }

  if (t.nowe.length > 0) {
    const start = Math.max(t.ostatniWiersz, 1) + 1;
    const ostatni = start + t.nowe.length - 1;
    if (arkusz.getMaxRows() < ostatni) {
      arkusz.insertRowsAfter(arkusz.getMaxRows(), ostatni - arkusz.getMaxRows());
    }
    const zakres = arkusz.getRange(start, 1, t.nowe.length, szerokosc);
    zakres.setNumberFormat('@'); // format tekstowy PRZED zapisem, żeby Arkusze nie zamieniały wartości
    zakres.setValues(
      t.nowe.map(function (w) {
        return dopelnij(w, szerokosc);
      }),
    );
  }
}

/** Dziennik zmian: jeden wiersz na wpis, tylko dopisywanie. Kolumny po nazwie nagłówka. */
function dopiszDoDziennika(ss, czas, urzadzenie, wpisy, wyniki) {
  if (wpisy.length === 0) return;
  let arkusz = ss.getSheetByName(DZIENNIK);
  if (!arkusz) {
    przygotujZakladke(ss, DZIENNIK, POLA_DZIENNIKA);
    arkusz = ss.getSheetByName(DZIENNIK);
  }
  const ostatniaKolumna = arkusz.getLastColumn();
  const naglowki =
    ostatniaKolumna > 0 ? arkusz.getRange(1, 1, 1, ostatniaKolumna).getValues()[0].map(String) : [];
  // Ta sama struktura co tabela danych, ale bez zmienianych wierszy – tylko dopisywanie
  const t = {
    arkusz: arkusz,
    naglowki: naglowki,
    kolumnPoczatkowo: naglowki.length,
    ostatniWiersz: arkusz.getLastRow(),
    wiersze: [],
    zmienione: {},
    nowe: [],
  };

  const czasTekst = czas.toISOString();
  wpisy.forEach(function (wpis, i) {
    const rekord = wpis.rekord && typeof wpis.rekord === 'object' ? wpis.rekord : {};
    let json = JSON.stringify(wpis.rekord === undefined ? null : wpis.rekord);
    if (json.length > MAX_DLUGOSC_REKORDU_W_DZIENNIKU) {
      json = json.slice(0, MAX_DLUGOSC_REKORDU_W_DZIENNIKU) + '…';
    }
    const wiersz = [];
    ustawPola(t, wiersz, {
      czas: czasTekst,
      urzadzenie: urzadzenie,
      tabela: String(wpis.tabela),
      id: String(rekord.id === undefined ? '' : rekord.id),
      zmieniono: String(rekord.zmieniono === undefined ? '' : rekord.zmieniono),
      wynik: wyniki[i].wynik + (wyniki[i].powod ? ': ' + wyniki[i].powod : ''),
      rekord: json,
    });
    t.nowe.push(wiersz);
  });
  zapiszTabele(t);
}

// ---------------------------------------------------------------------------
// Akcja `pobierz` (docs/synchronizacja.md, rozdział 2)
// ---------------------------------------------------------------------------

/**
 * Zwraca WSZYSTKIE wiersze wszystkich tabel (także z usunieto = TRUE) jako
 * {nazwaPola: tekst}. Puste komórki są pomijane (brak pola = pusta komórka),
 * wiersze bez id – też. Odczyt pod tą samą blokadą co zapis, więc obraz jest spójny
 * (nie złapiemy połowy trwającej paczki). Niczego nie zmienia w arkuszu.
 */
function pobierz() {
  const blokada = LockService.getScriptLock();
  if (!blokada.tryLock(CZEKANIE_NA_BLOKADE_MS)) {
    return bladOdp('Arkusz jest zajęty (trwa inny zapis). Spróbuj za chwilę.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dane = {};
    Object.keys(TABELE).forEach(function (nazwa) {
      dane[nazwa] = odczytajWiersze(ss, nazwa);
    });
    return { ok: true, czasSerwera: new Date().toISOString(), dane: dane };
  } finally {
    blokada.releaseLock();
  }
}

/** Komórka jako tekst (komórki tekstowe i tak są tekstem; to zabezpieczenie na ręczne edycje) */
function tekstKomorki(wartosc) {
  if (wartosc === null || wartosc === undefined) return '';
  if (wartosc instanceof Date) return wartosc.toISOString();
  return String(wartosc);
}

function odczytajWiersze(ss, nazwa) {
  const arkusz = ss.getSheetByName(nazwa);
  if (!arkusz) return [];
  const ostatniaKolumna = arkusz.getLastColumn();
  const ostatniWiersz = arkusz.getLastRow();
  if (ostatniaKolumna === 0 || ostatniWiersz < 2) return [];

  const naglowki = arkusz.getRange(1, 1, 1, ostatniaKolumna).getValues()[0].map(String);
  const kId = naglowki.indexOf('id');
  if (kId === -1) return [];
  const wartosci = arkusz.getRange(2, 1, ostatniWiersz - 1, ostatniaKolumna).getValues();

  const wynik = [];
  wartosci.forEach(function (wiersz) {
    if (tekstKomorki(wiersz[kId]).trim() === '') return;
    const obiekt = {};
    naglowki.forEach(function (pole, k) {
      if (pole === '') return;
      const tekst = tekstKomorki(wiersz[k]);
      if (tekst !== '') obiekt[pole] = tekst;
    });
    wynik.push(obiekt);
  });
  return wynik;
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

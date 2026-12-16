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
 * Akcje: `ping`, `zapisz`, `pobierz` i `karty` (odczyt kart ze zdjęcia przez API Claude).
 * Klucz do API Claude leży też tylko w Script Properties (ANTHROPIC_API_KEY).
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

// Akcja `karty` – odczyt kart ze zdjęcia (etap 4K). Zdjęcia NIGDZIE nie zapisujemy ani nie logujemy.
const WLASCIWOSC_KLUCZA_CLAUDE = 'ANTHROPIC_API_KEY';
/** „RRRR-MM-DD:n” – ile zdjęć poszło dziś do Claude */
const WLASCIWOSC_LICZNIKA_KART = 'LICZNIK_KART';
const LIMIT_ZDJEC_DZIENNIE = 30;
const MAX_BAJTOW_ZDJECIA = 2 * 1024 * 1024;
const ADRES_CLAUDE = 'https://api.anthropic.com/v1';
const WERSJA_API_CLAUDE = '2026-10-21';
const MODEL_KART = 'claude-sonnet-5-5';
const WYSILEK_KART = 'medium';
/** Obejmuje też tokeny „myślenia” modelu */
const MAX_TOKENOW_KART = 8000;
const LIMIT_CZASU_CLAUDE_S = 60;
const FIGURY_KART = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'JOKER'];
const KOLORY_KART = ['pik', 'kier', 'karo', 'trefl', 'brak'];

/** Prompt systemowy zatwierdzony przez właściciela – nie zmieniać bez uzgodnienia */
const PROMPT_KART = `Na zdjęciu są karty z gry Remik ułożone w wachlarz. Zwróć WYŁĄCZNIE JSON:
{"karty":[{"poz":1,"figura":"A|2..10|J|Q|K|JOKER","kolor":"pik|kier|karo|trefl|brak","pewna":true|false,"uwaga":"krótko, gdy pewna=false"}],"liczba_kart":N}

Zasady:
- Najpierw znajdź Jokery: karta z napisem JOKER, bez indeksu (kolor "brak").
- Odczytuj tylko lewy górny róg (indeks) każdej karty. Duże symbole na środku ignoruj.
- Karty od lewej do prawej, jedna karta = jeden wpis. Nie zmieniaj kolejności.
- Karta wierzchnia (w całości widoczna) jest jedną kartą; nie liczysz jej drugi raz.
- Karty leżące na stole poza wachlarzem oraz całkiem zasłonięte pomijaj.
- Niczego nie dopisuj z oczekiwań co do talii. W grze są powtarzające się karty.
- Gdy nie da się rozróżnić (np. 6 i 9), ustaw pewna=false i wpisz w uwadze obie możliwości.
- Nie licz punktów.`;

/** Wymuszony kształt odpowiedzi (structured outputs) */
const SCHEMAT_KART = {
  type: 'object',
  properties: {
    karty: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          poz: { type: 'integer' },
          figura: { type: 'string', enum: FIGURY_KART },
          kolor: { type: 'string', enum: KOLORY_KART },
          pewna: { type: 'boolean' },
          uwaga: { type: 'string' },
        },
        required: ['poz', 'figura', 'kolor', 'pewna'],
        additionalProperties: false,
      },
    },
    liczba_kart: { type: 'integer' },
  },
  required: ['karty', 'liczba_kart'],
  additionalProperties: false,
};

/** Zakładki tabel i ich pola – kolejność kolumn przy tworzeniu (później kolumny szukamy po nazwie) */
const TABELE = {
  grupy: ['id', 'nazwa', 'progi', 'typ', 'utworzono', 'zmieniono', 'usunieto'],
  gracze: ['id', 'imie', 'utworzono', 'zmieniono', 'usunieto'],
  grupa_gracze: ['id', 'grupaId', 'graczId', 'kolejnosc', 'utworzono', 'zmieniono', 'usunieto'],
  lokalizacje: ['id', 'nazwa', 'utworzono', 'zmieniono', 'usunieto'],
  gry: ['id', 'grupaId', 'data', 'lokalizacjaId', 'status', 'zakonczono', 'utworzono', 'zmieniono', 'usunieto'],
  gra_gracze: ['id', 'graId', 'graczId', 'miejscePrzyStole', 'utworzono', 'zmieniono', 'usunieto'],
  rundy_wyniki: [
    'id', 'graId', 'nrRundy', 'graczId', 'punkty', 'status', 'rozdawal', 'joker',
    'utworzono', 'zmieniono', 'usunieto',
  ],
};

/** Dziennik zmian – tylko dopisywanie */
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

/**
 * Sprawdza klucz Claude i dostęp do modelu (bez kosztów – nie wysyła zdjęcia ani promptu).
 * Pierwsze uruchomienie prosi o zgodę na łączenie z usługą zewnętrzną – trzeba to zrobić
 * PRZED wdrożeniem nowej wersji.
 */
function sprawdzClaude() {
  const klucz = odczytajKluczClaude();
  if (!klucz) {
    throw new Error('Brak właściwości skryptu ' + WLASCIWOSC_KLUCZA_CLAUDE + ' (Ustawienia projektu).');
  }
  const odpowiedz = UrlFetchApp.fetch(ADRES_CLAUDE + '/models/' + MODEL_KART, {
    headers: naglowkiClaude(klucz),
    muteHttpExceptions: true,
    timeoutSeconds: LIMIT_CZASU_CLAUDE_S,
  });
  if (odpowiedz.getResponseCode() !== 200) {
    throw new Error(opisBleduClaude(odpowiedz.getResponseCode(), parsujAlboNull(odpowiedz.getContentText())));
  }
  console.log('Połączenie z Claude działa: model ' + MODEL_KART + ' jest dostępny.');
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
    case 'karty':
      return rozpoznajKarty(zapytanie.dane);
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
// Akcja `karty` (docs/synchronizacja.md, rozdział 2)
// ---------------------------------------------------------------------------

/**
 * `dane`: {zdjecie: JPEG w base64}. Zwraca {ok, model, karty: [{figura, kolor, niepewna, uwaga?}],
 * zuzycie: {wejscie, wyjscie}}. Punktów nie liczymy – robi to aplikacja. Niczego nie zapisuje
 * w arkuszu ani w dzienniku; zmienia tylko licznik dzienny.
 */
function rozpoznajKarty(dane) {
  const zdjecie = dane && typeof dane.zdjecie === 'string' ? dane.zdjecie : '';
  const bladZdjecia = sprawdzZdjecie(zdjecie);
  if (bladZdjecia) return bladOdp(bladZdjecia);
  const klucz = odczytajKluczClaude();
  if (!klucz) return bladOdp('Serwer nie ma klucza Claude (właściwość ' + WLASCIWOSC_KLUCZA_CLAUDE + ').');
  const bladLimitu = zuzyjZLimitu();
  if (bladLimitu) return bladOdp(bladLimitu);

  const start = Date.now();
  let odpowiedz;
  try {
    odpowiedz = UrlFetchApp.fetch(ADRES_CLAUDE + '/messages', {
      method: 'post',
      contentType: 'application/json',
      headers: naglowkiClaude(klucz),
      payload: JSON.stringify(zapytanieOKarty(zdjecie)),
      muteHttpExceptions: true,
      timeoutSeconds: LIMIT_CZASU_CLAUDE_S,
    });
  } catch (_) {
    // Treści wyjątku nie przekazujemy – mogłaby zawierać fragment zapytania (np. nagłówek z kluczem)
    return bladOdp(
      Date.now() - start >= LIMIT_CZASU_CLAUDE_S * 1000
        ? 'Claude nie odpowiedział w ciągu ' + LIMIT_CZASU_CLAUDE_S + ' s.'
        : 'Nie udało się połączyć z Claude (błąd sieci albo brak zgody – uruchom sprawdzClaude).',
    );
  }

  const kod = odpowiedz.getResponseCode();
  const tresc = parsujAlboNull(odpowiedz.getContentText());
  if (kod !== 200) return bladOdp(opisBleduClaude(kod, tresc));
  if (!tresc) return bladOdp('Odpowiedź Claude nie jest poprawnym JSON-em.');

  const uzycie = tresc.usage || {};
  const zuzycie = { wejscie: uzycie.input_tokens || 0, wyjscie: uzycie.output_tokens || 0 };
  const wynik = odczytajKarty(tresc);
  // Zużycie także przy błędzie – takie zapytanie również kosztuje
  if (wynik.blad) return { ok: false, blad: wynik.blad, zuzycie: zuzycie };
  return { ok: true, model: tresc.model || MODEL_KART, karty: wynik.karty, zuzycie: zuzycie };
}

/** Zwraca opis błędu albo null, gdy to JPEG w base64 o dozwolonej wielkości */
function sprawdzZdjecie(zdjecie) {
  if (!zdjecie) return 'Brak zdjęcia.';
  if (zdjecie.length > Math.ceil(MAX_BAJTOW_ZDJECIA / 3) * 4) {
    return 'Zdjęcie jest za duże (limit ' + MAX_BAJTOW_ZDJECIA / 1024 / 1024 + ' MB).';
  }
  // „/9j/” to początek każdego pliku JPEG po zakodowaniu w base64
  if (zdjecie.indexOf('/9j/') !== 0 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(zdjecie)) {
    return 'Zdjęcie nie jest plikiem JPEG w base64.';
  }
  return null;
}

/** Dolicza jedno zdjęcie do dziennego licznika albo zwraca opis błędu (limit wyczerpany) */
function zuzyjZLimitu() {
  const blokada = LockService.getScriptLock();
  if (!blokada.tryLock(CZEKANIE_NA_BLOKADE_MS)) return 'Serwer jest zajęty. Spróbuj za chwilę.';
  try {
    const wlasciwosci = PropertiesService.getScriptProperties();
    const dzis = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const zapis = String(wlasciwosci.getProperty(WLASCIWOSC_LICZNIKA_KART) || '').split(':');
    const uzyte = zapis[0] === dzis ? Number(zapis[1]) || 0 : 0;
    if (uzyte >= LIMIT_ZDJEC_DZIENNIE) {
      return 'Wykorzystany dzienny limit ' + LIMIT_ZDJEC_DZIENNIE + ' zdjęć. Wpisz punkty ręcznie.';
    }
    wlasciwosci.setProperty(WLASCIWOSC_LICZNIKA_KART, dzis + ':' + (uzyte + 1));
    return null;
  } finally {
    blokada.releaseLock();
  }
}

function odczytajKluczClaude() {
  return String(PropertiesService.getScriptProperties().getProperty(WLASCIWOSC_KLUCZA_CLAUDE) || '').trim();
}

function naglowkiClaude(klucz) {
  return { 'x-api-key': klucz, 'anthropic-version': WERSJA_API_CLAUDE };
}

/** Bez modelu zapasowego: przy odmowie użytkownik wpisuje punkty ręcznie */
function zapytanieOKarty(zdjecie) {
  return {
    model: MODEL_KART,
    max_tokens: MAX_TOKENOW_KART,
    system: PROMPT_KART,
    output_config: { effort: WYSILEK_KART, format: { type: 'json_schema', schema: SCHEMAT_KART } },
    messages: [
      {
        role: 'user',
        content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: zdjecie } }],
      },
    ],
  };
}

function parsujAlboNull(tekst) {
  try {
    return JSON.parse(tekst);
  } catch (_) {
    return null;
  }
}

/** Komunikat po polsku według kodu HTTP, z krótkim opisem od API (nie zawiera zdjęcia ani klucza) */
function opisBleduClaude(kod, tresc) {
  const opisy = {
    400: 'Claude odrzucił zapytanie',
    401: 'Klucz Claude jest nieprawidłowy (' + WLASCIWOSC_KLUCZA_CLAUDE + ')',
    402: 'Problem z płatnością na koncie Anthropic (brak środków?)',
    403: 'Klucz Claude nie ma dostępu',
    404: 'Model jest niedostępny dla tego klucza',
    413: 'Zdjęcie jest za duże dla Claude',
    429: 'Za dużo zapytań do Claude albo wyczerpany limit wydatków',
    529: 'Claude jest przeciążony – spróbuj za chwilę',
  };
  const opis =
    opisy[kod] || (kod >= 500 ? 'Błąd po stronie Claude – spróbuj za chwilę' : 'Claude odpowiedział błędem');
  const szczegoly = tresc && tresc.error && tresc.error.message;
  return opis + ' (HTTP ' + kod + ')' + (szczegoly ? ': ' + String(szczegoly).slice(0, 200) : '.');
}

/** Odpowiedź API → {karty} albo {blad} */
function odczytajKarty(tresc) {
  if (tresc.stop_reason === 'refusal') return { blad: 'Claude odmówił odczytania zdjęcia. Wpisz punkty ręcznie.' };
  if (tresc.stop_reason === 'max_tokens') return { blad: 'Odpowiedź Claude została ucięta. Spróbuj ponownie.' };
  if (tresc.stop_reason !== 'end_turn') {
    return { blad: 'Claude nie dokończył odpowiedzi (' + tresc.stop_reason + ').' };
  }
  // Przed tekstem mogą być bloki „myślenia” – bierzemy tylko tekst
  const tekst = (tresc.content || [])
    .filter(function (blok) {
      return blok && blok.type === 'text';
    })
    .map(function (blok) {
      return blok.text;
    })
    .join('');
  const dane = parsujAlboNull(tekst);
  if (!dane) return { blad: 'Odpowiedź modelu nie jest poprawnym JSON-em.' };
  const poprawne =
    Array.isArray(dane.karty) &&
    dane.karty.every(function (k) {
      return (
        k && FIGURY_KART.indexOf(k.figura) !== -1 && KOLORY_KART.indexOf(k.kolor) !== -1 && typeof k.pewna === 'boolean'
      );
    });
  if (!poprawne) return { blad: 'Odpowiedź modelu ma zły format.' };
  if (dane.karty.length === 0) return { blad: 'Nie znaleziono kart na zdjęciu.' };
  return {
    karty: dane.karty.map(function (k) {
      const karta = { figura: k.figura, kolor: k.kolor, niepewna: !k.pewna };
      if (!k.pewna && typeof k.uwaga === 'string' && k.uwaga) karta.uwaga = k.uwaga.slice(0, 200);
      return karta;
    }),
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

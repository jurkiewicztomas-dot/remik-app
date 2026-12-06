/**
 * Remik – codzienna kopia arkusza na Dysku Google. Opis: docs/synchronizacja.md (rozdz. 7),
 * instrukcja: apps-script/README.md (sekcja G).
 *
 * To OSOBNY projekt Apps Script (script.google.com → Nowy projekt „Remik Kopie”), a nie część API:
 * kopiowanie plików wymaga uprawnienia do całego Dysku, a API jest dostępne z internetu
 * („Każdy”). Ten projekt nie jest wdrażany – nie ma adresu, uruchamia go tylko wyzwalacz czasowy.
 *
 * W repo nie ma ID arkusza ani folderu. ID arkusza wpisuje się we Właściwościach skryptu
 * (ID_ARKUSZA – samo ID albo cały adres arkusza); ID folderu skrypt zapisuje tam sam.
 *
 * Funkcje do uruchamiania w edytorze: wlaczKopie, wylaczKopie, kopiaZapasowa (kopia od razu).
 */

const WLASCIWOSC_ARKUSZA = 'ID_ARKUSZA';
const WLASCIWOSC_FOLDERU = 'ID_FOLDERU';
const NAZWA_FOLDERU = 'Remik – kopie zapasowe';
/** Nazwa kopii: przedrostek + data (RRRR-MM-DD) w strefie czasowej projektu */
const PRZEDROSTEK_KOPII = 'Remik kopia ';
const WZOR_NAZWY_KOPII = /^Remik kopia \d{4}-\d{2}-\d{2}$/;
/** Tyle najnowszych kopii zostaje; starsze idą do kosza Dysku (odzyskiwalne przez 30 dni) */
const ILE_KOPII = 30;
/** Godzina wyzwalacza (Google uruchamia go w ciągu tej godziny, np. 3:00–4:00) */
const GODZINA_KOPII = 3;
const FUNKCJA_KOPII = 'kopiaZapasowa';

// ---------------------------------------------------------------------------
// Funkcje uruchamiane ręcznie w edytorze
// ---------------------------------------------------------------------------

/**
 * Włącza codzienną kopię: usuwa stary wyzwalacz tej funkcji (jeśli był), zakłada nowy
 * i od razu robi pierwszą kopię – błąd w ustawieniach wychodzi teraz, a nie w nocy.
 * Można uruchamiać wiele razy – wyzwalacz zawsze jest jeden.
 */
function wlaczKopie() {
  plikArkusza(); // najpierw sprawdzamy ustawienia, żeby nie zostawić wyzwalacza, który będzie padał
  usunWyzwalaczeKopii();
  ScriptApp.newTrigger(FUNKCJA_KOPII).timeBased().everyDays(1).atHour(GODZINA_KOPII).create();
  console.log(
    'Codzienna kopia włączona: między ' + GODZINA_KOPII + ':00 a ' + (GODZINA_KOPII + 1) +
      ':00, strefa czasowa projektu: ' + Session.getScriptTimeZone() + '.',
  );
  kopiaZapasowa();
}

/** Wyłącza codzienną kopię (usuwa wyzwalacz). Istniejące kopie zostają. */
function wylaczKopie() {
  const ile = usunWyzwalaczeKopii();
  console.log(ile > 0 ? 'Codzienna kopia wyłączona.' : 'Codzienna kopia nie była włączona.');
}

// ---------------------------------------------------------------------------
// Kopia
// ---------------------------------------------------------------------------

/**
 * Robi dzisiejszą kopię arkusza w folderze kopii (jeśli jeszcze jej nie ma)
 * i przenosi do kosza kopie ponad ILE_KOPII najnowszych.
 * Rusza tylko pliki z folderu kopii, które są arkuszami o nazwie „Remik kopia RRRR-MM-DD”.
 */
function kopiaZapasowa() {
  const arkusz = plikArkusza();
  const folder = folderKopii();
  const nazwa = PRZEDROSTEK_KOPII + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

  const istniejace = kopieWFolderze(folder, arkusz.getId());
  if (istniejace.some(function (p) { return p.getName() === nazwa; })) {
    console.log('Kopia „' + nazwa + '” już jest – dziś nie robię drugiej.');
  } else {
    arkusz.makeCopy(nazwa, folder);
    console.log('Zrobiono kopię „' + nazwa + '” arkusza „' + arkusz.getName() + '”.');
  }

  const kopie = kopieWFolderze(folder, arkusz.getId());
  kopie.slice(ILE_KOPII).forEach(function (p) {
    p.setTrashed(true); // kosz, nie trwałe usunięcie – przez 30 dni można odzyskać
    console.log('Do kosza: „' + p.getName() + '”.');
  });
  console.log('Kopii w folderze „' + folder.getName() + '”: ' + Math.min(kopie.length, ILE_KOPII) + '.');
}

// ---------------------------------------------------------------------------
// Pomocnicze
// ---------------------------------------------------------------------------

/** Plik arkusza z ID_ARKUSZA (ID albo cały adres). Rzuca błąd z instrukcją, gdy coś nie gra. */
function plikArkusza() {
  const wpis = PropertiesService.getScriptProperties().getProperty(WLASCIWOSC_ARKUSZA);
  const id = idZWpisu(wpis);
  if (!id) {
    throw new Error(
      'Brak właściwości ' + WLASCIWOSC_ARKUSZA + '. Ustawienia projektu → Właściwości skryptu → ' +
        'dodaj ' + WLASCIWOSC_ARKUSZA + ' z adresem arkusza (apps-script/README.md, sekcja G).',
    );
  }
  let plik;
  try {
    plik = DriveApp.getFileById(id);
  } catch (_) {
    throw new Error('Nie znaleziono arkusza z ' + WLASCIWOSC_ARKUSZA + ' – sprawdź, czy adres jest pełny i poprawny.');
  }
  if (plik.getMimeType() !== MimeType.GOOGLE_SHEETS) {
    throw new Error(WLASCIWOSC_ARKUSZA + ' nie wskazuje arkusza Google.');
  }
  if (plik.isTrashed()) {
    throw new Error('Arkusz z ' + WLASCIWOSC_ARKUSZA + ' jest w koszu Dysku.');
  }
  return plik;
}

/** Z adresu „…/spreadsheets/d/ID/edit…” wyciąga ID; samo ID zwraca bez zmian; puste → null */
function idZWpisu(wpis) {
  const tekst = String(wpis === null || wpis === undefined ? '' : wpis).trim();
  if (tekst === '') return null;
  const zAdresu = /\/d\/([A-Za-z0-9_-]+)/.exec(tekst);
  if (zAdresu) return zAdresu[1];
  return /^[A-Za-z0-9_-]+$/.test(tekst) ? tekst : null;
}

/**
 * Folder kopii: z ID_FOLDERU, a gdy go nie ma (albo trafił do kosza) – folder o nazwie
 * NAZWA_FOLDERU w „Mój dysk”, a gdy i tego nie ma – nowy. ID zapisujemy we właściwościach.
 */
function folderKopii() {
  const wlasciwosci = PropertiesService.getScriptProperties();
  const id = wlasciwosci.getProperty(WLASCIWOSC_FOLDERU);
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (_) {
      // folder usunięty – szukamy albo tworzymy nowy niżej
    }
  }
  let folder = null;
  const znalezione = DriveApp.getFoldersByName(NAZWA_FOLDERU);
  while (znalezione.hasNext()) {
    const f = znalezione.next();
    if (!f.isTrashed()) {
      folder = f;
      break;
    }
  }
  if (!folder) {
    folder = DriveApp.createFolder(NAZWA_FOLDERU);
    console.log('Utworzono folder „' + NAZWA_FOLDERU + '” na Dysku.');
  }
  wlasciwosci.setProperty(WLASCIWOSC_FOLDERU, folder.getId());
  return folder;
}

/**
 * Kopie w folderze, od najnowszej. Kopia = arkusz Google spoza kosza o nazwie
 * „Remik kopia RRRR-MM-DD” (i nie sam arkusz źródłowy). Data w nazwie sortuje się jak tekst.
 */
function kopieWFolderze(folder, idZrodla) {
  const kopie = [];
  const pliki = folder.getFiles();
  while (pliki.hasNext()) {
    const p = pliki.next();
    if (
      p.getId() !== idZrodla &&
      !p.isTrashed() &&
      p.getMimeType() === MimeType.GOOGLE_SHEETS &&
      WZOR_NAZWY_KOPII.test(p.getName())
    ) {
      kopie.push(p);
    }
  }
  kopie.sort(function (a, b) {
    const n = b.getName().localeCompare(a.getName());
    return n !== 0 ? n : b.getDateCreated().getTime() - a.getDateCreated().getTime();
  });
  return kopie;
}

/** Usuwa wyzwalacze funkcji kopii (inne wyzwalacze zostają). Zwraca liczbę usuniętych. */
function usunWyzwalaczeKopii() {
  let ile = 0;
  ScriptApp.getProjectTriggers().forEach(function (w) {
    if (w.getHandlerFunction() === FUNKCJA_KOPII) {
      ScriptApp.deleteTrigger(w);
      ile++;
    }
  });
  return ile;
}

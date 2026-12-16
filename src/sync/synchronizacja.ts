// Usługa synchronizacji: kiedy wysyłać kolejkę i co pokazać w pasku stanu.
// Logika samego wysyłania (co usunąć z kolejki, co zostawić) jest w wysylka.ts i ma testy.
//
// Wysyłanie startuje: po zapisie zmiany (z krótkim opóźnieniem), przy starcie aplikacji,
// po powrocie internetu, po powrocie do aplikacji i na żądanie („Wyślij teraz”).
// Po błędzie ponawia za minutę. Dwie wysyłki naraz są zablokowane.
import {
  czyTelefonPusty,
  idUrzadzenia,
  magazynKolejki,
  naZmianieKolejki,
  pobierzOstatniPing,
  pobierzUstawienia,
  pobierzZapisanePobranie,
  statystykaKolejki,
  wyczyscBledyKolejki,
  wyczyscWszystko,
  zastosujPobranie,
} from '../db/baza.ts'
import { uzupelnijZakonczono } from '../db/uzupelnienie.ts'
import { wyslijZapytanie } from './api.ts'
import { odczytajPobranie } from './pobieranie.ts'
import type { PominietyWiersz } from './pobieranie.ts'
import { wyslijKolejke } from './wysylka.ts'
import type { WpisKolejki } from './wysylka.ts'

/** Zapis paczki 500 wpisów może chwilę potrwać (cold start Apps Script + blokada) */
const LIMIT_ZAPISU_MS = 60_000
const OPOZNIENIE_PO_ZAPISIE_MS = 1_500
const PONOWIENIE_PO_BLEDZIE_MS = 60_000
/** Pobranie czyta całe arkusze i może chwilę potrwać (zimny start Apps Script) */
const LIMIT_POBIERANIA_MS = 60_000

export interface OstatniePobranie {
  czas: string
  nowe: number
  zaktualizowane: number
  bezZmian: number
  pominiete: PominietyWiersz[] // tylko z bieżącej sesji (po restarcie lista jest pusta)
}

export interface StanSynchronizacji {
  skonfigurowano: boolean // adres API i klucz są wpisane
  arkusz: string | null // nazwa arkusza z ostatniego udanego „ping”
  czeka: number
  bledow: number
  najstarsza: string | null
  bledne: WpisKolejki[]
  wysylanie: boolean
  ostatniBlad: string | null
  ostatniaUdana: string | null // ISO – ostatnia wysyłka, w której coś poszło do arkusza
  pobieranie: boolean
  bladPobierania: string | null
  ostatniePobranie: OstatniePobranie | null
}

let stan: StanSynchronizacji = {
  skonfigurowano: false,
  arkusz: null,
  czeka: 0,
  bledow: 0,
  najstarsza: null,
  bledne: [],
  wysylanie: false,
  ostatniBlad: null,
  ostatniaUdana: null,
  pobieranie: false,
  bladPobierania: null,
  ostatniePobranie: null,
}
const sluchacze = new Set<() => void>()

/** Dla useSyncExternalStore: ta sama referencja, dopóki stan się nie zmieni */
export const pobierzStan = () => stan
export function subskrybujStan(sluchacz: () => void): () => void {
  sluchacze.add(sluchacz)
  return () => void sluchacze.delete(sluchacz)
}

function ustaw(zmiany: Partial<StanSynchronizacji>) {
  stan = { ...stan, ...zmiany }
  sluchacze.forEach((s) => s())
}

/** Odczytuje z bazy licznik kolejki, ustawienia i nazwę arkusza */
export async function odswiezStan(): Promise<void> {
  const [kolejka, ustawienia, ping, pobranie] = await Promise.all([
    statystykaKolejki(),
    pobierzUstawienia(),
    pobierzOstatniPing(),
    pobierzZapisanePobranie(),
  ])
  ustaw({
    ...kolejka,
    skonfigurowano: Boolean(ustawienia.adresApi && ustawienia.klucz),
    arkusz: ping?.arkusz ?? null,
    // świeży wynik z tej sesji (z listą pominiętych wierszy) ma pierwszeństwo przed zapisanym w bazie
    ostatniePobranie: stan.ostatniePobranie ?? (pobranie ? { ...pobranie, pominiete: [] } : null),
  })
}

const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e))

async function jednaWysylka(): Promise<void> {
  await odswiezStan()
  if (!stan.skonfigurowano || stan.czeka === 0) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return

  const [ustawienia, urzadzenie] = await Promise.all([pobierzUstawienia(), idUrzadzenia()])
  ustaw({ wysylanie: true })
  const wynik = await wyslijKolejke(
    magazynKolejki,
    (paczka) => wyslijZapytanie(ustawienia, urzadzenie, 'zapisz', paczka, { limitMs: LIMIT_ZAPISU_MS }),
    { poPaczce: () => void odswiezStan() },
  )
  await odswiezStan()
  if (wynik.blad) {
    ustaw({ ostatniBlad: wynik.blad })
    zaplanujPonowienie()
  } else {
    ustaw({ ostatniBlad: null, ...(wynik.wyslano > 0 ? { ostatniaUdana: new Date().toISOString() } : {}) })
  }
}

let wToku: Promise<void> | null = null
let ponownie = false

/** Wysyła kolejkę. Gdy wysyłka już trwa, zleca jeszcze jeden przebieg po niej (mogły dojść nowe wpisy). */
export function wyslijTeraz(): Promise<void> {
  if (wToku) {
    ponownie = true
    return wToku
  }
  wToku = (async () => {
    try {
      do {
        ponownie = false
        await jednaWysylka()
      } while (ponownie)
    } catch (blad) {
      ustaw({ ostatniBlad: opisBledu(blad) })
      zaplanujPonowienie()
    } finally {
      wToku = null
      ustaw({ wysylanie: false })
    }
  })()
  return wToku
}

let zegarWysylki: ReturnType<typeof setTimeout> | null = null
export function zaplanujWysylke(opoznienieMs = OPOZNIENIE_PO_ZAPISIE_MS): void {
  if (zegarWysylki) clearTimeout(zegarWysylki)
  zegarWysylki = setTimeout(() => {
    zegarWysylki = null
    void wyslijTeraz()
  }, opoznienieMs)
}

let zegarPonowienia: ReturnType<typeof setTimeout> | null = null
function zaplanujPonowienie() {
  if (zegarPonowienia) return
  zegarPonowienia = setTimeout(() => {
    zegarPonowienia = null
    void wyslijTeraz()
  }, PONOWIENIE_PO_BLEDZIE_MS)
}

let pobieranieWToku: Promise<void> | null = null

/**
 * Pobiera z arkusza wszystkie dane i scala je z lokalnymi (nowszy `zmieniono` wygrywa;
 * lokalne, jeszcze niewysłane zmiany nigdy nie są nadpisywane). Najpierw próbuje wysłać kolejkę.
 * Błąd pobierania nie zmienia niczego w telefonie.
 */
export function pobierzZArkusza(): Promise<void> {
  if (pobieranieWToku) return pobieranieWToku
  pobieranieWToku = (async () => {
    ustaw({ pobieranie: true, bladPobierania: null })
    try {
      const [ustawienia, urzadzenie] = await Promise.all([pobierzUstawienia(), idUrzadzenia()])
      if (!ustawienia.adresApi || !ustawienia.klucz) throw new Error('Wpisz adres API i klucz w Ustawieniach.')
      await wyslijTeraz() // błąd wysyłki nie przerywa pobierania – scalanie chroni lokalne zmiany
      const odpowiedz = await wyslijZapytanie(ustawienia, urzadzenie, 'pobierz', null, { limitMs: LIMIT_POBIERANIA_MS })
      const pobrane = odczytajPobranie(odpowiedz)
      const wynik = await zastosujPobranie(pobrane.rekordy, pobrane.czasSerwera)
      // Pobranie może przynieść gry zakończone przed 4i (bez `zakonczono`); błąd tu nie psuje pobrania –
      // uzupełnienie ponowi się przy następnym starcie aplikacji
      await uzupelnijZakonczono().catch(() => {})
      ustaw({ ostatniePobranie: { ...wynik, pominiete: pobrane.pominiete, czas: new Date().toISOString() } })
    } catch (blad) {
      ustaw({ bladPobierania: opisBledu(blad) })
    } finally {
      pobieranieWToku = null
      ustaw({ pobieranie: false })
      await odswiezStan().catch(() => {})
    }
  })()
  return pobieranieWToku
}

/** Pierwsze uruchomienie: telefon pusty, a połączenie skonfigurowane → pobierz wszystko */
export async function pobierzJesliPusty(): Promise<void> {
  if (pobieranieWToku) return
  const ustawienia = await pobierzUstawienia()
  if (!ustawienia.adresApi || !ustawienia.klucz) return
  if (!(await czyTelefonPusty())) return
  await pobierzZArkusza()
}

/**
 * Przed „Wyczyść dane”: wysyła kolejkę i zwraca, ile wpisów w niej zostało.
 * 0 = wszystko dotarło do arkusza, można czyścić bez obaw.
 */
export async function przygotujCzyszczenie(): Promise<number> {
  await wyslijTeraz()
  const kolejka = await statystykaKolejki()
  return kolejka.czeka + kolejka.bledow
}

/** „Wyczyść dane”: telefon wraca do stanu jak po świeżej instalacji (zostaje tylko ID urządzenia) */
export async function wyczyscDane(mimoKolejki: boolean): Promise<void> {
  await wyczyscWszystko({ mimoKolejki })
  ustaw({ ostatniBlad: null, bladPobierania: null, ostatniePobranie: null, ostatniaUdana: null })
  await odswiezStan()
}

/** „Ponów błędne”: wpisy odrzucone wracają do wysyłania */
export async function ponowBledne(): Promise<void> {
  await wyczyscBledyKolejki()
  await odswiezStan()
  zaplanujWysylke(0)
}

let uruchomiona = false

/** Wywoływane raz przy starcie aplikacji */
export function uruchomSynchronizacje(): void {
  if (uruchomiona) return
  uruchomiona = true
  naZmianieKolejki(() => {
    void odswiezStan()
    zaplanujWysylke()
  })
  window.addEventListener('online', () => zaplanujWysylke(500))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') zaplanujWysylke(500)
  })
  // Gry zakończone przed 4i dostają `zakonczono` (jednorazowo; potem nic do zrobienia)
  void uzupelnijZakonczono().catch((e: unknown) => ustaw({ ostatniBlad: opisBledu(e) }))
  void odswiezStan()
    .then(pobierzJesliPusty) // nowy telefon: pobierz dane z arkusza
    .catch((e: unknown) => ustaw({ ostatniBlad: opisBledu(e) }))
  zaplanujWysylke(500)
}

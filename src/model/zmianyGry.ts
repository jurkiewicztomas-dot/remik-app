// Zmiany gry prowadzonej w aplikacji (docs/synchronizacja.md, rozdział 6, krok 3.6): poprawka rundy,
// cofnięcie ostatniej rundy, koniec gry, wznowienie i usunięcie gry. Czysta logika (bez bazy i Reacta) –
// funkcje zwracają rekordy do zapisu, a ekran src/EkranGry.tsx zapisuje je przez `zapiszRekordy`.
import { ocenRunde, parsujPunkty, widokGry } from './wpisRundy.ts'
import type { RundaWidok, WidokGry } from './wpisRundy.ts'
import { statusZPunktow } from './reguly.ts'
import type { DaneRemika, Gra, GraGracz, Rekord, RundaWynik } from './typy.ts'

/** Rekord do zapisu razem z nazwą tabeli (pasuje do `Zmiana` z src/db/baza.ts) */
export type ZmianaGry =
  | { tabela: 'gry'; rekord: Gra }
  | { tabela: 'gra_gracze'; rekord: GraGracz }
  | { tabela: 'rundy_wyniki'; rekord: RundaWynik }

/** Zakończoną grę można wznowić tylko przez 24 godziny od jej założenia */
export const OKNO_WZNOWIENIA_MS = 24 * 60 * 60 * 1000

/**
 * Czas zmiany (`zmieniono`): zwykle „teraz”, ale zawsze co najmniej 1 ms po najpóźniejszym
 * `zmieniono` zmienianych rekordów. Gdyby zegar telefonu cofnął się (np. po korekcie czasu),
 * zmiana i tak wygra ze swoją poprzednią wersją – w telefonie i w arkuszu.
 */
export function czasZmiany(rekordy: Pick<Rekord, 'zmieniono'>[], teraz: Date): string {
  const najpozniej = Math.max(teraz.getTime(), ...rekordy.map((r) => Date.parse(r.zmieniono) + 1))
  return new Date(najpozniej).toISOString()
}

/** Widok gry albo błąd – wspólny początek wszystkich zmian */
function widokLubBlad(dane: DaneRemika, graId: string): WidokGry {
  const widok = widokGry(dane, graId)
  if ('blad' in widok) throw new Error(widok.blad)
  return widok
}

function wymagajWToku(widok: WidokGry) {
  if (widok.gra.status !== 'w_toku') throw new Error('Ta gra jest zakończona – nie można zmieniać rund.')
}

/** Wiersze wyników gry: wszystkie rundy albo tylko runda `nr` */
const wynikiRundy = (dane: DaneRemika, graId: string, nr?: number) =>
  dane.rundyWyniki.filter((w) => w.graId === graId && (nr === undefined || w.nrRundy === nr))

// --- poprawka rundy ---

/** Punkty rundy jako teksty do formularza (graczId → tekst) */
export function tekstyRundy(runda: RundaWidok): Record<string, string> {
  return Object.fromEntries(Object.entries(runda.punkty).map(([graczId, p]) => [graczId, String(p)]))
}

/** Stan przełącznika „Joker” w formularzu poprawki: nieznane (null) = wyłączony */
export const jokerRundy = (runda: RundaWidok): boolean => runda.joker === true

/** Czy formularz poprawki różni się od zapisanej rundy (inaczej „Zapisz poprawkę” nie ma sensu) */
export function czyRundaZmieniona(
  widok: WidokGry,
  runda: RundaWidok,
  teksty: Record<string, string>,
  joker: boolean,
): boolean {
  return (
    joker !== jokerRundy(runda) ||
    widok.gracze.some((g) => parsujPunkty(teksty[g.graczId] ?? '') !== (runda.punkty[g.graczId] ?? null))
  )
}

/**
 * Poprawka punktów w rundzie `nr` gry w toku. Te same reguły co przy wpisie (`ocenRunde`).
 * Zapisujemy całą rundę (wszystkie wiersze z jednym `zmieniono`): zostają ID, `utworzono`
 * i `rozdawal`, zmieniają się `punkty`, `status` i `joker` (zapisuje się stan przełącznika –
 * także w rundzie sprzed wersji 0.8.0, w której był nieznany).
 */
export function zbudujPoprawkeRundy(
  dane: DaneRemika,
  graId: string,
  nr: number,
  teksty: Record<string, string>,
  joker: boolean,
  teraz: Date = new Date(),
): ZmianaGry[] {
  const widok = widokLubBlad(dane, graId)
  wymagajWToku(widok)
  const runda = widok.rundy.find((r) => r.nr === nr)
  if (!runda) throw new Error(`Nie ma rundy ${nr}.`)
  const ocena = ocenRunde(widok, teksty)
  if (!ocena.poprawna) throw new Error(ocena.bledy.join(' '))
  if (!czyRundaZmieniona(widok, runda, teksty, joker)) throw new Error('Nic nie zmieniono w tej rundzie.')

  const stare = wynikiRundy(dane, graId, nr)
  const zmieniono = czasZmiany(stare, teraz)
  return widok.gracze.map((g) => {
    const stary = stare.find((w) => w.graczId === g.graczId)
    if (!stary) throw new Error(`Runda ${nr} nie ma wyniku gracza ${g.imie}.`)
    const punkty = parsujPunkty(teksty[g.graczId])!
    return {
      tabela: 'rundy_wyniki',
      rekord: {
        ...stary,
        punkty,
        status: statusZPunktow(punkty, widok.progi)!,
        joker: joker && g.graczId === runda.losujacyId,
        zmieniono,
      },
    }
  })
}

// --- cofnięcie ostatniej rundy ---

/**
 * Wyniki ostatniej rundy dostają `usunieto: true`. Numer następnej rundy znów będzie `nr`,
 * więc ponowny wpis tej rundy nadpisze te same ID (`graId:nrRundy:graczId`).
 */
export function cofnijOstatniaRunde(
  dane: DaneRemika,
  graId: string,
  teraz: Date = new Date(),
): { nr: number; zmiany: ZmianaGry[] } {
  const widok = widokLubBlad(dane, graId)
  wymagajWToku(widok)
  const ostatnia = widok.rundy.at(-1)
  if (!ostatnia) throw new Error('Gra nie ma jeszcze żadnej rundy.')
  const stare = wynikiRundy(dane, graId, ostatnia.nr)
  const zmieniono = czasZmiany(stare, teraz)
  return {
    nr: ostatnia.nr,
    zmiany: stare.map((w) => ({ tabela: 'rundy_wyniki', rekord: { ...w, usunieto: true, zmieniono } })),
  }
}

// --- koniec i wznowienie gry ---

/**
 * Koniec gry = `status: 'zakonczona'` + `zakonczono` (podstawa czasu gry, docs/statystyki.md, krok 4i).
 * Gry bez rund nie kończymy – taką lepiej usunąć.
 *
 * Reguły `zakonczono`:
 * - pierwsze zakończenie: „teraz”;
 * - ponowne zakończenie po wznowieniu **bez** nowej rundy (sama poprawka): zostaje pierwsze zakończenie;
 * - ponowne zakończenie, gdy po poprzednim zakończeniu zapisano rundę (`utworzono` rundy późniejsze niż
 *   `zakonczono`; dotyczy też rundy cofniętej i wpisanej od nowa): „teraz”.
 * „Teraz” to ten sam czas co `zmieniono` (czasZmiany), więc `zakonczono` nie jest nigdy wcześniejsze
 * niż zapis którejkolwiek rundy gry.
 */
export function zakonczGre(dane: DaneRemika, graId: string, teraz: Date = new Date()): ZmianaGry[] {
  const widok = widokLubBlad(dane, graId)
  wymagajWToku(widok)
  if (widok.rundy.length === 0) throw new Error('Gra nie ma żadnej rundy – zamiast kończyć, możesz ją usunąć.')
  const gra = widok.gra
  const czas = czasZmiany([gra, ...wynikiRundy(dane, graId)], teraz)
  const poprzednie = gra.zakonczono ? Date.parse(gra.zakonczono) : NaN
  const nowaRunda = dane.rundyWyniki.some(
    (w) => w.graId === graId && !w.usunieto && Date.parse(w.utworzono) > poprzednie,
  )
  const zakonczono = Number.isNaN(poprzednie) || nowaRunda ? czas : gra.zakonczono!
  return [{ tabela: 'gry', rekord: { ...gra, status: 'zakonczona', zakonczono, zmieniono: czas } }]
}

/** Do kiedy można wznowić grę: `utworzono` + 24 h */
export function wznowienieDo(gra: Pick<Gra, 'utworzono'>): Date {
  return new Date(Date.parse(gra.utworzono) + OKNO_WZNOWIENIA_MS)
}

/** Czy zakończoną grę można jeszcze wznowić (najwyżej 24 h od jej założenia) */
export function czyMoznaWznowic(gra: Pick<Gra, 'status' | 'utworzono'>, teraz: Date = new Date()): boolean {
  return gra.status === 'zakonczona' && teraz.getTime() <= wznowienieDo(gra).getTime()
}

/** Wznowienie zakończonej gry (`status: 'w_toku'`) – tylko gry z aplikacji, do 24 h od założenia */
export function wznowGre(dane: DaneRemika, graId: string, teraz: Date = new Date()): ZmianaGry[] {
  const widok = widokLubBlad(dane, graId) // gra z historii (bez kolejności przy stole) = błąd
  const gra = widok.gra
  if (gra.status !== 'zakonczona') throw new Error('Ta gra jest w toku.')
  if (!czyMoznaWznowic(gra, teraz)) {
    throw new Error('Grę można wznowić tylko w ciągu 24 godzin od jej założenia.')
  }
  return [{ tabela: 'gry', rekord: { ...gra, status: 'w_toku', zmieniono: czasZmiany([gra], teraz) } }]
}

// --- usunięcie gry ---

/**
 * Miękkie usunięcie gry z aplikacji (w toku albo zakończonej): gra, jej skład (`gra_gracze`)
 * i wszystkie wyniki rund dostają `usunieto: true` z jednym `zmieniono`. Gier z historii
 * nie usuwamy tutaj – poprawia się je w `import-config.json`.
 */
export function usunGre(dane: DaneRemika, graId: string, teraz: Date = new Date()): ZmianaGry[] {
  const widok = widokLubBlad(dane, graId)
  const sklad = dane.graGracze.filter((gg) => gg.graId === graId)
  const wyniki = dane.rundyWyniki.filter((w) => w.graId === graId)
  const zmieniono = czasZmiany([widok.gra, ...sklad, ...wyniki], teraz)
  return [
    { tabela: 'gry', rekord: { ...widok.gra, usunieto: true, zmieniono } },
    ...sklad.map((gg): ZmianaGry => ({ tabela: 'gra_gracze', rekord: { ...gg, usunieto: true, zmieniono } })),
    ...wyniki.map((w): ZmianaGry => ({ tabela: 'rundy_wyniki', rekord: { ...w, usunieto: true, zmieniono } })),
  ]
}

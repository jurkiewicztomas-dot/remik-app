// Wpis rundy w grze w toku (docs/model-danych.md, rozdziały 4 i 5): widok gry, sprawdzenie
// formularza i budowa rekordów `rundy_wyniki`. Czysta logika (bez bazy i Reacta) – ekran
// src/EkranGry.tsx tylko ją woła.
import { idRundaWynik } from './id.ts'
import { miejsca, sumyGraczy } from './obliczenia.ts'
import { bledyRundy, czyWygrana, statusZPunktow } from './reguly.ts'
import type { DaneRemika, Gra, ProgiPunktow, RundaWynik, StatusRundy } from './typy.ts'

export interface GraczWGrze {
  graczId: string
  imie: string
  miejscePrzyStole: number
  suma: number
  miejsce: number // miejsce w rankingu po dotychczasowych rundach
  /** Ile razy gracz zakończył rundę każdym ze sposobów */
  zakonczenia: Record<StatusRundy, number>
}

/** Sposoby zakończenia rundy w kolejności wyświetlania w podsumowaniu */
export const SPOSOBY_ZAKONCZENIA: { status: StatusRundy; opis: string }[] = [
  { status: 'super_win', opis: 'SUPER WIN' },
  { status: 'win', opis: 'WIN' },
  { status: 'wyjscie', opis: 'wyjście' },
  { status: 'bez_wyjscia', opis: 'bez wyjścia' },
]

export interface RundaWidok {
  nr: number
  rozdajacyId: string
  /** Kto losował kartę przed rozdaniem (siedzi przed rozdającym) */
  losujacyId: string
  /** Czy losujący wylosował Jokera; null = nieznane (runda sprzed wersji 0.8.0) */
  joker: boolean | null
  punkty: Record<string, number> // graczId → punkty
  statusy: Record<string, StatusRundy>
}

export interface WidokGry {
  gra: Gra
  grupa: string
  lokalizacja: string | null
  progi: ProgiPunktow
  /** Gracze wg miejsca przy stole */
  gracze: GraczWGrze[]
  rundy: RundaWidok[]
  nastepnaRunda: number
  rozdajacyId: string // kto rozdaje w następnej rundzie
  losujacyId: string // kto losuje kartę przed rozdaniem w następnej rundzie
}

/** Kto rozdaje w rundzie `nr` (1, 2, …): miejsce ((nr − 1) mod liczba graczy) + 1 */
export const rozdajacyRundy = (kolejnosc: string[], nr: number): string => kolejnosc[(nr - 1) % kolejnosc.length]

/**
 * Kto losuje kartę przed rozdaniem w rundzie `nr`: gracz siedzący przy stole PRZED rozdającym
 * (rozdaje miejsce 3 → losuje miejsce 2; rozdaje miejsce 1 → losuje ostatnie miejsce).
 */
export const losujacyRundy = (kolejnosc: string[], nr: number): string => {
  const n = kolejnosc.length
  return kolejnosc[(((nr - 2) % n) + n) % n]
}

function policzZakonczenia(wyniki: Pick<RundaWynik, 'status'>[]): Record<StatusRundy, number> {
  const liczby: Record<StatusRundy, number> = { super_win: 0, win: 0, wyjscie: 0, bez_wyjscia: 0 }
  for (const w of wyniki) liczby[w.status]++
  return liczby
}

/**
 * Wszystko, co potrzebne ekranowi gry. Zwraca opis błędu, gdy gry nie da się prowadzić w aplikacji
 * (nie istnieje, nie jest w toku, historia bez kolejności przy stole, brak grupy).
 */
export function widokGry(dane: DaneRemika, graId: string): WidokGry | { blad: string } {
  const gra = dane.gry.find((g) => g.id === graId)
  if (!gra) return { blad: 'Nie znaleziono tej gry.' }
  const grupa = dane.grupy.find((g) => g.id === gra.grupaId)
  if (!grupa) return { blad: 'Nie znaleziono grupy tej gry.' }

  const imiona = new Map(dane.gracze.map((g) => [g.id, g.imie]))
  const sklad = dane.graGracze.filter((gg) => gg.graId === graId)
  if (sklad.length === 0 || sklad.some((gg) => gg.miejscePrzyStole === null)) {
    return { blad: 'Ta gra nie ma ustalonej kolejności przy stole (to historia), więc nie można dopisywać rund.' }
  }
  const kolejnosc = [...sklad].sort((a, b) => a.miejscePrzyStole! - b.miejscePrzyStole!).map((gg) => gg.graczId)

  const wyniki = dane.rundyWyniki.filter((w) => w.graId === graId)
  const sumy = sumyGraczy(wyniki)
  for (const id of kolejnosc) if (!sumy.has(id)) sumy.set(id, 0)
  const msc = miejsca(sumy)

  const numery = [...new Set(wyniki.map((w) => w.nrRundy))].sort((a, b) => a - b)
  const rundy: RundaWidok[] = numery.map((nr) => {
    const rekordy = wyniki.filter((w) => w.nrRundy === nr)
    const losujacyId = losujacyRundy(kolejnosc, nr)
    return {
      nr,
      rozdajacyId: rozdajacyRundy(kolejnosc, nr),
      losujacyId,
      joker: rekordy.find((w) => w.graczId === losujacyId)?.joker ?? null,
      punkty: Object.fromEntries(rekordy.map((w) => [w.graczId, w.punkty])),
      statusy: Object.fromEntries(rekordy.map((w) => [w.graczId, w.status])),
    }
  })
  const nastepnaRunda = (numery.at(-1) ?? 0) + 1 // max + 1 – nigdy nie trafi w istniejący numer

  return {
    gra,
    grupa: grupa.nazwa,
    lokalizacja: dane.lokalizacje.find((l) => l.id === gra.lokalizacjaId)?.nazwa ?? null,
    progi: grupa.progi,
    gracze: kolejnosc.map((graczId, i) => ({
      graczId,
      imie: imiona.get(graczId) ?? '?',
      miejscePrzyStole: i + 1,
      suma: sumy.get(graczId)!,
      miejsce: msc.get(graczId)!,
      zakonczenia: policzZakonczenia(wyniki.filter((w) => w.graczId === graczId)),
    })),
    rundy,
    nastepnaRunda,
    rozdajacyId: rozdajacyRundy(kolejnosc, nastepnaRunda),
    losujacyId: losujacyRundy(kolejnosc, nastepnaRunda),
  }
}

/** Tekst z pola → liczba całkowita albo null (puste lub nie-liczba). Akceptuje też „−” (U+2212). */
export function parsujPunkty(tekst: string): number | null {
  const t = tekst.trim().replace('−', '-')
  return /^-?\d{1,6}$/.test(t) ? Number(t) : null
}

export interface OcenaRundy {
  poprawna: boolean
  /** Komunikaty dla użytkownika (puste, gdy runda poprawna) */
  bledy: string[]
  /** Status każdego gracza o poprawnych punktach (do podświetlenia) */
  statusy: Record<string, StatusRundy | null>
}

/**
 * Ocena formularza rundy. `teksty`: graczId → wpisany tekst. Poprawność rozstrzyga `bledyRundy`
 * (te same reguły co przy imporcie), komunikaty z imionami są tylko dla czytelności.
 */
export function ocenRunde(widok: WidokGry, teksty: Record<string, string>): OcenaRundy {
  const punkty = widok.gracze.map((g) => parsujPunkty(teksty[g.graczId] ?? ''))
  const statusy: Record<string, StatusRundy | null> = {}
  const brak: string[] = []
  const niedozwolone: string[] = []
  let zwyciezcy = 0
  widok.gracze.forEach((g, i) => {
    const p = punkty[i]
    if (p === null) {
      statusy[g.graczId] = null
      brak.push(g.imie)
      return
    }
    const status = statusZPunktow(p, widok.progi)
    statusy[g.graczId] = status
    if (status === null) niedozwolone.push(`${g.imie} (${p < 0 ? `−${-p}` : p})`)
    else if (czyWygrana(status)) zwyciezcy++
  })

  const bledy: string[] = []
  if (brak.length > 0) bledy.push(`Wpisz punkty: ${brak.join(', ')}.`)
  if (niedozwolone.length > 0) bledy.push(`Niedozwolone punkty: ${niedozwolone.join(', ')}.`)
  if (brak.length === 0 && niedozwolone.length === 0 && zwyciezcy !== 1) {
    bledy.push(zwyciezcy === 0 ? 'Brak zwycięzcy rundy (SUPER WIN albo WIN).' : 'Zwycięzca rundy może być tylko jeden.')
  }
  const poprawna = bledy.length === 0 && bledyRundy(punkty, widok.progi).length === 0
  return { poprawna, bledy, statusy }
}

export interface ZmianaRundy {
  tabela: 'rundy_wyniki'
  rekord: RundaWynik
}

/**
 * Rekordy nowej rundy: po jednym wierszu na gracza, ze statusem z punktów, `rozdawal`
 * (true tylko dla rozdającego) i `joker` (true tylko dla losującego, gdy wylosował Jokera; reszta false).
 * Rzuca błąd, gdy gra nie jest w toku albo runda jest niepoprawna.
 */
export function zbudujRunde(
  dane: DaneRemika,
  graId: string,
  teksty: Record<string, string>,
  joker: boolean,
  teraz: Date = new Date(),
): { nr: number; zmiany: ZmianaRundy[] } {
  const widok = widokGry(dane, graId)
  if ('blad' in widok) throw new Error(widok.blad)
  if (widok.gra.status !== 'w_toku') throw new Error('Ta gra jest zakończona.')
  const ocena = ocenRunde(widok, teksty)
  if (!ocena.poprawna) throw new Error(ocena.bledy.join(' '))

  const czas = teraz.toISOString()
  const nr = widok.nastepnaRunda
  const zmiany: ZmianaRundy[] = widok.gracze.map((g) => {
    const punkty = parsujPunkty(teksty[g.graczId])!
    return {
      tabela: 'rundy_wyniki',
      rekord: {
        id: idRundaWynik(graId, nr, g.graczId),
        graId,
        nrRundy: nr,
        graczId: g.graczId,
        punkty,
        status: statusZPunktow(punkty, widok.progi)!,
        rozdawal: g.graczId === widok.rozdajacyId,
        joker: joker && g.graczId === widok.losujacyId,
        utworzono: czas,
        zmieniono: czas,
        usunieto: false,
      },
    }
  })
  return { nr, zmiany }
}

// Czasy gier i rund (etap 4i; definicje: CLAUDE.md, rozdział „Czas gry i czas rundy”).
// Rekordy są surowe (bez progu i bez średnich), średnia i mediana liczone dla całego zbioru gier.
// Czasy rund i gier liczy `przygotujGry` (zbiorGier.ts); tu tylko zestawienie. Wartości w ms, formatuje ekran (`formatCzasu`).
import { porownajChronologicznie } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

interface WGrze {
  graId: string
  data: string
  lokalizacjaId: string | null
  rundGry: number
}

export interface RekordCzasuGry extends WGrze {
  czas: number
}

export interface RekordCzasuRundy extends WGrze {
  nrRundy: number
  czas: number
}

export interface Rozklad {
  /** Ile wartości (gier albo rund) ma czas – to „z N” na ekranie */
  n: number
  /** Średnia i mediana w ms; null, gdy n = 0 */
  srednia: number | null
  mediana: number | null
}

export interface CzasyZbioru {
  /** Wszystkie gry z rekordem (remis = równe ms), od najnowszej; pusto, gdy żadna gra nie ma czasu */
  najdluzszaGra: RekordCzasuGry[]
  najkrotszaGra: RekordCzasuGry[]
  /** Wszystkie rundy z rekordem, od najnowszej gry, a w tej samej grze od późniejszej rundy */
  najdluzszaRunda: RekordCzasuRundy[]
  najkrotszaRunda: RekordCzasuRundy[]
  /** Średnia i mediana czasu gry (po grach z czasem) */
  gra: Rozklad
  /** Średnia i mediana czasu rundy: po wszystkich rundach z czasem, nie średnia ze średnich gier */
  runda: Rozklad
  /** Zbiór ma gry, ale żadna nie ma czasów (same gry z importu) */
  gierZbioru: number
}

export function mediana(wartosci: number[]): number | null {
  if (wartosci.length === 0) return null
  const posortowane = [...wartosci].sort((a, b) => a - b)
  const srodek = Math.floor(posortowane.length / 2)
  return posortowane.length % 2 === 1 ? posortowane[srodek] : (posortowane[srodek - 1] + posortowane[srodek]) / 2
}

function rozklad(wartosci: number[]): Rozklad {
  return {
    n: wartosci.length,
    srednia: wartosci.length === 0 ? null : wartosci.reduce((suma, x) => suma + x, 0) / wartosci.length,
    mediana: mediana(wartosci),
  }
}

/** Elementy z najmniejszą (`kierunek` −1) albo największą (1) wartością; remis = równe co do ms, kolejność wejścia zachowana */
function skrajne<T extends { czas: number }>(lista: T[], kierunek: 1 | -1): T[] {
  if (lista.length === 0) return []
  const rekord = lista.reduce((r, x) => (kierunek === 1 ? Math.max(r, x.czas) : Math.min(r, x.czas)), lista[0].czas)
  return lista.filter((x) => x.czas === rekord)
}

export function czasyZbioru(gry: GraDoStatystyk[]): CzasyZbioru {
  const odNajnowszej = [...gry].sort((a, b) => porownajChronologicznie(b, a))
  const wGrze = (g: GraDoStatystyk): WGrze => ({
    graId: g.id,
    data: g.data,
    lokalizacjaId: g.lokalizacjaId,
    rundGry: g.rundy.length,
  })

  const gryZCzasem = odNajnowszej.flatMap((g): RekordCzasuGry[] => (g.czasGry === null ? [] : [{ ...wGrze(g), czas: g.czasGry }]))
  const rundyZCzasem = odNajnowszej.flatMap((g) =>
    [...g.rundy]
      .sort((a, b) => b.nr - a.nr)
      .flatMap((r): RekordCzasuRundy[] => (r.czas === null ? [] : [{ ...wGrze(g), nrRundy: r.nr, czas: r.czas }])),
  )

  return {
    najdluzszaGra: skrajne(gryZCzasem, 1),
    najkrotszaGra: skrajne(gryZCzasem, -1),
    najdluzszaRunda: skrajne(rundyZCzasem, 1),
    najkrotszaRunda: skrajne(rundyZCzasem, -1),
    gra: rozklad(gryZCzasem.map((g) => g.czas)),
    runda: rozklad(rundyZCzasem.map((r) => r.czas)),
    gierZbioru: gry.length,
  }
}

// Tekst „Udostępnij wynik” (etap 5, docs/partyjka.md rozdz. 4): wynik jednej gry partyjki i wyniki łączne partyjki.
// Czyste funkcje (bez Reacta i sieci) – tekst powstaje przed kliknięciem, żeby `navigator.share` dostał gest użytkownika.
import type { PozycjaListyGier } from './listaGier.ts'
import { dataPL, liczbaPL } from './statystyki/karty.ts'
import type { StatystykiGracza } from './statystyki/silnik.ts'

export interface WierszRankingu {
  pozycja: number
  imie: string
  suma: number
  /** Średnia punktów na rundę; null bez rund */
  srednia: number | null
}

/** Średnia z jednym miejscem po przecinku i minusem „−”: −12,5 */
const sredniaPL = (n: number): string => {
  const tekst = Math.abs(n).toFixed(1).replace('.', ',')
  return n < 0 && Number(tekst.replace(',', '.')) !== 0 ? `−${tekst}` : tekst
}

/**
 * Ranking łączny: średnia na rundę rosnąco (mniej = lepiej), remis „1, 1, 3”; gracze bez rund na końcu (bez pozycji
 * liczonej od średniej – dostają kolejne miejsce za resztą). Nie stosuje progu porównań: w małej partyjce widać wszystkich.
 */
export function rankingPartyjki(gracze: StatystykiGracza[], imiona: Map<string, string>): WierszRankingu[] {
  const posortowani = [...gracze].sort((a, b) => {
    if (a.sredniaNaRunde === b.sredniaNaRunde) return (imiona.get(a.graczId) ?? '').localeCompare(imiona.get(b.graczId) ?? '', 'pl')
    if (a.sredniaNaRunde === null) return 1
    if (b.sredniaNaRunde === null) return -1
    return a.sredniaNaRunde - b.sredniaNaRunde
  })
  const wynik: WierszRankingu[] = []
  posortowani.forEach((g, i) => {
    const poprzedni = posortowani[i - 1]
    const remis = i > 0 && poprzedni.sredniaNaRunde === g.sredniaNaRunde
    wynik.push({
      pozycja: remis ? wynik[i - 1].pozycja : i + 1,
      imie: imiona.get(g.graczId) ?? '?',
      suma: g.suma,
      srednia: g.sredniaNaRunde,
    })
  })
  return wynik
}

const wynikiGry = (gra: PozycjaListyGier) => gra.wyniki.map((w) => `${w.miejsce}. ${w.imie} ${liczbaPL(w.suma)}`).join('\n')

/** Wynik jednej gry: „Partyjka Wakacje – gra z 16.12.2026” i kolejne miejsca z sumami */
export function tekstGry(nazwaPartyjki: string, gra: PozycjaListyGier): string {
  return [`${nazwaPartyjki} – gra z ${dataPL(gra.data)}`, gra.lokalizacja ? `Miejsce: ${gra.lokalizacja}` : null, wynikiGry(gra)]
    .filter((x): x is string => x !== null)
    .join('\n')
}

export interface DanePartyjki {
  nazwa: string
  /** Linia o zbiorze, np. „3 gry · 12 rund · 16.12.2026 – 18.12.2026” (`opisZbioru`) */
  opis: string
  /** Nazwa lokalu, gdy w WYNIKACH wybrano filtr „Miejsce” */
  miejsce: string | null
  ranking: WierszRankingu[]
  /** Zakończone gry zbioru, od najstarszej */
  gry: PozycjaListyGier[]
}

/** Wyniki łączne partyjki: nazwa, okres, miejsce, ranking (pozycja, imię, suma, średnia) i wyniki kolejnych gier */
export function tekstPartyjki(d: DanePartyjki): string {
  const ranking = d.ranking.map(
    (w) => `${w.pozycja}. ${w.imie} – suma ${liczbaPL(w.suma)}, średnia ${w.srednia === null ? '—' : sredniaPL(w.srednia)}`,
  )
  const gry = d.gry.map((g, i) => `Gra ${i + 1} (${dataPL(g.data)})\n${wynikiGry(g)}`)
  return [
    d.nazwa,
    d.opis,
    d.miejsce ? `Miejsce: ${d.miejsce}` : null,
    '',
    'Ranking łączny (średnia na rundę)',
    ...ranking,
    '',
    ...gry.flatMap((g, i) => (i === 0 ? [g] : ['', g])),
  ]
    .filter((x): x is string => x !== null)
    .join('\n')
    .trim()
}

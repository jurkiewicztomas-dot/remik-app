// Obliczenia na rundach (docs/model-danych.md, rozdział 6).
// Sumy i miejsca nigdy nie są zapisywane – zawsze liczymy je z rund.
import type { RundaWynik } from './typy.ts'

/** Suma punktów każdego gracza z podanych wyników (zwykle: jednej gry). */
export function sumyGraczy(wyniki: Pick<RundaWynik, 'graczId' | 'punkty'>[]): Map<string, number> {
  const sumy = new Map<string, number>()
  for (const w of wyniki) sumy.set(w.graczId, (sumy.get(w.graczId) ?? 0) + w.punkty)
  return sumy
}

/**
 * Miejsca: mniej punktów = wyższe miejsce; remis → ranking „1, 1, 3, 4”.
 * Miejsce = 1 + liczba graczy z mniejszą sumą.
 */
export function miejsca(sumy: Map<string, number>): Map<string, number> {
  const wartosci = [...sumy.values()]
  const wynik = new Map<string, number>()
  for (const [graczId, suma] of sumy) {
    wynik.set(graczId, 1 + wartosci.filter((s) => s < suma).length)
  }
  return wynik
}

/** Liczba rund = liczba różnych numerów rund */
export function liczbaRund(wyniki: Pick<RundaWynik, 'nrRundy'>[]): number {
  return new Set(wyniki.map((w) => w.nrRundy)).size
}

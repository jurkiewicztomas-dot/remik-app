// Reguły gry (docs/model-danych.md, rozdział 4): status z punktów i poprawność rundy.
import type { ProgiPunktow, StatusRundy } from './typy.ts'

/** Status wynikający z punktów albo null, gdy punktów nie wolno wpisać. */
export function statusZPunktow(punkty: number, progi: ProgiPunktow): StatusRundy | null {
  if (!Number.isInteger(punkty)) return null
  if (punkty === progi.superWin) return 'super_win'
  if (punkty === progi.win) return 'win'
  if (punkty >= progi.wyjscieOd && punkty <= progi.wyjscieDo) return 'wyjscie'
  if (punkty >= progi.bezWyjsciaOd && punkty <= progi.bezWyjsciaDo) return 'bez_wyjscia'
  return null
}

/** Wygrana runda = win albo super win */
export function czyWygrana(status: StatusRundy): boolean {
  return status === 'win' || status === 'super_win'
}

/**
 * Sprawdza jedną rundę: punkty wszystkich graczy gry.
 * Zwraca listę błędów (pusta = runda poprawna).
 */
export function bledyRundy(punktyGraczy: (number | null)[], progi: ProgiPunktow): string[] {
  const bledy: string[] = []
  let zwyciezcy = 0
  punktyGraczy.forEach((punkty, i) => {
    if (punkty === null) {
      bledy.push(`gracz ${i + 1}: brak punktów`)
      return
    }
    const status = statusZPunktow(punkty, progi)
    if (status === null) bledy.push(`gracz ${i + 1}: niedozwolone punkty ${punkty}`)
    else if (czyWygrana(status)) zwyciezcy++
  })
  if (zwyciezcy !== 1) bledy.push(`zwycięzców w rundzie: ${zwyciezcy} (ma być dokładnie 1)`)
  return bledy
}

/** Numery rund muszą być 1, 2, 3… bez luk i powtórzeń (kolejność dowolna). */
export function czyRundyBezLuk(numery: number[]): boolean {
  const posortowane = [...numery].sort((a, b) => a - b)
  return posortowane.every((nr, i) => nr === i + 1)
}

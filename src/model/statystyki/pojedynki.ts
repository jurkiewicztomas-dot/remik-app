// Pojedynki (docs/statystyki.md, rozdz. 6): bilans każdy z każdym – w ilu wspólnych grach kto był wyżej.
import { pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

/** Para z mniejszą liczbą wspólnych gier nie jest oceniana (na ekranie szara, na końcu) */
export const MIN_WSPOLNYCH = 5

/** Bilans z jednym rywalem, widziany od strony gracza. `wyzej + nizej + remisy` = wspólne gry. */
export interface Bilans {
  rywalId: string
  /** Gry, w których gracz był wyżej od rywala (miał mniej punktów) */
  wyzej: number
  /** Gry, w których wyżej był rywal */
  nizej: number
  /** Gry z tą samą sumą punktów */
  remisy: number
}

/**
 * graczId → bilanse z rywalami (wg ID rywala). Wspólna gra = obaj mają w niej co najmniej jedną rundę;
 * gracze bez wspólnej gry nie mają wpisu.
 */
export function pojedynki(gry: GraDoStatystyk[]): Map<string, Bilans[]> {
  const bilanse = new Map<string, Map<string, Bilans>>()
  for (const gra of gry) {
    const grali = gra.gracze.filter((id) => pozycjaWGrze(gra, id))
    for (const graczId of grali) {
      const rywale = bilanse.get(graczId) ?? new Map<string, Bilans>()
      bilanse.set(graczId, rywale)
      for (const rywalId of grali) {
        if (rywalId === graczId) continue
        const b = rywale.get(rywalId) ?? { rywalId, wyzej: 0, nizej: 0, remisy: 0 }
        rywale.set(rywalId, b)
        // Mniej punktów = wyżej
        const roznica = gra.sumy.get(graczId)! - gra.sumy.get(rywalId)!
        if (roznica < 0) b.wyzej++
        else if (roznica > 0) b.nizej++
        else b.remisy++
      }
    }
  }
  return new Map(
    [...bilanse].map(([graczId, rywale]) => [
      graczId,
      [...rywale.values()].sort((a, b) => a.rywalId.localeCompare(b.rywalId)),
    ]),
  )
}

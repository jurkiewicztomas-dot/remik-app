// Comeback (docs/statystyki.md, rozdz. 6): gracz ostatni po połowie gry (po rundzie ⌊n/2⌋) kończy ją na 1. pozycji.
import { porownajChronologicznie, pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

export interface Comeback {
  graId: string
  data: string
  lokalizacjaId: string | null
  rundGry: number
  graczId: string
  /** Numer rundy kończącej „pierwszą połowę” */
  poRundzie: number
  /** Suma gracza po tej rundzie */
  sumaWPolowie: number
  /** Suma gracza na koniec gry */
  suma: number
}

/** Ostatni po rundach `polowa`: najwyższa suma, także ex aequo. Pusto, gdy wszyscy mają tę samą sumę. */
function ostatni(polowa: GraDoStatystyk['rundy']): [string, number][] {
  const sumy = new Map<string, number>()
  for (const r of polowa) for (const [graczId, w] of r.wyniki) sumy.set(graczId, (sumy.get(graczId) ?? 0) + w.punkty)
  const najwyzsza = Math.max(...sumy.values())
  // Pełny remis (albo jeden gracz): nikt nie był z tyłu, więc nie ma czego odrabiać
  if (najwyzsza === Math.min(...sumy.values())) return []
  return [...sumy].filter(([, suma]) => suma === najwyzsza)
}

/** Wszystkie comebacki zbioru, od najnowszej gry (w jednej grze wg ID) */
export function comebacki(gry: GraDoStatystyk[]): Comeback[] {
  return [...gry]
    .sort((a, b) => porownajChronologicznie(b, a))
    .flatMap((gra) => {
      const polowa = gra.rundy.slice(0, Math.floor(gra.rundy.length / 2))
      // Gra z jedną rundą (albo bez rund) nie ma połowy
      if (polowa.length === 0) return []
      return ostatni(polowa)
        .filter(([graczId]) => pozycjaWGrze(gra, graczId)?.pozycja === 1)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([graczId, sumaWPolowie]): Comeback => ({
          graId: gra.id,
          data: gra.data,
          lokalizacjaId: gra.lokalizacjaId,
          rundGry: gra.rundy.length,
          graczId,
          poRundzie: polowa[polowa.length - 1].nr,
          sumaWPolowie,
          suma: gra.sumy.get(graczId)!,
        }))
    })
}

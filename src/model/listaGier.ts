// Dane do ekranu „lista gier”: sumy i miejsca liczone z rund, nic nie jest zapisywane.
import { liczbaRund, miejsca, sumyGraczy } from './obliczenia.ts'
import type { DaneRemika, GraGracz, RundaWynik, StatusGry } from './typy.ts'

export interface WynikGracza {
  graczId: string
  imie: string
  suma: number
  miejsce: number
}

export interface PozycjaListyGier {
  graId: string
  data: string
  grupa: string
  lokalizacja: string | null
  rund: number
  status: StatusGry
  wyniki: WynikGracza[] // posortowane wg miejsca
  /** Imiona wg miejsca przy stole (1, 2, …); pusta, gdy kolejność nieznana (np. historia) */
  przyStole: string[]
}

/** Gracze wg miejsca przy stole; pusta lista, gdy którekolwiek miejsce jest nieznane (historia) */
function kolejnoscPrzyStole(sklad: GraGracz[]): string[] {
  if (sklad.length === 0 || sklad.some((gg) => gg.miejscePrzyStole === null)) return []
  return [...sklad].sort((a, b) => a.miejscePrzyStole! - b.miejscePrzyStole!).map((gg) => gg.graczId)
}

/**
 * Gry od najnowszej; gry z tego samego dnia – wg `utworzono` (nowsza wyżej).
 * `grupaId` = null → wszystkie grupy.
 */
export function listaGier(dane: DaneRemika, grupaId: string | null): PozycjaListyGier[] {
  const imiona = new Map(dane.gracze.map((g) => [g.id, g.imie]))
  const grupy = new Map(dane.grupy.map((g) => [g.id, g.nazwa]))
  const lokalizacje = new Map(dane.lokalizacje.map((l) => [l.id, l.nazwa]))

  const rundyGry = new Map<string, RundaWynik[]>()
  for (const w of dane.rundyWyniki) {
    const lista = rundyGry.get(w.graId) ?? []
    lista.push(w)
    rundyGry.set(w.graId, lista)
  }
  const skladGry = new Map<string, GraGracz[]>()
  for (const gg of dane.graGracze) {
    const lista = skladGry.get(gg.graId) ?? []
    lista.push(gg)
    skladGry.set(gg.graId, lista)
  }

  return dane.gry
    .filter((g) => grupaId === null || g.grupaId === grupaId)
    .sort((a, b) => b.data.localeCompare(a.data) || b.utworzono.localeCompare(a.utworzono))
    .map((g) => {
      const wyniki = rundyGry.get(g.id) ?? []
      const sumy = sumyGraczy(wyniki)
      // Gracz ze składu bez żadnej rundy ma sumę 0
      const sklad = skladGry.get(g.id) ?? []
      for (const { graczId } of sklad) if (!sumy.has(graczId)) sumy.set(graczId, 0)
      const msc = miejsca(sumy)
      return {
        graId: g.id,
        data: g.data,
        grupa: grupy.get(g.grupaId) ?? '?',
        lokalizacja: g.lokalizacjaId ? (lokalizacje.get(g.lokalizacjaId) ?? null) : null,
        rund: liczbaRund(wyniki),
        status: g.status,
        przyStole: kolejnoscPrzyStole(sklad).map((id) => imiona.get(id) ?? '?'),
        wyniki: [...sumy]
          .map(([graczId, suma]) => ({ graczId, imie: imiona.get(graczId) ?? '?', suma, miejsce: msc.get(graczId)! }))
          .sort((a, b) => a.miejsce - b.miejsce || a.imie.localeCompare(b.imie, 'pl')),
      }
    })
}

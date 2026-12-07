// Lokale (miejsca rozgrywek) w zbiorze gier – dane filtra „Miejsce” (docs/wyniki.md, rozdz. 1).
// Samo zawężenie gier do lokalu robi `filtrujGry` (zbiorGier.ts); tu tylko lista lokali i okres.
// Uwaga na słowa: „lokal” to miejsce rozgrywek, `miejsca` w obliczenia.ts to pozycje w grze.
import type { DaneRemika } from '../typy.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

export interface Lokal {
  id: string
  nazwa: string
  /** Liczba gier zbioru w tym lokalu */
  gier: number
}

/**
 * Lokale, w których rozegrano gry zbioru: od największej liczby gier, przy remisie alfabetycznie.
 * Gry bez lokalu (albo z lokalem spoza słownika) są pomijane. Zbiór pochodzi z `przygotujGry`,
 * więc są w nim tylko gry zakończone.
 */
export function listaLokali(gry: GraDoStatystyk[], lokalizacje: DaneRemika['lokalizacje']): Lokal[] {
  const liczby = new Map<string, number>()
  for (const g of gry) if (g.lokalizacjaId !== null) liczby.set(g.lokalizacjaId, (liczby.get(g.lokalizacjaId) ?? 0) + 1)
  return lokalizacje
    .flatMap((l) => {
      const gier = liczby.get(l.id)
      return gier ? [{ id: l.id, nazwa: l.nazwa, gier }] : []
    })
    .sort((a, b) => b.gier - a.gier || a.nazwa.localeCompare(b.nazwa, 'pl'))
}

/** Daty pierwszej i ostatniej gry zbioru (RRRR-MM-DD); null dla pustego zbioru */
export function okresGier(gry: GraDoStatystyk[]): { od: string; do: string } | null {
  if (gry.length === 0) return null
  const daty = gry.map((g) => g.data).sort()
  return { od: daty[0], do: daty[daty.length - 1] }
}

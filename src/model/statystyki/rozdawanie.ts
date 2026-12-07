// „Gdy rozdawał” (docs/statystyki.md, rozdz. 6): w rundach, w których dany gracz rozdawał – kto najczęściej
// wygrywał rundę i kto najczęściej miał w niej najwięcej punktów. Liczone tylko z rund ze znanym rozdającym
// (gry z aplikacji; historia z Excela ma `rozdawal: null`).
import { czyWygrana } from '../reguly.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

/** Kto najczęściej: liczba rund i wszyscy, którzy ją mają (wg ID – kolejność ustala ekran) */
export interface Najczesciej {
  liczba: number
  graczIds: string[]
}

export interface GdyRozdawal {
  /** W ilu rundach ten gracz rozdawał */
  rund: number
  /** Kto w tych rundach najczęściej wygrywał (super win albo win), także sam rozdający */
  wygrywa: Najczesciej
  /** Kto w tych rundach najczęściej miał najwięcej punktów; remis na najwyższym wyniku liczy się każdemu */
  najwiecejPunktow: Najczesciej
}

/** Wynik dla gracza, który nigdy nie rozdawał */
export const nieRozdawal = (): GdyRozdawal => ({
  rund: 0,
  wygrywa: { liczba: 0, graczIds: [] },
  najwiecejPunktow: { liczba: 0, graczIds: [] },
})

function najczesciej(licznik: Map<string, number>): Najczesciej {
  const liczba = Math.max(0, ...licznik.values())
  const graczIds = [...licznik]
    .filter(([, ile]) => ile === liczba)
    .map(([graczId]) => graczId)
    .sort()
  return { liczba, graczIds }
}

const dolicz = (licznik: Map<string, number>, graczId: string) => licznik.set(graczId, (licznik.get(graczId) ?? 0) + 1)

/** rozdającyId → zestawienie; gracza, który nie rozdawał w żadnej rundzie, w mapie nie ma */
export function gdyRozdawal(gry: GraDoStatystyk[]): Map<string, GdyRozdawal> {
  const liczniki = new Map<string, { rund: number; wygrane: Map<string, number>; najwiecej: Map<string, number> }>()

  for (const gra of gry) {
    for (const runda of gra.rundy) {
      const wyniki = [...runda.wyniki]
      const rozdajacy = wyniki.find(([, w]) => w.rozdawal === true)?.[0]
      if (rozdajacy === undefined) continue

      let l = liczniki.get(rozdajacy)
      if (!l) liczniki.set(rozdajacy, (l = { rund: 0, wygrane: new Map(), najwiecej: new Map() }))
      l.rund++

      const najwyzszy = Math.max(...wyniki.map(([, w]) => w.punkty))
      for (const [graczId, w] of wyniki) {
        if (czyWygrana(w.status)) dolicz(l.wygrane, graczId)
        if (w.punkty === najwyzszy) dolicz(l.najwiecej, graczId)
      }
    }
  }

  return new Map(
    [...liczniki].map(([graczId, l]) => [
      graczId,
      { rund: l.rund, wygrywa: najczesciej(l.wygrane), najwiecejPunktow: najczesciej(l.najwiecej) },
    ]),
  )
}

// Comeback. Gracze fikcyjni, sumy po połowie i na koniec policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { comebacki } from './comeback.ts'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, gracze: string[], rundy: number[][]): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

const GRY = [
  // 4 rundy, połowa po 2.: A −100, B 70, C 190 → ostatni C. Koniec: A 350, B 160, C −10 → C wygrywa
  gra('ga_1', '2024-01-01', ['a', 'b', 'c'], [[-50, 40, 90], [-50, 30, 100], [200, 40, -100], [250, 50, -100]]),
  // 5 rund, połowa po 2. (w dół): A 180, B −100, C 40 → ostatni A. Po 3. ostatni byłby już C.
  // Koniec: A −70, B 300, C 440 → A wygrywa
  gra('ga_2', '2024-02-01', ['a', 'b', 'c'], [[90, -50, 20], [90, -50, 20], [-100, 200, 200], [-100, 100, 100], [-50, 100, 100]]),
  // Po 1. rundzie ostatni ex aequo A i B (po 40). Koniec: A −60, B 130, C 40 → comeback tylko A
  gra('ga_3', '2024-03-01', ['a', 'b', 'c'], [[40, 40, -50], [-100, 90, 90]]),
  // Po połowie pełny remis (A i B po −10) → nikt nie był z tyłu
  gra('ga_4', '2024-04-01', ['a', 'b'], [[-50, 40], [40, -50], [-50, 40], [-50, 40]]),
  // Jedna runda – nie ma połowy
  gra('ga_5', '2024-05-01', ['a', 'b'], [[-50, 40]]),
]

const gry = przygotujGry(zbudujDane(GRY))

describe('comeback', () => {
  it('ostatni po rundzie ⌊n/2⌋ kończy na 1. pozycji; od najnowszej gry', () => {
    expect(comebacki(gry).map((c) => [c.graId, c.graczId, c.poRundzie, c.sumaWPolowie, c.suma])).toEqual([
      ['ga_3', 'gc_a', 1, 40, -60],
      ['ga_2', 'gc_a', 2, 180, -70],
      ['ga_1', 'gc_c', 2, 190, -10],
    ])
  })

  it('liczba comebacków gracza w statystykach', () => {
    const { gracze } = policzStatystyki(gry)
    expect(Object.fromEntries(gracze.map((g) => [g.graczId, g.comebacki]))).toEqual({ gc_a: 2, gc_b: 0, gc_c: 1 })
  })
})

// „Gdy rozdawał”. Gracze fikcyjni, wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { gdyRozdawal } from './rozdawanie.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'

const GRY: OpisGry[] = [
  {
    // Przy stole A, B, C: A rozdaje w rundach 1 i 4, B w 2 i 5, C w 3 i 6
    id: 'ga_1', grupa: 'gr_1', data: '2024-01-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_c'], przyStole: true,
    rundy: [
      [-50, 40, 90], // rozdaje A: wygrywa A, najwięcej C
      [30, -50, 100], // rozdaje B: wygrywa B, najwięcej C
      [-50, 200, 20], // rozdaje C: wygrywa A, najwięcej B
      [40, -100, 85], // rozdaje A: wygrywa B (super win), najwięcej C
      [-50, 100, 100], // rozdaje B: wygrywa A, najwięcej B i C
      [20, 30, -50], // rozdaje C: wygrywa C, najwięcej B
    ],
  },
  // Przy stole B, A: rozdaje B – wygrywa B, najwięcej A
  { id: 'ga_2', grupa: 'gr_1', data: '2024-02-01', miejsce: 'lk_y', gracze: ['gc_b', 'gc_a'], przyStole: true, rundy: [[-100, 50]] },
  // Historia: rozdający nieznany – nie liczy się
  { id: 'ga_3', grupa: 'gr_1', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_d'], rundy: [[300, -50], [300, -50]] },
]

const gry = przygotujGry(zbudujDane(GRY))

describe('gdyRozdawal', () => {
  it('kto najczęściej wygrywa i ma najwięcej punktów; remis: wszyscy', () => {
    const wynik = gdyRozdawal(filtrujGry(gry, { lokalizacjaId: 'lk_x' }))
    expect(Object.fromEntries(wynik)).toEqual({
      gc_a: { rund: 2, wygrywa: { liczba: 1, graczIds: ['gc_a', 'gc_b'] }, najwiecejPunktow: { liczba: 2, graczIds: ['gc_c'] } },
      gc_b: { rund: 2, wygrywa: { liczba: 1, graczIds: ['gc_a', 'gc_b'] }, najwiecejPunktow: { liczba: 2, graczIds: ['gc_c'] } },
      gc_c: { rund: 2, wygrywa: { liczba: 1, graczIds: ['gc_a', 'gc_c'] }, najwiecejPunktow: { liczba: 2, graczIds: ['gc_b'] } },
    })
  })

  it('sumuje rundy ze wszystkich gier zbioru; gracz, który nie rozdawał, nie ma wpisu', () => {
    const wynik = gdyRozdawal(gry)
    // B: dochodzi ga_2 – wygrywa B (drugi raz), najwięcej A (raz, więc dalej prowadzi C)
    expect(wynik.get('gc_b')).toEqual({
      rund: 3,
      wygrywa: { liczba: 2, graczIds: ['gc_b'] },
      najwiecejPunktow: { liczba: 2, graczIds: ['gc_c'] },
    })
    expect(wynik.has('gc_d')).toBe(false)
  })
})

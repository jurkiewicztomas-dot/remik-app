// Forma z ostatnich N gier. Gracze fikcyjni, wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import { policzForme } from './forma.ts'
import { przygotujGry } from './zbiorGier.ts'

// Dwie gry 2024-03-01: ID celowo „na odwrót” – o kolejności decyduje `utworzono`, nie ID ani kolejność wpisu.
const gry = przygotujGry(
  zbudujDane([
    // Późniejsza tego dnia. A −50+30 = −20, B 30−50 = −20, C 90+10 = 100 → A 1., B 1., C 3.
    {
      id: 'ga_a', grupa: 'gr_1', data: '2024-03-01', miejsce: 'lk_x', godzina: 2,
      gracze: ['gc_a', 'gc_b', 'gc_c'], rundy: [[-50, 30, 90], [30, -50, 10]],
    },
    // Wcześniejsza tego dnia, bez Gracza C. A −50, B 40 → A 1., B 2.
    { id: 'ga_b', grupa: 'gr_1', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], rundy: [[-50, 40]] },
    // A −50+40 = −10, B 30−50 = −20, C 90+100 = 190 → B 1., A 2., C 3.
    {
      id: 'ga_1', grupa: 'gr_1', data: '2024-02-01', miejsce: 'lk_y',
      gracze: ['gc_a', 'gc_b', 'gc_c'], rundy: [[-50, 30, 90], [40, -50, 100]],
    },
    // Najstarsza – przy N = 3 poza oknem. Tylko w niej gra Gracz D.
    {
      id: 'ga_stara', grupa: 'gr_1', data: '2024-01-01', miejsce: 'lk_x',
      gracze: ['gc_a', 'gc_b', 'gc_c', 'gc_d'], rundy: [[300, -100, 10, 20]],
    },
  ]),
)

const poz = (pozycja: number, ostatnia = false) => ({ pozycja, ostatnia })

describe('policzForme – 3 ostatnie gry', () => {
  const forma = policzForme(gry)
  const gracz = (id: string) => forma.gracze.get(`gc_${id}`)!

  it('okno od najstarszej; gry tego samego dnia wg `utworzono`', () => {
    expect(forma.gry.map((g) => g.graId)).toEqual(['ga_1', 'ga_b', 'ga_a'])
  })

  it('pozycje, wygrane rundy i suma tylko z gier okna; remis „1, 1, 3”', () => {
    expect(gracz('a')).toEqual({
      graczId: 'gc_a',
      pozycje: [poz(2), poz(1), poz(1)],
      wygraneRundy: 3,
      suma: -80, // −10 − 50 − 20 (300 z najstarszej gry się nie liczy)
      gier: 3,
      sredniaPozycja: 4 / 3,
    })
    expect(gracz('b')).toMatchObject({
      pozycje: [poz(1), poz(2, true), poz(1)],
      wygraneRundy: 2,
      suma: 0, // −20 + 40 − 20
      sredniaPozycja: 4 / 3,
    })
  })

  it('nieobecny w jednej grze okna: null w tym miejscu', () => {
    expect(gracz('c')).toEqual({
      graczId: 'gc_c',
      pozycje: [poz(3, true), null, poz(3, true)],
      wygraneRundy: 0,
      suma: 290, // 190 + 100
      gier: 2,
      sredniaPozycja: 3,
    })
  })

  it('gracz zbioru nieobecny w całym oknie też jest na liście', () => {
    expect(gracz('d')).toEqual({
      graczId: 'gc_d',
      pozycje: [null, null, null],
      wygraneRundy: 0,
      suma: 0,
      gier: 0,
      sredniaPozycja: null,
    })
  })
})

describe('policzForme – rozmiar okna', () => {
  it('zbiór z mniej niż N grami: tyle pozycji, ile gier', () => {
    const forma = policzForme(gry.slice(0, 2)) // ga_stara, ga_1
    expect(forma.gry.map((g) => g.graId)).toEqual(['ga_stara', 'ga_1'])
    expect(forma.gracze.get('gc_a')!.pozycje).toEqual([poz(4, true), poz(2)])
  })

  it('inne N; przy jednej grze z pozycją nie ma średniej', () => {
    const forma = policzForme(gry, 1)
    expect(forma.gry.map((g) => g.graId)).toEqual(['ga_a'])
    expect(forma.gracze.get('gc_a')).toMatchObject({ pozycje: [poz(1)], gier: 1, sredniaPozycja: null })
  })

  it('pusty zbiór', () => {
    expect(policzForme([])).toEqual({ gry: [], gracze: new Map() })
  })
})

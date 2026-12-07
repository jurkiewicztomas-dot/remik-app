// Testy pass (ciekawostki 1–7) na fikcyjnych grach; oczekiwane wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { zestawienieOgolne } from './ogolne.ts'
import { policzStatystyki } from './silnik.ts'
import type { RodzajPassy } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

// ga_1: A: win, win, wyjście → suma −60; B: 40, 40, 300 → 380. A 1., B 2. (ostatni)
// ga_2: bez A (B i C): B wygrywa raz → B 1., C 2.
// ga_3: A: win, 100 → 50; B: 20, −50 → −30. B 1., A 2.
// ga_4: A: win → −50; B: 20. A 1., B 2.
const GRY = [
  gra('ga_1', '2024-01-10', ['a', 'b'], [[-50, 40], [-50, 40], [40, 300]]),
  gra('ga_2', '2024-02-10', ['b', 'c'], [[-100, 90]]),
  gra('ga_3', '2024-03-10', ['a', 'b'], [[-50, 20], [100, -50]]),
  gra('ga_4', '2024-04-10', ['a', 'b'], [[-50, 20]]),
]

const policz = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  const statystyki = policzStatystyki(przygotujGry(dane))
  const passa = (gracz: string, rodzaj: RodzajPassy) => statystyki.gracze.find((g) => g.graczId === `gc_${gracz}`)!.passy[rodzaj]
  return { dane, statystyki, passa }
}

describe('passy rund', () => {
  const { passa } = policz(GRY)

  it('liczone chronologicznie, przez granice gier', () => {
    // B bez wygranej w ga_1, potem wygrana w ga_2 i dopiero druga runda ga_3
    expect(passa('b', 'wyjscie')).toEqual({ dlugosc: 2, od: '2024-01-10', do: '2024-01-10' })
    expect(passa('b', 'wygrane')).toEqual({ dlugosc: 1, od: '2024-03-10', do: '2024-03-10' })
  })

  it('remis długości: najnowsza passa', () => {
    // A: win, win (ga_1) i później pojedyncze; wyjście tylko raz
    expect(passa('a', 'wygrane')).toEqual({ dlugosc: 2, od: '2024-01-10', do: '2024-01-10' })
    expect(passa('a', 'wyjscie')).toEqual({ dlugosc: 1, od: '2024-01-10', do: '2024-01-10' })
  })

  it('passa przechodzi z gry do gry', () => {
    const dwie = policz([
      gra('ga_1', '2024-01-10', ['a', 'b'], [[40, -50], [-50, 40]]),
      gra('ga_2', '2024-02-10', ['a', 'b'], [[-100, 40], [40, -50]]),
    ])
    expect(dwie.passa('a', 'wygrane')).toEqual({ dlugosc: 2, od: '2024-01-10', do: '2024-02-10' })
  })

  it('nigdy nie było takiej rundy: null', () => {
    expect(passa('c', 'wygrane')).toBeNull()
  })
})

describe('passy pozycji', () => {
  const { passa } = policz(GRY)

  it('gra bez gracza nie przerywa passy', () => {
    // A: 1. (ga_1), 2. (ga_3), 1. (ga_4); w ga_2 nie grał
    expect(passa('a', 'pierwsza')).toEqual({ dlugosc: 1, od: '2024-04-10', do: '2024-04-10' })
    // B: 2. (ga_1), 1. (ga_2), 1. (ga_3), 2. (ga_4)
    expect(passa('b', 'pierwsza')).toEqual({ dlugosc: 2, od: '2024-02-10', do: '2024-03-10' })
    const przerwa = policz([
      gra('ga_1', '2024-01-10', ['a', 'b'], [[-50, 40]]),
      gra('ga_2', '2024-02-10', ['b', 'c'], [[-50, 40]]),
      gra('ga_3', '2024-03-10', ['a', 'b'], [[-50, 40]]),
    ])
    expect(przerwa.passa('a', 'pierwsza')).toEqual({ dlugosc: 2, od: '2024-01-10', do: '2024-03-10' })
  })

  it('ostatnia pozycja: najwyższa suma w grze', () => {
    expect(passa('b', 'ostatnia')).toEqual({ dlugosc: 1, od: '2024-04-10', do: '2024-04-10' })
    expect(passa('b', 'trzecia')).toBeNull()
  })

  it('kolejność gier na wejściu nie ma znaczenia', () => {
    const { dane } = policz(GRY)
    const odwrotnie = policzStatystyki([...przygotujGry(dane)].reverse())
    expect(odwrotnie.gracze.find((g) => g.graczId === 'gc_b')!.passy.pierwsza).toEqual(passa('b', 'pierwsza'))
  })
})

describe('passy w OGÓLNE', () => {
  const { dane, statystyki } = policz(GRY)
  const passy = zestawienieOgolne(statystyki, dane).passy
  const wiersz = (klucz: RodzajPassy) => passy.find((p) => p.klucz === klucz)!

  it('najdłuższa passa z graczem i okresem', () => {
    expect(wiersz('pierwsza').dlugosc).toBe('2')
    expect(wiersz('pierwsza').posiadacze.lista).toEqual([
      { graczId: 'gc_b', imie: 'Gracz B', okres: '10.02.2024 – 10.03.2024' },
    ])
  })

  it('remis: wszyscy, od najnowszej passy', () => {
    // 2. pozycja: A (ga_3), B (ga_4), C (ga_2) – po 1 grze
    expect(wiersz('druga').posiadacze.lista.map((p) => p.imie)).toEqual(['Gracz B', 'Gracz A', 'Gracz C'])
  })

  it('nikt nie miał: „—”', () => {
    expect([wiersz('trzecia').dlugosc, wiersz('trzecia').posiadacze.lista]).toEqual(['—', []])
  })
})

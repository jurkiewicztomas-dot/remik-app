// Testy rekordów jednej gry (ciekawostki 8–10 i 19–21) na fikcyjnych grach; wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { zestawienieOgolne } from './ogolne.ts'
import type { RekordJednejGry } from './ogolne.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

const ogolne = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  const rekordy = zestawienieOgolne(policzStatystyki(przygotujGry(dane)), dane).rekordyGry
  return (klucz: RekordJednejGry['klucz']) => rekordy.find((r) => r.klucz === klucz)!
}
const kto = (r: RekordJednejGry) => r.wpisy.lista.map((w) => w.kto)

// ga_1 (5 rund): A: 4 × win i 100 → suma −100, wygrane 80%, bez wyjścia 20%
//                B: 40, 40, 40, 40, −50 → 110, wygrane 20%, wyjście 80%
//                C: 90, 90, 90, 90, 90 → 450, bez wyjścia 100%
// ga_2 (1 runda, za krótka na %): A −100, B 20, C 30 → sumy −100, 20, 30
const GRY = [
  gra('ga_1', '2024-01-10', ['a', 'b', 'c'], [[-50, 40, 90], [-50, 40, 90], [-50, 40, 90], [-50, 40, 90], [100, -50, 90]]),
  gra('ga_2', '2024-02-10', ['a', 'b', 'c'], [[-100, 20, 30]]),
]

describe('największy % rund w jednej grze', () => {
  const r = ogolne(GRY)

  it('tylko gry od 5 rund: 100% z jednorundowej gry się nie liczy', () => {
    expect([r('wygrane').wartosc, kto(r('wygrane'))]).toEqual(['80,0%', ['Gracz A']])
    expect([r('wyjscie').wartosc, kto(r('wyjscie'))]).toEqual(['80,0%', ['Gracz B']])
    expect([r('bez_wyjscia').wartosc, kto(r('bez_wyjscia'))]).toEqual(['100,0%', ['Gracz C']])
  })

  it('opis: data, miejsce, rundy i pozycja w grze', () => {
    expect(r('bez_wyjscia').wpisy.lista[0].opis).toBe('10.01.2024 · Miejsce X · rund: 5 · pozycja: 3.')
  })

  it('remis: każdy gracz raz, z najnowszą grą', () => {
    const wygrywa = (id: string, data: string, gracze: string[]) => gra(id, data, gracze, Array(5).fill([-50, 40]))
    const rekord = ogolne([
      wygrywa('ga_1', '2024-01-01', ['a', 'b']),
      wygrywa('ga_2', '2024-02-01', ['c', 'b']),
      wygrywa('ga_3', '2024-03-01', ['a', 'b']),
    ])('wygrane')
    expect(rekord.wpisy.lista.map((w) => [w.kto, w.opis.slice(0, 10)])).toEqual([
      ['Gracz A', '01.03.2024'],
      ['Gracz C', '01.02.2024'],
    ])
  })

  it('same krótkie gry: „—” i nikt', () => {
    const rekord = ogolne([GRY[1]])('wygrane')
    expect([rekord.wartosc, rekord.wpisy.lista]).toEqual(['—', []])
  })
})

describe('najdłuższa i najkrótsza gra (w rundach)', () => {
  const dlugosc = (gry: OpisGry[]) => policzStatystyki(przygotujGry(zbudujDane(gry))).rekordyGier.dlugosc
  const rund = (id: string, data: string, ile: number) => gra(id, data, ['a', 'b'], Array(ile).fill([-50, 40]))

  it('liczba rund, gracze od najniższej sumy', () => {
    const { najdluzsza, najkrotsza } = dlugosc(GRY)
    expect(najdluzsza.map((g) => [g.graId, g.rundGry])).toEqual([['ga_1', 5]])
    expect(najkrotsza.map((g) => [g.graId, g.rundGry])).toEqual([['ga_2', 1]])
    expect(najkrotsza[0].gracze.map((g) => [g.graczId, g.suma])).toEqual([['gc_a', -100], ['gc_b', 20], ['gc_c', 30]])
  })

  it('remis: wszystkie gry od najnowszej; gra bez rund się nie liczy', () => {
    const { najdluzsza, najkrotsza } = dlugosc([
      rund('ga_1', '2024-01-01', 2),
      rund('ga_2', '2024-02-01', 3),
      rund('ga_3', '2024-03-01', 2),
      rund('ga_4', '2024-04-01', 0),
    ])
    expect(najdluzsza.map((g) => g.graId)).toEqual(['ga_2'])
    expect(najkrotsza.map((g) => g.graId)).toEqual(['ga_3', 'ga_1'])
  })
})

describe('różnice punktów w grze', () => {
  const r = ogolne(GRY)

  it('największa: najwyższa suma minus najniższa', () => {
    // ga_1: 450 − (−100) = 550; ga_2: 130
    expect([r('najwieksza').wartosc, kto(r('najwieksza'))]).toEqual(['550', ['Gracz A (−100) · Gracz C (450)']])
  })

  it('najmniejsza między dwoma graczami: dowolna para, bez minimum rund', () => {
    // ga_2: 30 − 20 = 10
    expect([r('najmniejsza_para').wartosc, kto(r('najmniejsza_para'))]).toEqual(['10', ['Gracz B (20) · Gracz C (30)']])
  })

  it('najmniejsza między pierwszym a ostatnim', () => {
    expect([r('najmniejsza_calej_gry').wartosc, kto(r('najmniejsza_calej_gry'))]).toEqual([
      '130',
      ['Gracz A (−100) · Gracz C (30)'],
    ])
  })

  it('kilka par z tą samą różnicą w grze: para z lepszymi pozycjami', () => {
    const para = ogolne([gra('ga_1', '2024-01-01', ['a', 'b', 'c'], [[20, 30, 40]])])('najmniejsza_para')
    expect(kto(para)).toEqual(['Gracz A (20) · Gracz B (30)'])
  })

  it('remis między grami: od najnowszej, więcej niż trzy → „+N”', () => {
    const rowna = (id: string, data: string) => gra(id, data, ['a', 'b'], [[20, 50]])
    const rekord = ogolne(['01', '02', '03', '04'].map((m) => rowna(`ga_${m}`, `2024-${m}-01`)))('najwieksza')
    expect(rekord.wpisy.lista.map((w) => w.opis.slice(0, 10))).toEqual(['01.04.2024', '01.03.2024', '01.02.2024'])
    expect(rekord.wpisy.reszta).toBe(1)
  })

  it('gra z jednym graczem z rundami nie ma różnicy', () => {
    const rekord = ogolne([gra('ga_1', '2024-01-01', ['a', 'b'], [[20, null]])])('najwieksza')
    expect([rekord.wartosc, rekord.wpisy.lista]).toEqual(['—', []])
  })
})

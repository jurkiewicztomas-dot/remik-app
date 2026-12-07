// Testy zakładki OGÓLNE na fikcyjnych grach; oczekiwane wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { zestawienieOgolne } from './ogolne.ts'
import type { Strona } from './ogolne.ts'
import type { KluczStatystyki } from './opisy.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const ogolne = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  return zestawienieOgolne(policzStatystyki(przygotujGry(dane)), dane)
}

const gra = (id: string, data: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

// Po 10 rund (próg 2):
// A: −100, −100, 40×7, 300 → 2 super win, 0 win, 7 wyjść (śr. 40), 1 bez wyjścia (śr. 300)
// B: −50, 20×8, 300        → 0 super win, 1 win, 8 wyjść (śr. 20), 1 bez wyjścia (śr. 300)
// C: 1 runda (poniżej progu), −100: nie bierze udziału w „najwięcej / najmniej”
const o = ogolne([
  gra('ga_1', '2024-06-01', ['a', 'b'], [[-100, 20], [-100, 20], [40, -50], [40, 20], [300, 20]]),
  gra('ga_2', '2024-07-01', ['a', 'b'], [[40, 300], [40, 20], [40, 20], [40, 20], [40, 20]]),
  gra('ga_3', '2024-05-01', ['c', 'd'], [[-100, null]]),
])
const wiersz = (klucz: KluczStatystyki) => o.skrajnosci.find((w) => w.klucz === klucz)!
const imiona = (s: Strona | null) => s!.lista.map((p) => [p.imie, p.tekst, p.liczba])

describe('rekordy', () => {
  it('remis: wszyscy, od najnowszego wyniku', () => {
    const [runda] = o.rekordy
    expect(runda.punkty).toBe('300')
    expect(runda.posiadacze.lista.map((p) => [p.imie, p.data, p.rundGry])).toEqual([
      ['Gracz B', '01.07.2024', null],
      ['Gracz A', '01.06.2024', null],
    ])
  })

  it('rekordy gry: suma, liczba rund; bez progu porównań', () => {
    const [, max, min] = o.rekordy
    // A w ga_1: −100 −100 40 40 300 = 180; w ga_2: 200. B: 30 i 380
    expect([max.punkty, max.posiadacze.lista.map((p) => [p.imie, p.rundGry])]).toEqual(['380', [['Gracz B', 5]]])
    // C ma jedną rundę (poniżej progu), a rekord i tak się liczy; D bez rund nie ma wyniku
    expect([min.punkty, min.posiadacze.lista.map((p) => [p.imie, p.miejsce])]).toEqual([
      '−100',
      [['Gracz C', 'Miejsce X']],
    ])
  })

  it('gracz z rekordem kilka razy jest raz; więcej niż trzech → „+N”', () => {
    const [runda] = ogolne([
      gra('ga_1', '2024-06-01', ['a', 'b', 'c', 'd', 'e'], [[300, 300, 300, 300, 300], [300, 40, 40, 40, 40]]),
      gra('ga_2', '2024-07-01', ['a', 'b'], [[300, 40]]),
    ]).rekordy
    expect(runda.posiadacze.lista.map((p) => [p.imie, p.data])).toEqual([
      ['Gracz A', '01.07.2024'],
      ['Gracz B', '01.06.2024'],
      ['Gracz C', '01.06.2024'],
    ])
    expect(runda.posiadacze.reszta).toBe(2)
  })

  it('zbiór bez rund: „—” i nikt', () => {
    const pusty = ogolne([gra('ga_1', '2024-06-01', ['a', 'b'], [])])
    expect(pusty.rekordy.map((r) => [r.punkty, r.posiadacze.lista.length])).toEqual(Array(3).fill(['—', 0]))
    expect(pusty.skrajnosci.every((w) => w.najwiecej === null && w.najmniej === null)).toBe(true)
  })
})

describe('najwięcej / najmniej', () => {
  it('wiersze w ustalonej kolejności', () => {
    expect(o.skrajnosci.map((w) => w.klucz)).toEqual([
      'wygrane', 'super_win', 'win', 'bez_wyjscia', 'srednia_bez_wyjscia', 'wyjscie', 'srednia_wyjscie', 'joker_procent',
    ])
  })

  it('więcej lepiej: gracz poniżej progu pominięty, mimo 100% wygranych', () => {
    const w = wiersz('wygrane')
    expect(imiona(w.najwiecej)).toEqual([['Gracz A', '20,0%', '2']])
    expect(imiona(w.najmniej)).toEqual([['Gracz B', '10,0%', '1']])
    expect([w.najwiecej!.wyroznienie, w.najmniej!.wyroznienie]).toEqual(['najlepszy', 'najgorszy'])
  })

  it('mniej lepiej: kolory odwrotnie', () => {
    const w = wiersz('srednia_wyjscie')
    expect(imiona(w.najwiecej)).toEqual([['Gracz A', '40,0', undefined]])
    expect(imiona(w.najmniej)).toEqual([['Gracz B', '20,0', undefined]])
    expect([w.najwiecej!.wyroznienie, w.najmniej!.wyroznienie]).toEqual(['najgorszy', 'najlepszy'])
  })

  it('neutralne bez kolorów', () => {
    const w = wiersz('wyjscie')
    expect(imiona(w.najwiecej)).toEqual([['Gracz B', '80,0%', '8']])
    expect([w.najwiecej!.wyroznienie, w.najmniej!.wyroznienie]).toEqual([undefined, undefined])
  })

  it('wszyscy równi: po obu stronach ci sami, bez kolorów', () => {
    const w = wiersz('bez_wyjscia')
    expect(imiona(w.najwiecej)).toEqual([['Gracz A', '10,0%', '1'], ['Gracz B', '10,0%', '1']])
    expect(imiona(w.najmniej)).toEqual(imiona(w.najwiecej))
    expect(w.najwiecej!.wyroznienie).toBeUndefined()
  })

  it('Joker w grach z historii: brak danych', () => {
    expect([wiersz('joker_procent').najwiecej, wiersz('joker_procent').najmniej]).toEqual([null, null])
  })

  it('Joker: % wylosowań i „wylosował / losował”', () => {
    // 2 graczy przy stole: w rundzie 1 rozdaje A, losuje B; w rundzie 2 losuje A; dalej na zmianę
    const w = ogolne([
      { ...gra('ga_1', '2024-06-01', ['a', 'b'], Array(4).fill([-50, 40])), przyStole: true, joker: [true, false, false, false] },
    ]).skrajnosci.find((x) => x.klucz === 'joker_procent')!
    expect(imiona(w.najwiecej)).toEqual([['Gracz B', '50,0%', '1 / 2']])
    expect(imiona(w.najmniej)).toEqual([['Gracz A', '0,0%', '0 / 2']])
  })
})

describe('długość gry i comebacki (4h-2)', () => {
  it('najdłuższa: remis od najnowszej; najkrótsza; opis bez liczby rund', () => {
    expect(o.dlugosc.map((r) => [r.klucz, r.wartosc])).toEqual([['najdluzsza', '5'], ['najkrotsza', '1']])
    expect(o.dlugosc[0].wpisy.lista.map((w) => w.opis)).toEqual(['01.07.2024 · Miejsce X', '01.06.2024 · Miejsce X'])
    expect(o.dlugosc[1].wpisy.lista.map((w) => w.kto)).toEqual(['Gracz C (−100)'])
  })

  it('comeback: gracz, gra i sumy w połowie oraz na koniec', () => {
    // ga_1, po 2. rundzie: A −200, B 40 (ostatni); na koniec B 30, A 180
    expect(o.comebacki).toEqual([
      { id: 'ga_1:gc_b', kto: 'Gracz B', opis: '01.06.2024 · Miejsce X · rund: 5 · po 2. rundzie: 40, na koniec: 30' },
    ])
  })
})

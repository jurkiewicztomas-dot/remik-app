import { describe, expect, it } from 'vitest'
import { rankingPartyjki, tekstGry, tekstPartyjki } from './udostepnij.ts'
import type { PozycjaListyGier } from './listaGier.ts'
import type { StatystykiGracza } from './statystyki/silnik.ts'

const gracz = (graczId: string, suma: number, sredniaNaRunde: number | null) =>
  ({ graczId, suma, sredniaNaRunde }) as StatystykiGracza
const imiona = new Map([['a', 'Ewa'], ['b', 'Franek'], ['c', 'Gosia'], ['d', 'Hubert']])
const gra = (data: string, wyniki: [string, number, number][], lokalizacja: string | null = null): PozycjaListyGier => ({
  graId: `ga_${data}`, data, grupa: 'Partyjka Wakacje', lokalizacja, rund: 2, status: 'zakonczona', przyStole: [],
  wyniki: wyniki.map(([imie, suma, miejsce]) => ({ graczId: imie, imie, suma, miejsce })),
})

describe('rankingPartyjki', () => {
  it('średnia na rundę rosnąco, remis „1, 1, 3”, brak rund na końcu', () => {
    const r = rankingPartyjki([gracz('a', -50, -25), gracz('b', 40, 20), gracz('c', 40, 20), gracz('d', 0, null)], imiona)
    expect(r.map((w) => [w.imie, w.pozycja])).toEqual([['Ewa', 1], ['Franek', 2], ['Gosia', 2], ['Hubert', 4]])
  })

  it('remis w średniej: ta sama pozycja, potem kolejna z przeskokiem', () => {
    const r = rankingPartyjki([gracz('a', 10, 5), gracz('b', 10, 5), gracz('c', 30, 15)], imiona)
    expect(r.map((w) => w.pozycja)).toEqual([1, 1, 3])
  })
})

describe('tekstGry', () => {
  it('nazwa, data, miejsce i wyniki z minusem „−”', () => {
    expect(tekstGry('Partyjka Wakacje', gra('2026-12-16', [['Ewa', -50, 1], ['Franek', 20, 2]], 'Dom Testowy'))).toBe(
      'Partyjka Wakacje – gra z 16.12.2026\nMiejsce: Dom Testowy\n1. Ewa −50\n2. Franek 20',
    )
  })

  it('bez miejsca – bez linii „Miejsce”', () => {
    expect(tekstGry('P', gra('2026-12-16', [['Ewa', 1, 1]]))).toBe('P – gra z 16.12.2026\n1. Ewa 1')
  })
})

describe('tekstPartyjki', () => {
  const ranking = rankingPartyjki([gracz('a', -50, -25), gracz('b', 40, 20)], imiona)
  const gry = [gra('2026-12-16', [['Ewa', -50, 1], ['Franek', 20, 2]]), gra('2026-12-17', [['Franek', 20, 1], ['Ewa', 30, 2]])]

  it('nagłówek, ranking łączny i wyniki kolejnych gier', () => {
    expect(tekstPartyjki({ nazwa: 'Partyjka Wakacje', opis: '2 gry · 4 rundy · 16.12.2026 – 17.12.2026', miejsce: null, ranking, gry })).toBe(
      [
        'Partyjka Wakacje',
        '2 gry · 4 rundy · 16.12.2026 – 17.12.2026',
        '',
        'Ranking łączny (średnia na rundę)',
        '1. Ewa – suma −50, średnia −25,0',
        '2. Franek – suma 40, średnia 20,0',
        '',
        'Gra 1 (16.12.2026)',
        '1. Ewa −50',
        '2. Franek 20',
        '',
        'Gra 2 (17.12.2026)',
        '1. Franek 20',
        '2. Ewa 30',
      ].join('\n'),
    )
  })

  it('filtr miejsca jest w nagłówku; gracz bez rund ma średnią „—”', () => {
    const t = tekstPartyjki({ nazwa: 'P', opis: 'opis', miejsce: 'Plaża', ranking: rankingPartyjki([gracz('d', 0, null)], imiona), gry: [] })
    expect(t).toContain('Miejsce: Plaża')
    expect(t).toContain('1. Hubert – suma 0, średnia —')
  })
})

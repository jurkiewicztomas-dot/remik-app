import { describe, expect, it } from 'vitest'
import { listaGier } from './listaGier.ts'
import type { DaneRemika, RundaWynik, StatusRundy } from './typy.ts'

// Fikcyjne dane: dwie grupy, trzech graczy, jedno miejsce.
const czas = (data: string) => ({ utworzono: `${data}T12:00:00.000Z`, zmieniono: `${data}T12:00:00.000Z`, usunieto: false })
const wynik = (graId: string, nrRundy: number, graczId: string, punkty: number, status: StatusRundy): RundaWynik => ({
  id: `${graId}:${nrRundy}:${graczId}`, graId, nrRundy, graczId, punkty, status, rozdawal: null, joker: null, ...czas('2024-01-01'),
})

const dane: DaneRemika = {
  grupy: [
    { id: 'gr_a', nazwa: 'Paczka A', progi: { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }, ...czas('2024-01-01') },
    { id: 'gr_b', nazwa: 'Paczka B', progi: { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }, ...czas('2024-01-01') },
  ],
  gracze: [
    { id: 'gc_ala', imie: 'Ala', ...czas('2024-01-01') },
    { id: 'gc_bartek', imie: 'Bartek', ...czas('2024-01-01') },
    { id: 'gc_celina', imie: 'Celina', ...czas('2024-01-01') },
  ],
  grupaGracze: [],
  lokalizacje: [{ id: 'lk_k', nazwa: 'Kawiarnia Testowa', ...czas('2024-01-01') }],
  gry: [
    { id: 'ga_1', grupaId: 'gr_a', data: '2024-01-01', lokalizacjaId: 'lk_k', status: 'zakonczona', ...czas('2024-01-01') },
    { id: 'ga_2', grupaId: 'gr_b', data: '2024-02-01', lokalizacjaId: null, status: 'zakonczona', ...czas('2024-02-01') },
    { id: 'ga_3', grupaId: 'gr_a', data: '2024-02-01', lokalizacjaId: null, status: 'w_toku', utworzono: '2024-02-01T20:00:00.000Z', zmieniono: '2024-02-01T20:00:00.000Z', usunieto: false },
  ],
  graGracze: [
    { id: 'ga_1:gc_ala', graId: 'ga_1', graczId: 'gc_ala', miejscePrzyStole: null, ...czas('2024-01-01') },
    { id: 'ga_1:gc_bartek', graId: 'ga_1', graczId: 'gc_bartek', miejscePrzyStole: null, ...czas('2024-01-01') },
    { id: 'ga_1:gc_celina', graId: 'ga_1', graczId: 'gc_celina', miejscePrzyStole: null, ...czas('2024-01-01') },
    { id: 'ga_3:gc_ala', graId: 'ga_3', graczId: 'gc_ala', miejscePrzyStole: 1, ...czas('2024-02-01') },
  ],
  rundyWyniki: [
    wynik('ga_1', 1, 'gc_ala', 100, 'bez_wyjscia'),
    wynik('ga_1', 1, 'gc_bartek', -50, 'win'),
    wynik('ga_1', 1, 'gc_celina', 100, 'bez_wyjscia'),
    wynik('ga_1', 2, 'gc_ala', -100, 'super_win'),
    wynik('ga_1', 2, 'gc_bartek', 20, 'wyjscie'),
    wynik('ga_1', 2, 'gc_celina', 30, 'wyjscie'),
  ],
}

describe('listaGier', () => {
  it('sortuje od najnowszej; ten sam dzień wg utworzono', () => {
    expect(listaGier(dane, null).map((g) => g.graId)).toEqual(['ga_3', 'ga_2', 'ga_1'])
  })

  it('filtruje po grupie', () => {
    expect(listaGier(dane, 'gr_b').map((g) => g.graId)).toEqual(['ga_2'])
  })

  it('liczy sumy, miejsca (1, 2, 3) i rundy z wyników', () => {
    const gra = listaGier(dane, 'gr_a').find((g) => g.graId === 'ga_1')!
    expect(gra.rund).toBe(2)
    expect(gra.grupa).toBe('Paczka A')
    expect(gra.lokalizacja).toBe('Kawiarnia Testowa')
    expect(gra.wyniki.map((w) => [w.imie, w.suma, w.miejsce])).toEqual([
      ['Bartek', -30, 1],
      ['Ala', 0, 2],
      ['Celina', 130, 3],
    ])
  })

  it('gracz ze składu bez rund ma sumę 0', () => {
    const gra = listaGier(dane, null).find((g) => g.graId === 'ga_3')!
    expect(gra.wyniki).toEqual([{ graczId: 'gc_ala', imie: 'Ala', suma: 0, miejsce: 1 }])
  })

  it('podaje status gry i kolejność przy stole (pustą, gdy nieznana)', () => {
    const lista = listaGier(dane, null)
    const g3 = lista.find((g) => g.graId === 'ga_3')!
    expect([g3.status, g3.przyStole]).toEqual(['w_toku', ['Ala']])
    const g1 = lista.find((g) => g.graId === 'ga_1')!
    expect([g1.status, g1.przyStole]).toEqual(['zakonczona', []])
  })

  it('kolejność przy stole wg miejsc, nie wg kolejności zapisu', () => {
    const z = {
      ...dane,
      graGracze: [
        ...dane.graGracze.filter((x) => x.graId !== 'ga_3'),
        { id: 'ga_3:gc_celina', graId: 'ga_3', graczId: 'gc_celina', miejscePrzyStole: 1, ...czas('2024-02-01') },
        { id: 'ga_3:gc_ala', graId: 'ga_3', graczId: 'gc_ala', miejscePrzyStole: 3, ...czas('2024-02-01') },
        { id: 'ga_3:gc_bartek', graId: 'ga_3', graczId: 'gc_bartek', miejscePrzyStole: 2, ...czas('2024-02-01') },
      ],
    }
    expect(listaGier(z, null).find((g) => g.graId === 'ga_3')!.przyStole).toEqual(['Celina', 'Bartek', 'Ala'])
  })
})

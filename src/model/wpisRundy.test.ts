import { describe, expect, it } from 'vitest'
import { losujacyRundy, ocenRunde, parsujPunkty, rozdajacyRundy, widokGry, zbudujRunde } from './wpisRundy.ts'
import type { DaneRemika, RundaWynik } from './typy.ts'

// Fikcyjne dane: gra w toku z 3 graczami (Celina przy stole pierwsza), jedna gra historyczna
const czas = { utworzono: '2024-01-01T12:00:00.000Z', zmieniono: '2024-01-01T12:00:00.000Z', usunieto: false }
const progi = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }
const wynik = (nr: number, graczId: string, punkty: number, status: RundaWynik['status']): RundaWynik => ({
  id: `ga_1:${nr}:${graczId}`, graId: 'ga_1', nrRundy: nr, graczId, punkty, status, rozdawal: null, joker: null, ...czas,
})

const dane: DaneRemika = {
  grupy: [{ id: 'gr_a', nazwa: 'Paczka A', progi, ...czas }],
  gracze: [
    { id: 'gc_ala', imie: 'Ala', ...czas },
    { id: 'gc_bartek', imie: 'Bartek', ...czas },
    { id: 'gc_celina', imie: 'Celina', ...czas },
  ],
  grupaGracze: [],
  lokalizacje: [{ id: 'lk_k', nazwa: 'Kawiarnia Testowa', ...czas }],
  gry: [
    { id: 'ga_1', grupaId: 'gr_a', data: '2024-05-01', lokalizacjaId: 'lk_k', status: 'w_toku', ...czas },
    { id: 'ga_h', grupaId: 'gr_a', data: '2023-05-01', lokalizacjaId: null, status: 'zakonczona', ...czas },
  ],
  graGracze: [
    { id: 'ga_1:gc_ala', graId: 'ga_1', graczId: 'gc_ala', miejscePrzyStole: 2, ...czas },
    { id: 'ga_1:gc_bartek', graId: 'ga_1', graczId: 'gc_bartek', miejscePrzyStole: 3, ...czas },
    { id: 'ga_1:gc_celina', graId: 'ga_1', graczId: 'gc_celina', miejscePrzyStole: 1, ...czas },
    { id: 'ga_h:gc_ala', graId: 'ga_h', graczId: 'gc_ala', miejscePrzyStole: null, ...czas },
  ],
  rundyWyniki: [],
}
const zRundami: DaneRemika = {
  ...dane,
  rundyWyniki: [
    wynik(1, 'gc_ala', 10, 'wyjscie'), wynik(1, 'gc_bartek', -50, 'win'), wynik(1, 'gc_celina', 100, 'bez_wyjscia'),
    wynik(2, 'gc_ala', -100, 'super_win'), wynik(2, 'gc_bartek', 20, 'wyjscie'), wynik(2, 'gc_celina', 30, 'wyjscie'),
  ],
}
const teksty = (a: string, b: string, c: string) => ({ gc_ala: a, gc_bartek: b, gc_celina: c })
const widok = (d = dane) => {
  const w = widokGry(d, 'ga_1')
  if ('blad' in w) throw new Error(w.blad)
  return w
}

describe('rozdajacyRundy', () => {
  it('miejsce ((n − 1) mod liczba graczy) + 1', () => {
    const k = ['a', 'b', 'c']
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => rozdajacyRundy(k, n))).toEqual(['a', 'b', 'c', 'a', 'b', 'c', 'a'])
  })
})

describe('losujacyRundy', () => {
  it('losuje gracz przed rozdającym; gdy rozdaje miejsce 1 – ostatni', () => {
    const k = ['a', 'b', 'c', 'd']
    // rozdają: a, b, c, d, a, b → losują: d, a, b, c, d, a
    expect([1, 2, 3, 4, 5, 6].map((n) => losujacyRundy(k, n))).toEqual(['d', 'a', 'b', 'c', 'd', 'a'])
  })
  it('dwóch graczy: losuje ten, który nie rozdaje', () => {
    expect([1, 2, 3].map((n) => losujacyRundy(['a', 'b'], n))).toEqual(['b', 'a', 'b'])
  })
})

describe('widokGry', () => {
  it('nowa gra: kolejność przy stole, runda 1, rozdaje pierwszy, sumy 0', () => {
    const w = widok()
    expect(w.gracze.map((g) => g.imie)).toEqual(['Celina', 'Ala', 'Bartek'])
    expect(w.nastepnaRunda).toBe(1)
    expect(w.rozdajacyId).toBe('gc_celina')
    expect(w.losujacyId).toBe('gc_bartek') // przed miejscem 1 siedzi ostatni
    expect(w.gracze.map((g) => g.suma)).toEqual([0, 0, 0])
    expect(w.rundy).toEqual([])
    expect([w.grupa, w.lokalizacja]).toEqual(['Paczka A', 'Kawiarnia Testowa'])
  })

  it('po dwóch rundach: sumy, miejsca, rozdający i przebieg rund', () => {
    const w = widok(zRundami)
    expect(w.nastepnaRunda).toBe(3)
    expect(w.rozdajacyId).toBe('gc_bartek') // runda 3 → miejsce 3
    expect(w.gracze.map((g) => [g.imie, g.suma, g.miejsce])).toEqual([
      ['Celina', 130, 3],
      ['Ala', -90, 1],
      ['Bartek', -30, 2],
    ])
    expect(w.rundy.map((r) => [r.nr, r.rozdajacyId, r.losujacyId])).toEqual([
      [1, 'gc_celina', 'gc_bartek'],
      [2, 'gc_ala', 'gc_celina'],
    ])
    expect(w.losujacyId).toBe('gc_ala') // runda 3: rozdaje Bartek (miejsce 3), losuje Ala (miejsce 2)
    expect(w.rundy[1].punkty).toEqual({ gc_ala: -100, gc_bartek: 20, gc_celina: 30 })
  })

  it('liczy, ile razy gracz zakończył rundę każdym sposobem', () => {
    const w = widok(zRundami)
    const zakonczenia = Object.fromEntries(w.gracze.map((g) => [g.imie, g.zakonczenia]))
    expect(zakonczenia).toEqual({
      Ala: { super_win: 1, win: 0, wyjscie: 1, bez_wyjscia: 0 },
      Bartek: { super_win: 0, win: 1, wyjscie: 1, bez_wyjscia: 0 },
      Celina: { super_win: 0, win: 0, wyjscie: 1, bez_wyjscia: 1 },
    })
    // gra bez rund: same zera
    expect(widok().gracze.every((g) => Object.values(g.zakonczenia).every((n) => n === 0))).toBe(true)
  })

  it('Joker rundy = pole `joker` losującego; null = nieznane (runda sprzed 0.8.0)', () => {
    const z = {
      ...dane,
      rundyWyniki: [
        { ...wynik(1, 'gc_ala', 10, 'wyjscie'), joker: false },
        { ...wynik(1, 'gc_bartek', -50, 'win'), joker: true }, // losował w rundzie 1
        { ...wynik(1, 'gc_celina', 100, 'bez_wyjscia'), joker: false },
        { ...wynik(2, 'gc_ala', -50, 'win'), joker: false },
        { ...wynik(2, 'gc_bartek', 10, 'wyjscie'), joker: false },
        { ...wynik(2, 'gc_celina', 10, 'wyjscie'), joker: false }, // losowała w rundzie 2, bez Jokera
        wynik(3, 'gc_ala', -50, 'win'), wynik(3, 'gc_bartek', 10, 'wyjscie'), wynik(3, 'gc_celina', 10, 'wyjscie'),
      ],
    }
    expect(widok(z).rundy.map((r) => r.joker)).toEqual([true, false, null])
  })

  it('następna runda = największy numer + 1 (nawet gdy w danych jest luka)', () => {
    const z = { ...dane, rundyWyniki: [wynik(1, 'gc_ala', -50, 'win'), wynik(4, 'gc_ala', -50, 'win')] }
    expect(widok(z).nastepnaRunda).toBe(5)
  })

  it('błędy: brak gry, brak grupy, historia bez kolejności przy stole', () => {
    expect(widokGry(dane, 'ga_x')).toEqual({ blad: 'Nie znaleziono tej gry.' })
    expect(widokGry({ ...dane, grupy: [] }, 'ga_1')).toMatchObject({ blad: expect.stringMatching(/grupy/) })
    expect(widokGry(dane, 'ga_h')).toMatchObject({ blad: expect.stringMatching(/kolejności przy stole/) })
  })
})

describe('parsujPunkty', () => {
  it('liczby całkowite, także z minusem typograficznym i spacjami', () => {
    expect(parsujPunkty('25')).toBe(25)
    expect(parsujPunkty(' -50 ')).toBe(-50)
    expect(parsujPunkty('−100')).toBe(-100)
  })
  it('puste i nie-liczby dają null', () => {
    for (const t of ['', ' ', 'abc', '12.5', '1e3', '--5', '1 2']) expect(parsujPunkty(t)).toBeNull()
  })
})

describe('ocenRunde', () => {
  it('poprawna runda: jeden zwycięzca, reszta w progach', () => {
    const o = ocenRunde(widok(), teksty('-50', '12', '95'))
    expect(o).toEqual({
      poprawna: true,
      bledy: [],
      statusy: { gc_ala: 'win', gc_bartek: 'wyjscie', gc_celina: 'bez_wyjscia' },
    })
  })

  it('brak punktów: komunikat z imionami, niepoprawna', () => {
    const o = ocenRunde(widok(), teksty('-50', '', ''))
    expect(o.poprawna).toBe(false)
    expect(o.bledy).toEqual(['Wpisz punkty: Celina, Bartek.'])
  })

  it('niedozwolone punkty (0, 1, 81 poza progiem, 301, −7)', () => {
    for (const zle of ['0', '1', '301', '-7']) {
      const o = ocenRunde(widok(), teksty('-50', zle, '10'))
      expect(o.poprawna).toBe(false)
      expect(o.bledy[0]).toMatch(/^Niedozwolone punkty: Bartek/)
    }
    expect(ocenRunde(widok(), teksty('-50', '81', '300')).poprawna).toBe(true)
  })

  it('zero albo dwóch zwycięzców = błąd (win i super win liczą się razem)', () => {
    expect(ocenRunde(widok(), teksty('10', '20', '30')).bledy).toEqual(['Brak zwycięzcy rundy (SUPER WIN albo WIN).'])
    expect(ocenRunde(widok(), teksty('-50', '-100', '30')).bledy).toEqual(['Zwycięzca rundy może być tylko jeden.'])
    expect(ocenRunde(widok(), teksty('-50', '-50', '30')).poprawna).toBe(false)
  })

  it('progi grupy są brane z grupy, nie z domyślnych', () => {
    const w = { ...widok(), progi: { ...progi, wyjscieDo: 40 } }
    expect(ocenRunde(w, teksty('-50', '41', '10')).poprawna).toBe(false)
  })
})

describe('zbudujRunde', () => {
  const teraz = new Date('2024-05-01T20:00:00.000Z')

  it('wiersz na gracza: status z punktów, rozdawal tylko dla rozdającego, ID złożone', () => {
    const { nr, zmiany } = zbudujRunde(zRundami, 'ga_1', teksty('15', '-50', '120'), false, teraz)
    expect(nr).toBe(3)
    expect(zmiany.map((z) => z.tabela)).toEqual(['rundy_wyniki', 'rundy_wyniki', 'rundy_wyniki'])
    // kolejność = kolejność przy stole: Celina, Ala, Bartek; w rundzie 3 rozdaje Bartek
    expect(zmiany.map((z) => z.rekord)).toEqual([
      { id: 'ga_1:3:gc_celina', graId: 'ga_1', nrRundy: 3, graczId: 'gc_celina', punkty: 120, status: 'bez_wyjscia', rozdawal: false, joker: false, utworzono: teraz.toISOString(), zmieniono: teraz.toISOString(), usunieto: false },
      { id: 'ga_1:3:gc_ala', graId: 'ga_1', nrRundy: 3, graczId: 'gc_ala', punkty: 15, status: 'wyjscie', rozdawal: false, joker: false, utworzono: teraz.toISOString(), zmieniono: teraz.toISOString(), usunieto: false },
      { id: 'ga_1:3:gc_bartek', graId: 'ga_1', nrRundy: 3, graczId: 'gc_bartek', punkty: -50, status: 'win', rozdawal: true, joker: false, utworzono: teraz.toISOString(), zmieniono: teraz.toISOString(), usunieto: false },
    ])
  })

  it('pierwsza runda ma numer 1 i rozdaje miejsce 1', () => {
    const { nr, zmiany } = zbudujRunde(dane, 'ga_1', teksty('-100', '5', '6'), false, teraz)
    expect(nr).toBe(1)
    expect(zmiany.filter((z) => z.rekord.rozdawal).map((z) => z.rekord.graczId)).toEqual(['gc_celina'])
    expect(zmiany.find((z) => z.rekord.graczId === 'gc_ala')!.rekord.status).toBe('super_win')
  })

  it('Joker: true tylko u losującego, gdy wylosował; bez Jokera wszyscy false', () => {
    // runda 3: rozdaje Bartek, losuje Ala
    const z = zbudujRunde(zRundami, 'ga_1', teksty('15', '-50', '120'), true, teraz).zmiany
    expect(z.map((x) => [x.rekord.graczId, x.rekord.joker])).toEqual([
      ['gc_celina', false],
      ['gc_ala', true],
      ['gc_bartek', false],
    ])
    // runda 1: rozdaje Celina (miejsce 1), losuje Bartek (ostatni)
    const z1 = zbudujRunde(dane, 'ga_1', teksty('-100', '5', '6'), true, teraz).zmiany
    expect(z1.filter((x) => x.rekord.joker).map((x) => x.rekord.graczId)).toEqual(['gc_bartek'])
  })

  it('niepoprawna runda i gra zakończona = błąd, żadnych rekordów', () => {
    expect(() => zbudujRunde(dane, 'ga_1', teksty('10', '20', '30'), false, teraz)).toThrow(/Brak zwycięzcy/)
    const zakonczona = { ...dane, gry: dane.gry.map((g) => (g.id === 'ga_1' ? { ...g, status: 'zakonczona' as const } : g)) }
    expect(() => zbudujRunde(zakonczona, 'ga_1', teksty('-50', '10', '10'), false, teraz)).toThrow(/zakończona/)
    expect(() => zbudujRunde(dane, 'ga_h', teksty('-50', '10', '10'), false, teraz)).toThrow(/kolejności przy stole/)
  })
})

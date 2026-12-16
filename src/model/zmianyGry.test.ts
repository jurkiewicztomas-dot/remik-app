import { describe, expect, it } from 'vitest'
import { widokGry, zbudujRunde } from './wpisRundy.ts'
import {
  cofnijOstatniaRunde,
  jokerRundy,
  czasZmiany,
  czyMoznaWznowic,
  czyRundaZmieniona,
  tekstyRundy,
  usunGre,
  wznowGre,
  zakonczGre,
  zbudujPoprawkeRundy,
} from './zmianyGry.ts'
import type { DaneRemika, Gra, RundaWynik } from './typy.ts'

// Fikcyjne dane: gra w toku (ga_1) z 3 graczami i dwiema rundami, gra historyczna (ga_h), druga gra (ga_2)
const czas = { utworzono: '2024-05-01T18:00:00.000Z', zmieniono: '2024-05-01T18:00:00.000Z', usunieto: false }
const progi = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }
const wynik = (nr: number, graczId: string, punkty: number, status: RundaWynik['status'], rozdawal: boolean): RundaWynik => ({
  id: `ga_1:${nr}:${graczId}`, graId: 'ga_1', nrRundy: nr, graczId, punkty, status, rozdawal, joker: false, ...czas,
})

const dane: DaneRemika = {
  grupy: [{ id: 'gr_a', nazwa: 'Paczka A', progi, ...czas }],
  gracze: [
    { id: 'gc_ala', imie: 'Ala', ...czas },
    { id: 'gc_bartek', imie: 'Bartek', ...czas },
    { id: 'gc_celina', imie: 'Celina', ...czas },
  ],
  grupaGracze: [],
  lokalizacje: [],
  gry: [
    { id: 'ga_1', grupaId: 'gr_a', data: '2024-05-01', lokalizacjaId: null, status: 'w_toku', ...czas },
    { id: 'ga_2', grupaId: 'gr_a', data: '2024-05-01', lokalizacjaId: null, status: 'w_toku', ...czas },
    { id: 'ga_h', grupaId: 'gr_a', data: '2023-05-01', lokalizacjaId: null, status: 'zakonczona', ...czas },
  ],
  graGracze: [
    { id: 'ga_1:gc_ala', graId: 'ga_1', graczId: 'gc_ala', miejscePrzyStole: 2, ...czas },
    { id: 'ga_1:gc_bartek', graId: 'ga_1', graczId: 'gc_bartek', miejscePrzyStole: 3, ...czas },
    { id: 'ga_1:gc_celina', graId: 'ga_1', graczId: 'gc_celina', miejscePrzyStole: 1, ...czas },
    { id: 'ga_2:gc_ala', graId: 'ga_2', graczId: 'gc_ala', miejscePrzyStole: 1, ...czas },
    { id: 'ga_2:gc_bartek', graId: 'ga_2', graczId: 'gc_bartek', miejscePrzyStole: 2, ...czas },
    { id: 'ga_h:gc_ala', graId: 'ga_h', graczId: 'gc_ala', miejscePrzyStole: null, ...czas },
  ],
  rundyWyniki: [
    wynik(1, 'gc_ala', 10, 'wyjscie', false), wynik(1, 'gc_bartek', -50, 'win', false), wynik(1, 'gc_celina', 100, 'bez_wyjscia', true),
    wynik(2, 'gc_ala', -100, 'super_win', true), wynik(2, 'gc_bartek', 20, 'wyjscie', false), wynik(2, 'gc_celina', 30, 'wyjscie', false),
  ],
}
const teraz = new Date('2024-05-01T20:00:00.000Z')
const T = teraz.toISOString()
const teksty = (a: string, b: string, c: string) => ({ gc_ala: a, gc_bartek: b, gc_celina: c })
const zmienGre = (d: DaneRemika, graId: string, zmiana: Partial<Gra>): DaneRemika => ({
  ...d,
  gry: d.gry.map((g) => (g.id === graId ? { ...g, ...zmiana } : g)),
})
/** Dane po zapisie zmian (jak pobierzDane: usunięte rekordy znikają) */
function poZapisie(d: DaneRemika, zmiany: { tabela: string; rekord: { id: string; usunieto: boolean } }[]): DaneRemika {
  const nowe = new Map(zmiany.map((z) => [z.rekord.id, z.rekord]))
  // Podmienia istniejące rekordy i dodaje nowe (jak baza: zapis po id), potem pomija usunięte
  const podmien = <R extends { id: string; usunieto: boolean }>(lista: R[], nazwaTabeli: string): R[] => {
    const istniejace = new Set(lista.map((r) => r.id))
    const dodane = zmiany.filter((z) => z.tabela === nazwaTabeli && !istniejace.has(z.rekord.id)).map((z) => z.rekord as R)
    return [...lista.map((r) => (nowe.get(r.id) as R | undefined) ?? r), ...dodane].filter((r) => !r.usunieto)
  }
  return {
    ...d,
    gry: podmien(d.gry, 'gry'),
    graGracze: podmien(d.graGracze, 'gra_gracze'),
    rundyWyniki: podmien(d.rundyWyniki, 'rundy_wyniki'),
  }
}

describe('czasZmiany', () => {
  it('zwykle „teraz”', () => {
    expect(czasZmiany([{ zmieniono: '2024-05-01T18:00:00.000Z' }], teraz)).toBe(T)
  })
  it('zegar cofnięty: 1 ms po najpóźniejszym zmienianym rekordzie', () => {
    const rekordy = [{ zmieniono: '2024-05-01T21:00:00.000Z' }, { zmieniono: '2024-05-01T21:30:00.000Z' }]
    expect(czasZmiany(rekordy, teraz)).toBe('2024-05-01T21:30:00.001Z')
  })
})

describe('poprawka rundy', () => {
  const widok = () => {
    const w = widokGry(dane, 'ga_1')
    if ('blad' in w) throw new Error(w.blad)
    return w
  }

  it('tekstyRundy wypełnia formularz punktami rundy; czyRundaZmieniona wykrywa zmianę', () => {
    const runda = widok().rundy[0]
    const t = tekstyRundy(runda)
    expect(t).toEqual(teksty('10', '-50', '100'))
    expect(czyRundaZmieniona(widok(), runda, t, false)).toBe(false)
    expect(czyRundaZmieniona(widok(), runda, { ...t, gc_ala: ' 10 ' }, false)).toBe(false)
    expect(czyRundaZmieniona(widok(), runda, { ...t, gc_ala: '15' }, false)).toBe(true)
    expect(czyRundaZmieniona(widok(), runda, t, true)).toBe(true) // zmiana samego Jokera też jest zmianą
  })

  it('cała runda: nowe punkty i status, te same ID, utworzono i rozdawal', () => {
    const zmiany = zbudujPoprawkeRundy(dane, 'ga_1', 1, teksty('-50', '15', '100'), false, teraz)
    expect(zmiany.map((z) => z.rekord)).toEqual([
      { ...wynik(1, 'gc_celina', 100, 'bez_wyjscia', true), zmieniono: T },
      { ...wynik(1, 'gc_ala', -50, 'win', false), zmieniono: T },
      { ...wynik(1, 'gc_bartek', 15, 'wyjscie', false), zmieniono: T },
    ])
    expect(zmiany.every((z) => z.tabela === 'rundy_wyniki')).toBe(true)
  })

  it('Joker w poprawce: zapisuje się stan przełącznika, true tylko u losującego tej rundy', () => {
    // runda 1: rozdaje Celina (miejsce 1), losuje Bartek (ostatni)
    const runda = widok().rundy[0]
    expect(jokerRundy(runda)).toBe(false)
    const zmiany = zbudujPoprawkeRundy(dane, 'ga_1', 1, teksty('10', '-50', '100'), true, teraz)
    expect(zmiany.map((z) => [(z.rekord as RundaWynik).graczId, (z.rekord as RundaWynik).joker])).toEqual([
      ['gc_celina', false],
      ['gc_ala', false],
      ['gc_bartek', true],
    ])
    // runda sprzed 0.8.0 (joker nieznany) – przełącznik wyłączony
    expect(jokerRundy({ ...runda, joker: null })).toBe(false)
  })

  it('błędy: niepoprawna runda, brak zmian, brak rundy, gra zakończona, historia', () => {
    expect(() => zbudujPoprawkeRundy(dane, 'ga_1', 1, teksty('10', '20', '100'), false, teraz)).toThrow(/Brak zwycięzcy/)
    expect(() => zbudujPoprawkeRundy(dane, 'ga_1', 1, teksty('10', '-50', '100'), false, teraz)).toThrow(/Nic nie zmieniono/)
    expect(() => zbudujPoprawkeRundy(dane, 'ga_1', 7, teksty('-50', '15', '100'), false, teraz)).toThrow(/Nie ma rundy 7/)
    const zakonczona = zmienGre(dane, 'ga_1', { status: 'zakonczona' })
    expect(() => zbudujPoprawkeRundy(zakonczona, 'ga_1', 1, teksty('-50', '15', '100'), false, teraz)).toThrow(/zakończona/)
    expect(() => zbudujPoprawkeRundy(dane, 'ga_h', 1, {}, false, teraz)).toThrow(/kolejności przy stole/)
  })
})

describe('cofnijOstatniaRunde', () => {
  it('wyniki ostatniej rundy dostają usunieto: true; następna runda znów ma ten numer', () => {
    const { nr, zmiany } = cofnijOstatniaRunde(dane, 'ga_1', teraz)
    expect(nr).toBe(2)
    expect(zmiany.map((z) => z.rekord.id).sort()).toEqual(['ga_1:2:gc_ala', 'ga_1:2:gc_bartek', 'ga_1:2:gc_celina'])
    expect(zmiany.every((z) => z.rekord.usunieto && z.rekord.zmieniono === T)).toBe(true)

    const po = poZapisie(dane, zmiany)
    const w = widokGry(po, 'ga_1')
    if ('blad' in w) throw new Error(w.blad)
    expect(w.nastepnaRunda).toBe(2)
    expect(w.rozdajacyId).toBe('gc_ala') // runda 2 → miejsce 2
    // ponowny wpis rundy 2 nadpisuje te same ID, już jako nieusunięte
    const { zmiany: ponownie } = zbudujRunde(po, 'ga_1', teksty('-50', '5', '6'), false, new Date('2024-05-01T20:01:00.000Z'))
    expect(ponownie.map((z) => z.rekord.id).sort()).toEqual(zmiany.map((z) => z.rekord.id).sort())
    expect(ponownie.every((z) => !z.rekord.usunieto)).toBe(true)
  })

  it('gra bez rund i gra zakończona = błąd', () => {
    expect(() => cofnijOstatniaRunde(dane, 'ga_2', teraz)).toThrow(/żadnej rundy/)
    expect(() => cofnijOstatniaRunde(zmienGre(dane, 'ga_1', { status: 'zakonczona' }), 'ga_1', teraz)).toThrow(/zakończona/)
  })
})

describe('koniec i wznowienie gry', () => {
  it('zakonczGre: status zakonczona, pierwsze zakończenie = teraz (zakonczono i zmieniono), reszta bez zmian', () => {
    expect(zakonczGre(dane, 'ga_1', teraz)).toEqual([
      { tabela: 'gry', rekord: { ...dane.gry[0], status: 'zakonczona', zakonczono: T, zmieniono: T } },
    ])
  })

  it('zakonczGre: gra bez rund i gra już zakończona = błąd', () => {
    expect(() => zakonczGre(dane, 'ga_2', teraz)).toThrow(/usunąć/)
    expect(() => zakonczGre(zmienGre(dane, 'ga_1', { status: 'zakonczona' }), 'ga_1', teraz)).toThrow(/zakończona/)
  })

  it('czyMoznaWznowic: tylko gra zakończona, najwyżej 24 h od założenia', () => {
    const gra = { status: 'zakonczona' as const, utworzono: '2024-05-01T18:00:00.000Z' }
    expect(czyMoznaWznowic(gra, new Date('2024-05-02T18:00:00.000Z'))).toBe(true) // dokładnie 24 h
    expect(czyMoznaWznowic(gra, new Date('2024-05-02T18:00:00.001Z'))).toBe(false)
    expect(czyMoznaWznowic({ ...gra, status: 'w_toku' }, teraz)).toBe(false)
  })

  it('wznowGre: status w_toku; po 24 h, w toku i historia = błąd', () => {
    const zakonczona = zmienGre(dane, 'ga_1', { status: 'zakonczona' })
    expect(wznowGre(zakonczona, 'ga_1', teraz)).toEqual([
      { tabela: 'gry', rekord: { ...dane.gry[0], status: 'w_toku', zmieniono: T } }, // zakonczono nie jest dopisywane
    ])
    expect(() => wznowGre(zakonczona, 'ga_1', new Date('2024-05-03T00:00:00.000Z'))).toThrow(/24 godzin/)
    expect(() => wznowGre(dane, 'ga_1', teraz)).toThrow(/w toku/)
    expect(() => wznowGre(dane, 'ga_h', teraz)).toThrow(/kolejności przy stole/)
  })
})

// Zakończenie gry: `gry.zakonczono` (krok 4i). Gra ga_1 założona 18:00, rundy 1–2 zapisane 18:00.
describe('zakonczono przy zakończeniu i wznowieniu', () => {
  const o = (godz: string) => new Date(`2024-05-01T${godz}:00.000Z`)
  const iso = (godz: string) => o(godz).toISOString()
  type Zm = { tabela: string; rekord: { id: string; usunieto: boolean } }
  const zapisz = (d: DaneRemika, zm: Zm[]) => poZapisie(d, zm)
  const gra = (d: DaneRemika) => d.gry.find((g) => g.id === 'ga_1')!
  /** Gra zakończona o 19:00 */
  const zakonczona = () => zapisz(dane, zakonczGre(dane, 'ga_1', o('19:00')))
  /** Zakończona 19:00, wznowiona 20:00 */
  const wznowiona = () => zapisz(zakonczona(), wznowGre(zakonczona(), 'ga_1', o('20:00')))

  it('pierwsze zakończenie: zakonczono = teraz, zmieniono taki sam', () => {
    expect(gra(zakonczona())).toMatchObject({ status: 'zakonczona', zakonczono: iso('19:00'), zmieniono: iso('19:00') })
  })

  it('wznowienie nie czyści zakonczono (ani nie zmienia utworzono)', () => {
    expect(gra(wznowiona())).toMatchObject({ status: 'w_toku', zakonczono: iso('19:00'), utworzono: czas.utworzono })
  })

  it('wznowienie bez nowej rundy (tylko poprawka): zostaje pierwsze zakończenie', () => {
    let d = wznowiona()
    d = zapisz(d, zbudujPoprawkeRundy(d, 'ga_1', 2, teksty('-100', '25', '30'), false, o('20:30')))
    d = zapisz(d, zakonczGre(d, 'ga_1', o('22:00')))
    expect(gra(d)).toMatchObject({ status: 'zakonczona', zakonczono: iso('19:00'), zmieniono: iso('22:00') })
  })

  it('wznowienie i zakończenie bez żadnej zmiany: zostaje pierwsze zakończenie', () => {
    const d = zapisz(wznowiona(), zakonczGre(wznowiona(), 'ga_1', o('21:00')))
    expect(gra(d).zakonczono).toBe(iso('19:00'))
  })

  it('wznowienie z dopisaną rundą: liczy się ostatnie zakończenie', () => {
    let d = wznowiona()
    d = zapisz(d, zbudujRunde(d, 'ga_1', teksty('-50', '90', '40'), false, o('21:00')).zmiany)
    d = zapisz(d, zakonczGre(d, 'ga_1', o('22:00')))
    expect(gra(d)).toMatchObject({ zakonczono: iso('22:00'), zmieniono: iso('22:00') })
  })

  it('cofnięta i wpisana od nowa runda: liczy się nowy zapis, więc nowe zakończenie', () => {
    let d = wznowiona()
    d = zapisz(d, cofnijOstatniaRunde(d, 'ga_1', o('20:10')).zmiany)
    d = zapisz(d, zbudujRunde(d, 'ga_1', teksty('-50', '90', '40'), false, o('21:00')).zmiany)
    d = zapisz(d, zakonczGre(d, 'ga_1', o('22:00')))
    expect(gra(d).zakonczono).toBe(iso('22:00'))
  })

  it('wznowienie i samo cofnięcie rundy (bez nowego zapisu): zostaje pierwsze zakończenie', () => {
    let d = wznowiona()
    d = zapisz(d, cofnijOstatniaRunde(d, 'ga_1', o('20:10')).zmiany)
    d = zapisz(d, zakonczGre(d, 'ga_1', o('22:00')))
    expect(gra(d).zakonczono).toBe(iso('19:00'))
  })

  it('zegar cofnięty: zakonczono nie jest wcześniejsze niż zmieniono gry ani zapis rundy', () => {
    // runda 3 zapisana 21:00, a przy kończeniu zegar telefonu pokazuje 17:00
    let d = zapisz(dane, zbudujRunde(dane, 'ga_1', teksty('-50', '90', '40'), false, o('21:00')).zmiany)
    d = zapisz(d, zakonczGre(d, 'ga_1', o('17:00')))
    expect(Date.parse(gra(d).zakonczono!)).toBeGreaterThanOrEqual(Date.parse('2024-05-01T21:00:00.000Z'))
    expect(gra(d).zakonczono).toBe(gra(d).zmieniono)
  })

  it('stary rekord gry bez pola zakonczono (sprzed 4i) kończy się jak pierwsze zakończenie', () => {
    expect('zakonczono' in dane.gry[0]).toBe(false)
    expect(zakonczGre(dane, 'ga_1', o('19:00'))[0].rekord).toMatchObject({ zakonczono: iso('19:00') })
  })
})

describe('usunGre', () => {
  it('gra, jej skład i wszystkie wyniki: usunieto: true z jednym czasem; inne gry nietknięte', () => {
    const zmiany = usunGre(dane, 'ga_1', teraz)
    expect(zmiany.map((z) => [z.tabela, z.rekord.id])).toEqual([
      ['gry', 'ga_1'],
      ['gra_gracze', 'ga_1:gc_ala'], ['gra_gracze', 'ga_1:gc_bartek'], ['gra_gracze', 'ga_1:gc_celina'],
      ['rundy_wyniki', 'ga_1:1:gc_ala'], ['rundy_wyniki', 'ga_1:1:gc_bartek'], ['rundy_wyniki', 'ga_1:1:gc_celina'],
      ['rundy_wyniki', 'ga_1:2:gc_ala'], ['rundy_wyniki', 'ga_1:2:gc_bartek'], ['rundy_wyniki', 'ga_1:2:gc_celina'],
    ])
    expect(zmiany.every((z) => z.rekord.usunieto && z.rekord.zmieniono === T)).toBe(true)
    expect(zmiany[0].rekord).toEqual({ ...dane.gry[0], usunieto: true, zmieniono: T })
  })

  it('także gra zakończona; gra z historii i nieistniejąca = błąd', () => {
    expect(usunGre(zmienGre(dane, 'ga_1', { status: 'zakonczona' }), 'ga_1', teraz)).toHaveLength(10)
    expect(() => usunGre(dane, 'ga_h', teraz)).toThrow(/kolejności przy stole/)
    expect(() => usunGre(dane, 'ga_x', teraz)).toThrow(/Nie znaleziono/)
  })
})

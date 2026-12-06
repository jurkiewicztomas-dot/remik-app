import { describe, expect, it } from 'vitest'
import {
  MAX_GRACZY,
  czyPoprawnaData,
  domyslnaGrupa,
  dzisiaj,
  graczeGrupy,
  miejscaDlaGrupy,
  sprawdzNowaGre,
  znajdzMiejsce,
  zbudujNowaGre,
} from './nowaGra.ts'
import type { WejscieNowejGry } from './nowaGra.ts'
import type { DaneRemika, Gra } from './typy.ts'

// Fikcyjne dane
const czas = { utworzono: '2024-01-01T12:00:00.000Z', zmieniono: '2024-01-01T12:00:00.000Z', usunieto: false }
const progi = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }
const gra = (id: string, grupaId: string, data: string, lokalizacjaId: string | null): Gra => ({
  id, grupaId, data, lokalizacjaId, status: 'zakonczona', ...czas,
})

const dane: DaneRemika = {
  grupy: [
    { id: 'gr_b', nazwa: 'Paczka B', progi, ...czas },
    { id: 'gr_a', nazwa: 'Paczka A', progi, ...czas },
  ],
  gracze: ['ala', 'bartek', 'celina', 'darek'].map((x) => ({ id: `gc_${x}`, imie: x[0].toUpperCase() + x.slice(1), ...czas })),
  grupaGracze: [
    { id: 'gr_a:gc_celina', grupaId: 'gr_a', graczId: 'gc_celina', kolejnosc: 1, ...czas },
    { id: 'gr_a:gc_ala', grupaId: 'gr_a', graczId: 'gc_ala', kolejnosc: 0, ...czas },
    { id: 'gr_a:gc_zniknal', grupaId: 'gr_a', graczId: 'gc_zniknal', kolejnosc: 2, ...czas },
    { id: 'gr_b:gc_bartek', grupaId: 'gr_b', graczId: 'gc_bartek', kolejnosc: 0, ...czas },
  ],
  lokalizacje: [
    { id: 'lk_kaw', nazwa: 'Kawiarnia Testowa', ...czas },
    { id: 'lk_dom', nazwa: 'Dom Ali', ...czas },
    { id: 'lk_bar', nazwa: 'Bar', ...czas },
    { id: 'lk_park', nazwa: 'Ławka w parku', ...czas },
  ],
  gry: [
    gra('ga_1', 'gr_a', '2024-01-10', 'lk_dom'),
    gra('ga_2', 'gr_a', '2024-02-10', 'lk_kaw'),
    gra('ga_3', 'gr_a', '2024-03-10', 'lk_kaw'),
    gra('ga_4', 'gr_a', '2024-04-10', 'lk_dom'),
    gra('ga_5', 'gr_a', '2024-05-10', 'lk_park'),
    gra('ga_6', 'gr_b', '2024-06-10', 'lk_bar'),
  ],
  graGracze: [],
  rundyWyniki: [],
}

const dobre: WejscieNowejGry = {
  grupaId: 'gr_a',
  data: '2024-06-01',
  miejsce: { rodzaj: 'istniejace', id: 'lk_kaw' },
  gracze: ['gc_ala', 'gc_celina', 'gc_bartek'],
}

describe('dzisiaj i czyPoprawnaData', () => {
  it('dzisiaj używa daty lokalnej, nie UTC', () => {
    expect(dzisiaj(new Date(2024, 2, 5, 23, 59))).toBe('2024-03-05')
    expect(dzisiaj(new Date(2024, 11, 31, 0, 1))).toBe('2024-12-31')
  })

  it('akceptuje prawdziwe daty, odrzuca resztę', () => {
    expect(czyPoprawnaData('2024-02-29')).toBe(true)
    for (const zla of ['2023-02-29', '2024-13-01', '2024-02-30', '01.03.2024', '', '2024-3-1', '1999-12-31']) {
      expect(czyPoprawnaData(zla)).toBe(false)
    }
  })
})

describe('podpowiedzi', () => {
  it('miejsca grupy: używane wg liczby gier, potem ostatnio; reszta alfabetycznie', () => {
    const m = miejscaDlaGrupy(dane, 'gr_a')
    // Kawiarnia i Dom po 2 gry; Dom grany później (kwiecień) → pierwszy; park – 1 gra
    expect(m.uzywane.map((l) => l.id)).toEqual(['lk_dom', 'lk_kaw', 'lk_park'])
    expect(m.pozostale.map((l) => l.id)).toEqual(['lk_bar'])
  })

  it('grupa bez gier: wszystkie miejsca w „pozostałych”', () => {
    const m = miejscaDlaGrupy({ ...dane, gry: [] }, 'gr_a')
    expect(m.uzywane).toEqual([])
    expect(m.pozostale.map((l) => l.nazwa)).toEqual(['Bar', 'Dom Ali', 'Kawiarnia Testowa', 'Ławka w parku'])
  })

  it('gracze grupy w kolejności z listy grupy, bez nieistniejących', () => {
    expect(graczeGrupy(dane, 'gr_a')).toEqual(['gc_ala', 'gc_celina'])
    expect(graczeGrupy(dane, null)).toEqual([])
  })

  it('domyślna grupa: ostatniej gry; bez gier – pierwsza alfabetycznie; bez grup – null', () => {
    expect(domyslnaGrupa(dane)).toBe('gr_b')
    expect(domyslnaGrupa({ ...dane, gry: [] })).toBe('gr_a')
    expect(domyslnaGrupa({ ...dane, gry: [], grupy: [] })).toBeNull()
  })

  it('znajdzMiejsce ignoruje wielkość liter i nadmiarowe spacje', () => {
    expect(znajdzMiejsce(dane.lokalizacje, '  kawiarnia   TESTOWA ')?.id).toBe('lk_kaw')
    expect(znajdzMiejsce(dane.lokalizacje, 'Nowe miejsce')).toBeUndefined()
    expect(znajdzMiejsce(dane.lokalizacje, '   ')).toBeUndefined()
  })
})

describe('sprawdzNowaGre', () => {
  it('poprawny formularz = brak błędów (z miejscem, bez miejsca, z nowym miejscem)', () => {
    expect(sprawdzNowaGre(dane, dobre)).toEqual([])
    expect(sprawdzNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'brak' } })).toEqual([])
    expect(sprawdzNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'nowe', nazwa: 'Świetlica' } })).toEqual([])
  })

  it('grupa, data, miejsce', () => {
    expect(sprawdzNowaGre(dane, { ...dobre, grupaId: null })).toEqual(['Wybierz grupę.'])
    expect(sprawdzNowaGre(dane, { ...dobre, grupaId: 'gr_x' })).toEqual(['Wybierz grupę.'])
    expect(sprawdzNowaGre(dane, { ...dobre, data: '2024-02-30' })).toEqual(['Wpisz poprawną datę.'])
    expect(sprawdzNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'istniejace', id: 'lk_x' } })).toHaveLength(1)
    expect(sprawdzNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'nowe', nazwa: '  ' } })).toHaveLength(1)
    expect(sprawdzNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'nowe', nazwa: 'x'.repeat(61) } })).toHaveLength(1)
  })

  it('liczba graczy: od 2 do 8, bez powtórzeń i nieznanych', () => {
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: ['gc_ala'] })).toHaveLength(1)
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: [] })).toHaveLength(1)
    const dziewieciu = Array.from({ length: MAX_GRACZY + 1 }, (_, i) => `gc_${i}`)
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: dziewieciu }).join(' ')).toMatch(/Najwyżej 8/)
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: ['gc_ala', 'gc_ala'] }).join(' ')).toMatch(/dwa razy/)
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: ['gc_ala', 'gc_nikt'] }).join(' ')).toMatch(/nie istnieje/)
  })

  it('gracz spoza grupy jest dozwolony', () => {
    expect(sprawdzNowaGre(dane, { ...dobre, gracze: ['gc_ala', 'gc_darek'] })).toEqual([])
  })
})

describe('zbudujNowaGre', () => {
  const teraz = new Date('2024-06-01T18:30:00.000Z')
  let n = 0
  const losowe = (przedrostek: string) => `${przedrostek}test${String(++n).padStart(6, '0')}`

  it('gra w toku + skład z miejscami 1…n w podanej kolejności', () => {
    n = 0
    const { graId, zmiany } = zbudujNowaGre(dane, dobre, teraz, losowe)
    expect(graId).toBe('ga_test000001')
    expect(zmiany.map((z) => z.tabela)).toEqual(['gry', 'gra_gracze', 'gra_gracze', 'gra_gracze'])
    expect(zmiany[0].rekord).toEqual({
      id: 'ga_test000001', grupaId: 'gr_a', data: '2024-06-01', lokalizacjaId: 'lk_kaw', status: 'w_toku',
      utworzono: '2024-06-01T18:30:00.000Z', zmieniono: '2024-06-01T18:30:00.000Z', usunieto: false,
    })
    expect(zmiany.slice(1).map((z) => z.rekord)).toEqual([
      expect.objectContaining({ id: 'ga_test000001:gc_ala', graId: graId, graczId: 'gc_ala', miejscePrzyStole: 1 }),
      expect.objectContaining({ id: 'ga_test000001:gc_celina', graczId: 'gc_celina', miejscePrzyStole: 2 }),
      expect.objectContaining({ id: 'ga_test000001:gc_bartek', graczId: 'gc_bartek', miejscePrzyStole: 3 }),
    ])
  })

  it('nowe miejsce tworzy rekord lokalizacji (najpierw) i podpina go do gry', () => {
    n = 0
    const { zmiany } = zbudujNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'nowe', nazwa: '  Świetlica   osiedlowa ' } }, teraz, losowe)
    expect(zmiany[0]).toMatchObject({ tabela: 'lokalizacje', rekord: { id: 'lk_test000001', nazwa: 'Świetlica osiedlowa', usunieto: false } })
    expect(zmiany[1]).toMatchObject({ tabela: 'gry', rekord: { lokalizacjaId: 'lk_test000001' } })
  })

  it('nowa nazwa równa istniejącej używa istniejącego miejsca (bez duplikatu)', () => {
    const { zmiany } = zbudujNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'nowe', nazwa: 'kawiarnia testowa' } }, teraz, losowe)
    expect(zmiany.some((z) => z.tabela === 'lokalizacje')).toBe(false)
    expect(zmiany[0]).toMatchObject({ tabela: 'gry', rekord: { lokalizacjaId: 'lk_kaw' } })
  })

  it('bez miejsca: lokalizacjaId = null', () => {
    const { zmiany } = zbudujNowaGre(dane, { ...dobre, miejsce: { rodzaj: 'brak' } }, teraz, losowe)
    expect(zmiany[0]).toMatchObject({ rekord: { lokalizacjaId: null } })
  })

  it('niepoprawny formularz = błąd i żadnych rekordów', () => {
    expect(() => zbudujNowaGre(dane, { ...dobre, gracze: ['gc_ala'] }, teraz, losowe)).toThrow(/co najmniej 2/)
  })

  it('z prawdziwym generatorem ID powstają unikalne ID z przedrostkami', () => {
    const a = zbudujNowaGre(dane, dobre)
    const b = zbudujNowaGre(dane, dobre)
    expect(a.graId).toMatch(/^ga_[0-9a-z]{10}$/)
    expect(a.graId).not.toBe(b.graId)
  })
})

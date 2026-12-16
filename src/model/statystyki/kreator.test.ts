// Testy logiki formularza kreatora (krok 6-2) – szkic, dopasowanie pól, niedostępne opcje, teksty podglądu.
// Dane fikcyjne (Grupa 1, Gracz A–C, Miejsce X); liczenie samo w sobie testuje definicje.test.ts.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import { bledyDefinicji } from './definicja.ts'
import { policzDefinicje } from './definicje.ts'
import type { WierszDefinicji } from './definicje.ts'
import { policzForme } from './forma.ts'
import {
  definicjaZeSzkicu,
  dopisekPL,
  nowySzkic,
  opcjeMetryk,
  opcjeWartosci,
  pozycjeDoWyboru,
  przelaczWarunek,
  wartoscPL,
  zmienFiltr,
  zmienJednostke,
  zmienKierunek,
  zmienMetryke,
  zmienWartosc,
} from './kreator.ts'
import { przygotujGry } from './zbiorGier.ts'

const wiersz = (zmiany: Partial<WierszDefinicji>): WierszDefinicji => ({
  klucz: { graczId: 'gc_a' },
  id: 'gracz=gc_a',
  wartosc: null,
  licznik: null,
  mianownik: null,
  passa: null,
  jednostek: 0,
  rund: 0,
  porownywalny: true,
  pozycja: null,
  wyroznienie: null,
  ...zmiany,
})

describe('nowySzkic', () => {
  it('startuje od wygranych rund w zakresie z WYNIKÓW, kierunek z podpowiedzi', () => {
    const s = nowySzkic(['gr_1'], null)
    expect(s).toEqual({
      jednostka: 'runda',
      metryka: 'liczba',
      warunek: { rodzaj: 'status', statusy: ['super_win', 'win'] },
      filtr: { grupaIds: ['gr_1'] },
      kierunek: 'wiecej_lepiej',
      kierunekReczny: false,
    })
    expect(bledyDefinicji(definicjaZeSzkicu(s))).toEqual([])
  })

  it('przejmuje miejsce wybrane w WYNIKACH', () => {
    expect(nowySzkic(['gr_1', 'gr_2'], 'lk_x').filtr).toEqual({ grupaIds: ['gr_1', 'gr_2'], lokalizacjaIds: ['lk_x'] })
  })

  it('z „ostatnie 3 gry” daje to samo co kafelek pulpitu (kryterium etapu)', () => {
    const dane = zbudujDane([
      { id: 'ga_1', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], rundy: [[-50, 10], [20, -100]] },
      { id: 'ga_2', grupa: 'gr_1', data: '2024-02-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], rundy: [[-50, 30]] },
      { id: 'ga_3', grupa: 'gr_1', data: '2024-03-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_c'], rundy: [[-100, 5], [30, -50]] },
      { id: 'ga_4', grupa: 'gr_1', data: '2024-04-10', miejsce: 'lk_x', gracze: ['gc_b', 'gc_c'], rundy: [[-50, 5]] },
    ])
    const gry = przygotujGry(dane)
    const szkic = zmienFiltr(nowySzkic(['gr_1'], null), { ostatnieN: 3 })
    const wynik = policzDefinicje(gry, definicjaZeSzkicu(szkic))
    const forma = policzForme(gry)
    for (const w of wynik.wiersze) expect(w.wartosc).toBe(forma.gracze.get(w.klucz.graczId!)?.wygraneRundy)
  })
})

describe('zmiana pól', () => {
  const start = nowySzkic(['gr_1'], null)

  it('jednostka „gra” zamienia warunek statusu na pozycję 1., z powrotem – na wygrane', () => {
    const gra = zmienJednostke(start, 'gra')
    expect(gra.warunek).toEqual({ rodzaj: 'pozycja', pozycje: [1] })
    expect(gra.kierunek).toBe('wiecej_lepiej')
    expect(zmienJednostke(gra, 'runda').warunek).toEqual({ rodzaj: 'status', statusy: ['super_win', 'win'] })
  })

  it('metryka z wartością dostaje wartość jednostki i startuje bez warunku; liczba usuwa wartość', () => {
    const srednia = zmienMetryke(start, 'srednia')
    expect(srednia.wartosc).toBe('punkty_rundy')
    expect(srednia.warunek).toBeUndefined()
    // Warunek zaznaczony przy średniej zostaje przy zmianie na max (obie metryki z wartością)
    const przyBez = przelaczWarunek(srednia, 'bez_wyjscia')
    expect(zmienMetryke(przyBez, 'max').warunek).toEqual({ rodzaj: 'status', statusy: ['bez_wyjscia'] })
    expect(srednia.kierunek).toBe('mniej_lepiej')
    expect(zmienJednostke(srednia, 'gra').wartosc).toBe('suma_gry')
    expect(zmienMetryke(srednia, 'liczba').wartosc).toBeUndefined()
  })

  it('suma nie zostaje przy pozycji – wraca do sumy w grze', () => {
    const s = zmienWartosc(zmienMetryke(zmienJednostke(start, 'gra'), 'srednia'), 'pozycja_gry')
    expect(s.wartosc).toBe('pozycja_gry')
    expect(zmienMetryke(s, 'suma').wartosc).toBe('suma_gry')
  })

  it('procent i passa bez warunku dostają warunek domyślny', () => {
    const bez = przelaczWarunek(przelaczWarunek(start, 'super_win'), 'win')
    expect(bez.warunek).toBeUndefined()
    expect(zmienMetryke(bez, 'procent').warunek).toEqual({ rodzaj: 'status', statusy: ['super_win', 'win'] })
  })

  it('przełączanie warunku: dokłada, zdejmuje, pusta lista = bez warunku; kierunek za podpowiedzią', () => {
    const s = przelaczWarunek(start, 'wyjscie')
    expect(s.warunek).toEqual({ rodzaj: 'status', statusy: ['super_win', 'win', 'wyjscie'] })
    expect(s.kierunek).toBe('neutralny')
    const tylkoBez = przelaczWarunek(przelaczWarunek(przelaczWarunek(start, 'super_win'), 'win'), 'bez_wyjscia')
    expect(tylkoBez.warunek).toEqual({ rodzaj: 'status', statusy: ['bez_wyjscia'] })
    expect(tylkoBez.kierunek).toBe('mniej_lepiej')
    const gra = przelaczWarunek(zmienJednostke(start, 'gra'), 'ostatnia')
    expect(gra.warunek).toEqual({ rodzaj: 'pozycja', pozycje: [1, 'ostatnia'] })
  })

  it('kierunek wybrany ręcznie nie zmienia się przy kolejnych zmianach', () => {
    const s = zmienKierunek(start, 'neutralny')
    expect(zmienMetryke(s, 'srednia').kierunek).toBe('neutralny')
  })

  it('filtr: undefined usuwa pole', () => {
    const s = zmienFiltr(start, { ostatnieN: 3, lokalizacjaIds: ['lk_x', null] })
    expect(s.filtr).toEqual({ grupaIds: ['gr_1'], ostatnieN: 3, lokalizacjaIds: ['lk_x', null] })
    expect(zmienFiltr(s, { ostatnieN: undefined, lokalizacjaIds: undefined }).filtr).toEqual({ grupaIds: ['gr_1'] })
  })
})

describe('niedostępne opcje', () => {
  it('passa wyszarzona przy filtrze miejsca, z powodem z walidatora', () => {
    const s = nowySzkic(['gr_1'], 'lk_x')
    const passa = opcjeMetryk(s).find((o) => o.wartosc === 'passa')!
    expect(passa.powod).toMatch(/filtrze miejsca/)
    expect(opcjeMetryk(s).filter((o) => o.powod !== null)).toHaveLength(1)
    expect(opcjeMetryk(nowySzkic(['gr_1'], null)).every((o) => o.powod === null)).toBe(true)
  })

  it('wartości: runda ma tylko punkty; przy sumie pozycja wyszarzona; liczba bez wartości', () => {
    const start = nowySzkic(['gr_1'], null)
    expect(opcjeWartosci(start)).toEqual([])
    expect(opcjeWartosci(zmienMetryke(start, 'max')).map((o) => o.wartosc)).toEqual(['punkty_rundy'])
    const suma = zmienMetryke(zmienJednostke(start, 'gra'), 'suma')
    expect(opcjeWartosci(suma).map((o) => [o.wartosc, o.powod !== null])).toEqual([
      ['suma_gry', false],
      ['pozycja_gry', true],
    ])
  })

  it('pozycje do wyboru: do największego składu, co najmniej 2, i „ostatnia”', () => {
    expect(pozycjeDoWyboru(4)).toEqual([1, 2, 3, 4, 'ostatnia'])
    expect(pozycjeDoWyboru(0)).toEqual([1, 2, 'ostatnia'])
  })
})

describe('teksty podglądu', () => {
  it('formaty wartości', () => {
    expect(wartoscPL(wiersz({ wartosc: null }), 'srednia')).toBe('—')
    expect(wartoscPL(wiersz({ wartosc: -12.25 }), 'srednia')).toBe('−12,3')
    expect(wartoscPL(wiersz({ wartosc: -150 }), 'suma')).toBe('−150')
    expect(wartoscPL(wiersz({ wartosc: 6 / 16 }), 'procent')).toBe('37,5%')
    expect(wartoscPL(wiersz({ wartosc: 0 }), 'passa')).toBe('0')
  })

  it('dopiski: „k z n” przy %, daty passy', () => {
    expect(dopisekPL(wiersz({ wartosc: 0.375, licznik: 6, mianownik: 16 }), 'procent')).toBe('6 z 16')
    expect(dopisekPL(wiersz({ wartosc: 3, passa: { dlugosc: 3, od: '2024-03-01', do: '2024-04-05' } }), 'passa')).toBe(
      '01.03.2024 – 05.04.2024',
    )
    expect(dopisekPL(wiersz({ wartosc: 1, passa: { dlugosc: 1, od: '2024-03-01', do: '2024-03-01' } }), 'passa')).toBe('01.03.2024')
    expect(dopisekPL(wiersz({ wartosc: 2 }), 'liczba')).toBeNull()
  })
})

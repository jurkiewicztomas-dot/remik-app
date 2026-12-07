// Testy opisów statystyk i wyróżnień. Gracze fikcyjni, wpisane tylko te liczby, o które chodzi w teście.
import { describe, expect, it } from 'vitest'
import { OPISY, pozycjePrzyStatystyce, SEKCJE, wyroznienia } from './opisy.ts'
import type { KluczStatystyki } from './opisy.ts'
import { zbudujDane } from './daneTestowe.ts'
import { policzStatystyki } from './silnik.ts'
import type { StatystykiGracza } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const pusty = { liczba: 0, udzial: 0 }
const pozycja = { ...pusty, gry: [] }

function gracz(id: string, zmiany: Partial<StatystykiGracza> = {}): StatystykiGracza {
  return {
    graczId: id,
    gier: 1,
    rund: 10,
    suma: 100,
    pozycja: 1,
    porownywalny: true,
    porownywalnyJoker: true,
    sredniaNaRunde: 10,
    sposoby: { super_win: pusty, win: pusty, wyjscie: pusty, bez_wyjscia: pusty },
    wygrana: pusty,
    srednia: { wyjscie: null, bezWyjscia: null },
    maxRunda: null,
    maxGra: null,
    minGra: null,
    pozycje: { pierwsza: pozycja, druga: pozycja, trzecia: pozycja, ostatnia: pozycja },
    passy: { wygrane: null, wyjscie: null, bez_wyjscia: null, pierwsza: null, druga: null, trzecia: null, ostatnia: null },
    joker: { losowal: 0, wylosowal: 0, udzial: null },
    sredniaPozycja: null,
    trend: null,
    regularnosc: null,
    comebacki: 0,
    rywale: [],
    gdyRozdawal: { rund: 0, wygrywa: { liczba: 0, graczIds: [] }, najwiecejPunktow: { liczba: 0, graczIds: [] } },
    forma: { graczId: id, pozycje: [], wygraneRundy: 0, superWin: 0, win: 0, suma: 0, gier: 0, sredniaPozycja: null },
    ...zmiany,
  }
}

const opis = (klucz: KluczStatystyki) => OPISY.find((o) => o.klucz === klucz)!
const wyniki = (gracze: StatystykiGracza[], klucz: KluczStatystyki) =>
  Object.fromEntries(wyroznienia(gracze, opis(klucz)))
const srednie = (...wartosci: (number | null)[]) =>
  wartosci.map((sredniaNaRunde, i) => gracz(`gc_${'abcdef'[i]}`, { sredniaNaRunde }))
const zJokerem = (id: string, udzial: number, zmiany: Partial<StatystykiGracza> = {}) =>
  gracz(id, { joker: { losowal: 10, wylosowal: udzial * 10, udzial }, ...zmiany })

describe('OPISY', () => {
  it('wiersze, sekcje i kierunki jak w docs/statystyki.md, rozdz. 3', () => {
    expect(OPISY.map((o) => [o.sekcja, o.klucz, o.kierunek])).toEqual([
      ['podsumowanie', 'pozycja', 'neutralny'],
      ['podsumowanie', 'srednia', 'mniej_lepiej'],
      ['podsumowanie', 'suma', 'neutralny'],
      ['podsumowanie', 'gry', 'neutralny'],
      ['podsumowanie', 'rundy', 'neutralny'],
      ['forma', 'forma_pozycje', 'neutralny'],
      ['forma', 'forma_wygrane', 'wiecej_lepiej'],
      ['forma', 'forma_super_win', 'wiecej_lepiej'],
      ['forma', 'forma_win', 'wiecej_lepiej'],
      ['forma', 'forma_suma', 'neutralny'],
      ['forma', 'trend', 'neutralny'],
      ['zakonczenia', 'wygrane', 'wiecej_lepiej'],
      ['zakonczenia', 'super_win', 'wiecej_lepiej'],
      ['zakonczenia', 'win', 'wiecej_lepiej'],
      ['zakonczenia', 'wyjscie', 'neutralny'],
      ['zakonczenia', 'bez_wyjscia', 'mniej_lepiej'],
      ['srednie', 'srednia_wyjscie', 'mniej_lepiej'],
      ['srednie', 'srednia_bez_wyjscia', 'mniej_lepiej'],
      ['srednie', 'regularnosc', 'neutralny'],
      ['rekordy', 'max_runda', 'mniej_lepiej'],
      ['rekordy', 'max_gra', 'mniej_lepiej'],
      ['rekordy', 'min_gra', 'mniej_lepiej'],
      ['pozycje', 'srednia_pozycja', 'mniej_lepiej'],
      ['pozycje', 'pozycja_1', 'wiecej_lepiej'],
      ['pozycje', 'pozycja_2', 'neutralny'],
      ['pozycje', 'pozycja_3', 'neutralny'],
      ['pozycje', 'pozycja_ostatnia', 'mniej_lepiej'],
      ['pozycje', 'comebacki', 'wiecej_lepiej'],
      ['stol', 'joker_losowal', 'neutralny'],
      ['stol', 'joker_wylosowal', 'wiecej_lepiej'],
      ['stol', 'joker_procent', 'wiecej_lepiej'],
      ['stol', 'rozdawal', 'neutralny'],
      ['stol', 'rozdawal_wygrywa', 'neutralny'],
      ['stol', 'rozdawal_najwiecej', 'neutralny'],
      ['passy', 'passa_wygrane', 'wiecej_lepiej'],
      ['passy', 'passa_wyjscie', 'neutralny'],
      ['passy', 'passa_bez_wyjscia', 'mniej_lepiej'],
      ['passy', 'passa_1', 'wiecej_lepiej'],
      ['passy', 'passa_2', 'neutralny'],
      ['passy', 'passa_3', 'neutralny'],
      ['passy', 'passa_ostatnia', 'mniej_lepiej'],
    ])
  })

  it('każdy opis należy do znanej sekcji; Joker ma osobny próg', () => {
    const sekcje = SEKCJE.map((s) => s.sekcja)
    for (const o of OPISY) {
      expect(sekcje).toContain(o.sekcja)
      expect(o.prog).toBe(o.klucz.startsWith('joker') ? 'joker' : 'rundy')
    }
  })
})

describe('wyroznienia', () => {
  it('mniej lepiej: najmniejsza wartość najlepsza, największa najgorsza', () => {
    expect(wyniki(srednie(5, 20, 12), 'srednia')).toEqual({ gc_a: 'najlepszy', gc_b: 'najgorszy' })
  })

  it('więcej lepiej: odwrotnie', () => {
    const gracze = [0.1, 0.4, 0.2].map((udzial, i) => gracz(`gc_${'abc'[i]}`, { wygrana: { liczba: 1, udzial } }))
    expect(wyniki(gracze, 'wygrane')).toEqual({ gc_a: 'najgorszy', gc_b: 'najlepszy' })
  })

  it('remis: wyróżnieni wszyscy z najlepszą i wszyscy z najgorszą wartością', () => {
    expect(wyniki(srednie(5, 5, 20, 20, 12), 'srednia')).toEqual({
      gc_a: 'najlepszy',
      gc_b: 'najlepszy',
      gc_c: 'najgorszy',
      gc_d: 'najgorszy',
    })
  })

  it('remis to równość dokładnych wartości, przed zaokrągleniem', () => {
    // obie pokazałyby się jako „10,0”
    expect(wyniki(srednie(10.02, 10.04), 'srednia')).toEqual({ gc_a: 'najlepszy', gc_b: 'najgorszy' })
  })

  it('wszyscy równi, jeden porównywalny albo wiersz neutralny → bez wyróżnień', () => {
    expect(wyniki(srednie(7, 7, 7), 'srednia')).toEqual({})
    expect(wyniki(srednie(7), 'srednia')).toEqual({})
    expect(wyniki([gracz('gc_a', { suma: 1 }), gracz('gc_b', { suma: 9 })], 'suma')).toEqual({})
  })

  it('brak danych nie bierze udziału', () => {
    expect(wyniki(srednie(null, 5, 20), 'srednia')).toEqual({ gc_b: 'najlepszy', gc_c: 'najgorszy' })
    expect(wyniki(srednie(null, 5), 'srednia')).toEqual({})
  })

  it('gracz poniżej progu nie jest wyróżniany i nie wpływa na innych', () => {
    const gracze = [...srednie(5, 20), gracz('gc_x', { sredniaNaRunde: -100, porownywalny: false, pozycja: null })]
    expect(wyniki(gracze, 'srednia')).toEqual({ gc_a: 'najlepszy', gc_b: 'najgorszy' })
  })

  it('Joker: trzeba przejść próg Jokera i próg rund (szara kolumna bez wyróżnień)', () => {
    const gracze = [
      zJokerem('gc_a', 0.2),
      zJokerem('gc_b', 0.5),
      zJokerem('gc_c', 1, { porownywalnyJoker: false }), // za mało losowań
      zJokerem('gc_d', 0.9, { porownywalny: false }), // dość losowań, za mało rund
    ]
    expect(wyniki(gracze, 'joker_procent')).toEqual({ gc_a: 'najgorszy', gc_b: 'najlepszy' })
  })

  it('próg Jokera nie dotyczy innych sekcji', () => {
    const gracze = srednie(5, 20).map((g) => ({ ...g, porownywalnyJoker: false }))
    expect(wyniki(gracze, 'srednia')).toEqual({ gc_a: 'najlepszy', gc_b: 'najgorszy' })
  })
})

describe('pozycjePrzyStatystyce („k z n”)', () => {
  const pozycje = (gracze: StatystykiGracza[], klucz: KluczStatystyki) =>
    Object.fromEntries([...pozycjePrzyStatystyce(gracze, opis(klucz))].map(([id, p]) => [id.slice(3), `${p.pozycja} z ${p.z}`]))

  it('mniej lepiej, remis „1, 1, 3”', () => {
    expect(pozycje(srednie(5, 5, 20, 12), 'srednia')).toEqual({ a: '1 z 4', b: '1 z 4', c: '4 z 4', d: '3 z 4' })
  })

  it('więcej lepiej, remis „1, 1, 3”', () => {
    const gracze = [0.1, 0.4, 0.2, 0.4].map((udzial, i) => gracz(`gc_${'abcd'[i]}`, { wygrana: { liczba: 1, udzial } }))
    expect(pozycje(gracze, 'wygrane')).toEqual({ a: '4 z 4', b: '1 z 4', c: '3 z 4', d: '1 z 4' })
  })

  it('remis to równość dokładnych wartości, przed zaokrągleniem', () => {
    expect(pozycje(srednie(10.04, 10.02), 'srednia')).toEqual({ a: '2 z 2', b: '1 z 2' })
  })

  it('statystyka neutralna – bez pozycji', () => {
    expect(pozycje([gracz('gc_a', { suma: 1 }), gracz('gc_b', { suma: 9 })], 'suma')).toEqual({})
  })

  it('gracz poniżej progu bez pozycji; „z” liczy tylko porównywalnych', () => {
    const gracze = [...srednie(5, 20), gracz('gc_x', { sredniaNaRunde: -100, porownywalny: false, pozycja: null })]
    expect(pozycje(gracze, 'srednia')).toEqual({ a: '1 z 2', b: '2 z 2' })
  })

  it('porównywalny bez danych też bez pozycji i poza „z”', () => {
    expect(pozycje(srednie(null, 5, 20), 'srednia')).toEqual({ b: '1 z 2', c: '2 z 2' })
  })

  it('jeden porównywalny → „1 z 1”', () => {
    expect(pozycje(srednie(7), 'srednia')).toEqual({ a: '1 z 1' })
  })

  it('Joker: próg Jokera i próg rund', () => {
    const gracze = [
      zJokerem('gc_a', 0.2),
      zJokerem('gc_b', 0.5),
      zJokerem('gc_c', 1, { porownywalnyJoker: false }), // za mało losowań
      zJokerem('gc_d', 0.9, { porownywalny: false }), // dość losowań, za mało rund
    ]
    expect(pozycje(gracze, 'joker_procent')).toEqual({ a: '2 z 2', b: '1 z 2' })
  })

  it('przy średniej na rundę zgadza się z pozycją w rankingu z silnika', () => {
    // A −50 − 50 = −100, B 40 + 40 = 80, C 40 + 40 = 80 → A 1., B i C 2.
    const dane = zbudujDane([
      { id: 'ga_1', grupa: 'gr_1', data: '2024-01-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_c'], rundy: [[-50, 40, 40], [-50, 40, 40]] },
    ])
    const { gracze } = policzStatystyki(przygotujGry(dane))
    const k = pozycjePrzyStatystyce(gracze, opis('srednia'))
    expect(gracze.map((g) => k.get(g.graczId)!.pozycja)).toEqual([1, 2, 2])
    expect(gracze.map((g) => g.pozycja)).toEqual([1, 2, 2])
  })
})

// Testy opisów statystyk i wyróżnień. Gracze fikcyjni, wpisane tylko te liczby, o które chodzi w teście.
import { describe, expect, it } from 'vitest'
import { OPISY, SEKCJE, wyroznienia } from './opisy.ts'
import type { KluczStatystyki } from './opisy.ts'
import type { StatystykiGracza } from './silnik.ts'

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
  it('wiersze, sekcje i kierunki jak w docs/wyniki.md, rozdz. 4', () => {
    expect(OPISY.map((o) => [o.sekcja, o.klucz, o.kierunek])).toEqual([
      ['podsumowanie', 'pozycja', 'neutralny'],
      ['podsumowanie', 'srednia', 'mniej_lepiej'],
      ['podsumowanie', 'suma', 'neutralny'],
      ['podsumowanie', 'gry', 'neutralny'],
      ['podsumowanie', 'rundy', 'neutralny'],
      ['zakonczenia', 'wygrane', 'wiecej_lepiej'],
      ['zakonczenia', 'super_win', 'wiecej_lepiej'],
      ['zakonczenia', 'win', 'wiecej_lepiej'],
      ['zakonczenia', 'wyjscie', 'neutralny'],
      ['zakonczenia', 'bez_wyjscia', 'mniej_lepiej'],
      ['srednie', 'srednia_wyjscie', 'mniej_lepiej'],
      ['srednie', 'srednia_bez_wyjscia', 'mniej_lepiej'],
      ['rekordy', 'max_runda', 'mniej_lepiej'],
      ['rekordy', 'max_gra', 'mniej_lepiej'],
      ['rekordy', 'min_gra', 'mniej_lepiej'],
      ['pozycje', 'pozycja_1', 'wiecej_lepiej'],
      ['pozycje', 'pozycja_2', 'neutralny'],
      ['pozycje', 'pozycja_3', 'neutralny'],
      ['pozycje', 'pozycja_ostatnia', 'mniej_lepiej'],
      ['passy', 'passa_wygrane', 'wiecej_lepiej'],
      ['passy', 'passa_wyjscie', 'neutralny'],
      ['passy', 'passa_bez_wyjscia', 'mniej_lepiej'],
      ['passy', 'passa_1', 'wiecej_lepiej'],
      ['passy', 'passa_2', 'neutralny'],
      ['passy', 'passa_3', 'neutralny'],
      ['passy', 'passa_ostatnia', 'mniej_lepiej'],
      ['joker', 'joker_losowal', 'neutralny'],
      ['joker', 'joker_wylosowal', 'wiecej_lepiej'],
      ['joker', 'joker_procent', 'wiecej_lepiej'],
    ])
  })

  it('każdy opis należy do znanej sekcji; Joker ma osobny próg', () => {
    const sekcje = SEKCJE.map((s) => s.sekcja)
    for (const o of OPISY) {
      expect(sekcje).toContain(o.sekcja)
      expect(o.prog).toBe(o.sekcja === 'joker' ? 'joker' : 'rundy')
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

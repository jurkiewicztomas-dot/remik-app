import { describe, expect, it } from 'vitest'
import { czasyGry, formatCzasu, zapisyRund } from './czasGry.ts'
import type { WejscieCzasow } from './czasGry.ts'

// Fikcyjna gra założona o 18:00:00 (2024-05-01). Czasy liczone ręcznie, w minutach × 60 000 ms.
const o = (hms: string) => `2024-05-01T${hms}.000Z`
const MIN = 60_000
const zapis = (nrRundy: number, hms: string) => ({ nrRundy, utworzono: o(hms) })
const baza = (zmiana: Partial<WejscieCzasow> = {}): WejscieCzasow => ({
  utworzono: o('18:00:00'),
  zakonczono: o('19:24:00'),
  zakonczona: true,
  kolejnoscZnana: true,
  zapisy: [zapis(1, '18:07:30'), zapis(2, '18:20:30'), zapis(3, '18:21:00')],
  ...zmiana,
})

describe('czasyGry – definicje', () => {
  it('czas gry = zakończenie − utworzenie (1 h 24 min)', () => {
    expect(czasyGry(baza()).gra).toBe(84 * MIN)
  })

  it('runda 1 = zapis − utworzenie gry; runda n = zapis n − zapis n−1', () => {
    const { rundy } = czasyGry(baza())
    expect(rundy.get(1)).toBe(7.5 * MIN) // 18:07:30 − 18:00:00
    expect(rundy.get(2)).toBe(13 * MIN) // 18:20:30 − 18:07:30
    expect(rundy.get(3)).toBe(0.5 * MIN) // 18:21:00 − 18:20:30
  })

  it('kilka wierszy jednej rundy: liczy się najwcześniejszy zapis', () => {
    const w = baza({
      zapisy: [zapis(1, '18:07:30'), zapis(2, '18:20:35'), zapis(2, '18:20:30'), zapis(2, '18:20:40'), zapis(3, '18:21:00')],
    })
    expect(czasyGry(w).rundy.get(2)).toBe(13 * MIN)
    expect(zapisyRund(w.zapisy).get(2)).toBe(Date.parse(o('18:20:30')))
  })

  it('kolejność wierszy na wejściu nie ma znaczenia', () => {
    const w = baza()
    expect(czasyGry({ ...w, zapisy: [...w.zapisy].reverse() })).toEqual(czasyGry(w))
  })

  it('poprawka rundy nie zmienia czasów: poprawka zostawia `utworzono`, więc wejście jest to samo', () => {
    // wiersze po poprawce mają to samo utworzono (zmienia się tylko zmieniono, którego silnik nie czyta)
    expect(czasyGry(baza())).toEqual(czasyGry(baza()))
  })

  it('cofnięta i wpisana od nowa runda: liczy się nowy zapis (runda i następna zależą od niego)', () => {
    // runda 2 wpisana ponownie o 18:50:00 (pierwotnie 18:20:30); rundy 3 jeszcze nie ma
    const w = baza({ zapisy: [zapis(1, '18:07:30'), zapis(2, '18:50:00')], zakonczono: o('19:00:00') })
    const { gra, rundy } = czasyGry(w)
    expect(rundy.get(2)).toBe(42.5 * MIN) // 18:50:00 − 18:07:30
    expect(gra).toBe(60 * MIN)
  })

  it('wznowienie bez nowej rundy: zostaje pierwsze zakończenie (zakonczono z 19:00 mimo późniejszego końca)', () => {
    expect(czasyGry(baza({ zakonczono: o('19:00:00') })).gra).toBe(60 * MIN)
  })

  it('wznowienie z dopisaną rundą: liczy się ostatnie zakończenie', () => {
    const w = baza({ zapisy: [zapis(1, '18:07:30'), zapis(2, '18:20:30'), zapis(3, '20:10:00')], zakonczono: o('20:12:00') })
    expect(czasyGry(w).gra).toBe(132 * MIN)
    expect(czasyGry(w).rundy.get(3)).toBe(109.5 * MIN) // przerwy się wliczają
  })
})

describe('czasyGry – brak danych (null, bez błędu)', () => {
  it('gra z importu (brak kolejności przy stole): brak wszystkich czasów, także rund', () => {
    const { gra, rundy } = czasyGry(baza({ kolejnoscZnana: false }))
    expect(gra).toBeNull()
    expect([...rundy.entries()]).toEqual([[1, null], [2, null], [3, null]])
  })

  it('brak zakonczono (stare dane, null albo pusty) = brak czasu gry, czasy rund zostają', () => {
    for (const zakonczono of [null, undefined, '', 'nie-data']) {
      const { gra, rundy } = czasyGry(baza({ zakonczono }))
      expect(gra).toBeNull()
      expect(rundy.get(1)).toBe(7.5 * MIN)
    }
  })

  it('gra w toku: czas gry „—”, czasy rund są', () => {
    const { gra, rundy } = czasyGry(baza({ zakonczona: false }))
    expect(gra).toBeNull()
    expect(rundy.get(2)).toBe(13 * MIN)
  })

  it('brak zapisu poprzedniej rundy: ta runda bez czasu, kolejna liczy się dalej', () => {
    const { rundy } = czasyGry(baza({ zapisy: [zapis(1, '18:07:30'), zapis(3, '18:21:00')] }))
    expect(rundy.get(1)).toBe(7.5 * MIN)
    expect(rundy.get(3)).toBeNull()
  })

  it('gra bez rund: czas gry według zakończenia, brak rund', () => {
    const { gra, rundy } = czasyGry(baza({ zapisy: [] }))
    expect(gra).toBe(84 * MIN)
    expect(rundy.size).toBe(0)
  })

  it('czas ujemny (cofnięty zegar): runda i gra bez czasu', () => {
    const { gra, rundy } = czasyGry(
      baza({ utworzono: o('18:30:00'), zakonczono: o('18:10:00'), zapisy: [zapis(1, '18:07:30'), zapis(2, '18:40:00')] }),
    )
    expect(rundy.get(1)).toBeNull() // zapis przed utworzeniem gry
    expect(rundy.get(2)).toBe(32.5 * MIN)
    expect(gra).toBeNull()
  })

  it('zakończenie wcześniejsze niż zapis rundy (stary klient zostawił stare zakonczono): brak czasu gry', () => {
    expect(czasyGry(baza({ zakonczono: o('18:20:00') })).gra).toBeNull() // runda 3 zapisana o 18:21:00
  })

  it('zero jest poprawnym czasem (zapis w tej samej chwili)', () => {
    const { rundy } = czasyGry(baza({ zapisy: [zapis(1, '18:00:00')] }))
    expect(rundy.get(1)).toBe(0)
  })

  it('niepoprawna data zapisu rundy jest pomijana', () => {
    const { rundy } = czasyGry(baza({ zapisy: [zapis(1, '18:07:30'), { nrRundy: 2, utworzono: 'x' }] }))
    expect([...rundy.keys()]).toEqual([1])
  })
})

describe('formatCzasu', () => {
  it('format i zaokrąglanie w dół do pełnych minut', () => {
    expect(formatCzasu(0)).toBe('< 1 min')
    expect(formatCzasu(59_999)).toBe('< 1 min')
    expect(formatCzasu(60_000)).toBe('1 min')
    expect(formatCzasu(7.5 * MIN)).toBe('7 min')
    expect(formatCzasu(119_999)).toBe('1 min')
    expect(formatCzasu(59 * MIN + 59_999)).toBe('59 min')
    expect(formatCzasu(60 * MIN)).toBe('1 h')
    expect(formatCzasu(84 * MIN)).toBe('1 h 24 min')
    expect(formatCzasu(84 * MIN + 59_999)).toBe('1 h 24 min')
    expect(formatCzasu(120 * MIN)).toBe('2 h')
    expect(formatCzasu(25 * 60 * MIN + 5 * MIN)).toBe('25 h 5 min')
  })

  it('brak danych = „—”', () => {
    for (const x of [null, undefined, NaN, -1, Infinity]) expect(formatCzasu(x)).toBe('—')
  })
})

import { describe, expect, it } from 'vitest'
import { opisWersji, stanStopki } from './stopka.ts'

const spokoj = {
  pobieranie: false,
  skonfigurowano: true,
  bledow: 0,
  czeka: 0,
  ostatniBlad: null,
  bladPobierania: null,
}
/** Wszystkie problemy naraz – do sprawdzania pierwszeństwa */
const wszystko = {
  pobieranie: true,
  skonfigurowano: false,
  bledow: 2,
  czeka: 3,
  ostatniBlad: 'x',
  bladPobierania: 'y',
}

describe('stanStopki', () => {
  it('wszystko wysłane = zwykły napis', () => {
    expect(stanStopki(spokoj)).toEqual({ tekst: 'zsynchronizowano', alarm: false })
  })

  it('trzyma kolejność pierwszeństwa', () => {
    expect(stanStopki(wszystko)).toEqual({ tekst: 'pobieram…', alarm: false })
    const bezPobierania = { ...wszystko, pobieranie: false }
    expect(stanStopki(bezPobierania)).toEqual({ tekst: 'nie połączono', alarm: true })
    const polaczony = { ...bezPobierania, skonfigurowano: true }
    expect(stanStopki(polaczony)).toEqual({ tekst: '2 błędy', alarm: true })
    const bezOdrzuconych = { ...polaczony, bledow: 0 }
    expect(stanStopki(bezOdrzuconych)).toEqual({ tekst: '3 w kolejce', alarm: true })
  })

  it('pusta kolejka, ale nieudane wysłanie lub pobranie', () => {
    const blad = { tekst: 'błąd synchronizacji', alarm: true }
    expect(stanStopki({ ...spokoj, ostatniBlad: 'brak sieci' })).toEqual(blad)
    expect(stanStopki({ ...spokoj, bladPobierania: 'brak sieci' })).toEqual(blad)
  })

  it('odmienia liczbę błędów', () => {
    const tekst = (bledow: number) => stanStopki({ ...spokoj, bledow }).tekst
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 112].map(tekst)).toEqual([
      '1 błąd',
      '2 błędy',
      '4 błędy',
      '5 błędów',
      '11 błędów',
      '12 błędów',
      '14 błędów',
      '21 błędów',
      '22 błędy',
      '25 błędów',
      '112 błędów',
    ])
  })
})

describe('opisWersji', () => {
  it('skleja wersję i datę builda', () => {
    expect(opisWersji('1.2.3', '2024-03-05T12:00:00.000Z')).toBe('v1.2.3 · 05.03.2024')
  })
})

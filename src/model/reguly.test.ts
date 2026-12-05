import { describe, expect, it } from 'vitest'
import { bledyRundy, czyRundyBezLuk, statusZPunktow } from './reguly.ts'
import { DOMYSLNE_PROGI } from './typy.ts'

describe('statusZPunktow', () => {
  it.each([
    [-100, 'super_win'],
    [-50, 'win'],
    [2, 'wyjscie'],
    [80, 'wyjscie'],
    [81, 'bez_wyjscia'],
    [300, 'bez_wyjscia'],
  ])('%i → %s', (punkty, status) => {
    expect(statusZPunktow(punkty, DOMYSLNE_PROGI)).toBe(status)
  })

  it.each([0, 1, -1, -49, 301, 10.5])('blokuje %d', (punkty) => {
    expect(statusZPunktow(punkty, DOMYSLNE_PROGI)).toBeNull()
  })

  it('używa progów grupy', () => {
    const progi = { ...DOMYSLNE_PROGI, wyjscieDo: 50, bezWyjsciaOd: 51 }
    expect(statusZPunktow(60, progi)).toBe('bez_wyjscia')
  })
})

describe('bledyRundy', () => {
  it('poprawna runda – jeden zwycięzca', () => {
    expect(bledyRundy([-50, 12, 150], DOMYSLNE_PROGI)).toEqual([])
  })

  it('brak zwycięzcy', () => {
    expect(bledyRundy([5, 12, 150], DOMYSLNE_PROGI)).toHaveLength(1)
  })

  it('dwóch zwycięzców', () => {
    expect(bledyRundy([-50, -100, 150], DOMYSLNE_PROGI)).toHaveLength(1)
  })

  it('brak punktów i niedozwolone punkty', () => {
    expect(bledyRundy([-50, null, 400], DOMYSLNE_PROGI)).toHaveLength(2)
  })
})

describe('czyRundyBezLuk', () => {
  it('1..n w dowolnej kolejności', () => expect(czyRundyBezLuk([2, 1, 3])).toBe(true))
  it('luka', () => expect(czyRundyBezLuk([1, 3])).toBe(false))
  it('powtórzenie', () => expect(czyRundyBezLuk([1, 1, 2])).toBe(false))
  it('nie od 1', () => expect(czyRundyBezLuk([2, 3])).toBe(false))
})

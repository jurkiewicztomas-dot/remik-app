import { describe, expect, it } from 'vitest'
import { liczbaRund, miejsca, sumyGraczy } from './obliczenia.ts'
import { ALFABET_ID, idZBajtow, losoweId } from './id.ts'

// Fikcyjni gracze: ala, bartek, celina, darek
const wyniki = [
  { nrRundy: 1, graczId: 'ala', punkty: -50 },
  { nrRundy: 1, graczId: 'bartek', punkty: 20 },
  { nrRundy: 1, graczId: 'celina', punkty: 100 },
  { nrRundy: 1, graczId: 'darek', punkty: 30 },
  { nrRundy: 2, graczId: 'ala', punkty: 90 },
  { nrRundy: 2, graczId: 'bartek', punkty: 20 },
  { nrRundy: 2, graczId: 'celina', punkty: -100 },
  { nrRundy: 2, graczId: 'darek', punkty: 10 },
]

describe('sumy i miejsca', () => {
  it('sumuje punkty gracza ze wszystkich rund', () => {
    expect(Object.fromEntries(sumyGraczy(wyniki))).toEqual({ ala: 40, bartek: 40, celina: 0, darek: 40 })
  })

  it('remis daje ranking 1, 2, 2, 2', () => {
    expect(Object.fromEntries(miejsca(sumyGraczy(wyniki)))).toEqual({ celina: 1, ala: 2, bartek: 2, darek: 2 })
  })

  it('ranking „1, 1, 3, 4”', () => {
    const sumy = new Map([['a', 10], ['b', 10], ['c', 20], ['d', 30]])
    expect([...miejsca(sumy).values()]).toEqual([1, 1, 3, 4])
  })

  it('liczy rundy', () => {
    expect(liczbaRund(wyniki)).toBe(2)
  })
})

describe('ID', () => {
  it('losowe ID ma przedrostek i 10 znaków z alfabetu', () => {
    const id = losoweId('ga_')
    expect(id).toMatch(new RegExp(`^ga_[${ALFABET_ID}]{10}$`))
  })

  it('te same bajty → to samo ID (deterministyczne w imporcie)', () => {
    const bajty = new Uint8Array([0, 1, 2, 3, 31, 32, 33, 255, 100, 200])
    expect(idZBajtow('gc_', bajty)).toBe('gc_0123z01z48')
  })
})

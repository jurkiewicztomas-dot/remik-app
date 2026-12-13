import { describe, expect, it } from 'vitest'
import {
  FIGURY,
  czyMoznaZatwierdzic,
  dodajKarte,
  oznaczDuplikaty,
  policzKarty,
  potwierdzKarte,
  usunKarte,
  wartoscFigury,
  zmienFigure,
} from './punktyKart.ts'
import type { Figura, Karta, Kolor } from './punktyKart.ts'

const karta = (figura: Figura, kolor?: Kolor, niepewna = false): Karta => ({ figura, kolor, niepewna })
const dwojki = (ile: number): Karta[] => Array.from({ length: ile }, () => karta('2', 'pik'))

describe('wartość figury', () => {
  it.each<[Figura, number]>([
    ['A', 11],
    ['2', 2],
    ['3', 3],
    ['4', 4],
    ['5', 5],
    ['6', 6],
    ['7', 7],
    ['8', 8],
    ['9', 9],
    ['10', 10],
    ['J', 10],
    ['Q', 10],
    ['K', 10],
    ['JOKER', 30],
  ])('%s = %i', (figura, punkty) => {
    expect(wartoscFigury(figura)).toBe(punkty)
  })

  it('lista figur jest pełna', () => {
    expect(FIGURY).toHaveLength(14)
  })
})

describe('suma i dopłata', () => {
  it('pusta lista = 0', () => {
    expect(policzKarty([])).toEqual({ liczbaKart: 0, liczbaNiepewnych: 0, punktyKart: 0, doplata: 0, suma: 0 })
  })

  it('sumuje różne karty', () => {
    // 11 + 10 + 7 + 30
    expect(policzKarty([karta('A'), karta('Q'), karta('7'), karta('JOKER')]).suma).toBe(58)
  })

  it('12 kart – bez dopłaty', () => {
    expect(policzKarty(dwojki(12))).toMatchObject({ liczbaKart: 12, punktyKart: 24, doplata: 0, suma: 24 })
  })

  it('13 kart – dopłata 50', () => {
    expect(policzKarty(dwojki(13))).toMatchObject({ liczbaKart: 13, punktyKart: 26, doplata: 50, suma: 76 })
  })

  it('powyżej 13 kart dopłata jest jedna', () => {
    expect(policzKarty(dwojki(20))).toMatchObject({ punktyKart: 40, doplata: 50, suma: 90 })
  })
})

describe('karta niepewna', () => {
  it('nie wlicza się do sumy', () => {
    const wynik = policzKarty([karta('K', 'kier'), karta('9', 'pik', true)])
    expect(wynik).toMatchObject({ liczbaKart: 2, liczbaNiepewnych: 1, punktyKart: 10, suma: 10 })
  })

  it('po poprawieniu przez użytkownika się wlicza', () => {
    expect(policzKarty([karta('K', 'kier'), karta('6', 'pik')]).suma).toBe(16)
  })

  it('liczy się do 13 kart, choć jej punkty nie', () => {
    const wynik = policzKarty([...dwojki(12), karta('A', 'karo', true)])
    expect(wynik).toMatchObject({ liczbaKart: 13, punktyKart: 24, doplata: 50, suma: 74 })
  })
})

describe('duplikaty', () => {
  it('oznacza wszystkie egzemplarze tej samej figury i koloru', () => {
    const karty = [karta('7', 'pik'), karta('7', 'kier'), karta('8', 'pik'), karta('7', 'pik'), karta('7', 'pik')]
    expect(oznaczDuplikaty(karty)).toEqual([true, false, false, true, true])
  })

  it('niczego nie usuwa – duplikaty liczą się do sumy', () => {
    const karty = [karta('K', 'trefl'), karta('K', 'trefl')]
    expect(policzKarty(karty)).toMatchObject({ liczbaKart: 2, suma: 20 })
  })

  it('dwa Jokery są oznaczone, z kolorem „brak” i bez koloru', () => {
    expect(oznaczDuplikaty([karta('JOKER', 'brak'), karta('JOKER')])).toEqual([true, true])
  })

  it('bez znanego koloru zwykłej karty nie oznacza', () => {
    const karty = [karta('5'), karta('5'), karta('5', 'brak'), karta('5', 'brak')]
    expect(oznaczDuplikaty(karty)).toEqual([false, false, false, false])
  })

  it('karta niepewna też może być oznaczona', () => {
    expect(oznaczDuplikaty([karta('6', 'karo'), karta('6', 'karo', true)])).toEqual([true, true])
  })
})

describe('poprawianie listy', () => {
  const start: Karta[] = [karta('6', 'pik', true), karta('K', 'kier')]

  it('zmiana figury zdejmuje „?” i zostawia kolor; stara lista bez zmian', () => {
    const nowa = zmienFigure(start, 0, '9')
    expect(nowa[0]).toEqual({ figura: '9', kolor: 'pik', niepewna: false })
    expect(nowa[1]).toBe(start[1])
    expect(start[0].niepewna).toBe(true)
  })

  it('oznaczenie Jokera zdejmuje kolor', () => {
    expect(zmienFigure(start, 1, 'JOKER')[1]).toEqual({ figura: 'JOKER', kolor: 'brak', niepewna: false })
  })

  it('potwierdzenie zdejmuje „?” i uwagę, figura zostaje', () => {
    const zUwaga: Karta[] = [{ figura: '6', kolor: 'pik', niepewna: true, uwaga: '6 albo 9' }]
    expect(potwierdzKarte(zUwaga, 0)).toEqual([{ figura: '6', kolor: 'pik', niepewna: false }])
  })

  it('usuwanie i dodawanie', () => {
    expect(usunKarte(start, 0)).toEqual([start[1]])
    expect(dodajKarte(start, 'A')[2]).toEqual({ figura: 'A', kolor: 'brak', niepewna: false })
  })

  it('zatwierdzić można tylko niepustą listę bez kart „?”', () => {
    expect(czyMoznaZatwierdzic([])).toBe(false)
    expect(czyMoznaZatwierdzic(start)).toBe(false)
    expect(czyMoznaZatwierdzic(potwierdzKarte(start, 0))).toBe(true)
  })
})

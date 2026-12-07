// Pozycje w grach (krok 4e) na fikcyjnych grach; wyniki policzone ręcznie w komentarzach.
import { describe, expect, it } from 'vitest'
import { widokGry } from '../wpisRundy.ts'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { POZYCJE, policzStatystyki } from './silnik.ts'
import type { Statystyki } from './silnik.ts'
import { tabelaGraczy } from './tabela.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, gracze: string[], rundy: (number | null)[][], reszta: Partial<OpisGry> = {}): OpisGry => ({
  id, grupa: 'gr_1', data: '2024-06-01', miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy, ...reszta,
})
const policz = (gry: OpisGry[]) => policzStatystyki(przygotujGry(zbudujDane(gry)))
const gracz = (s: Statystyki, id: string) => s.gracze.find((g) => g.graczId === `gc_${id}`)!
/** [1., 2., 3., ostatnia] – liczby gier */
const liczby = (s: Statystyki, id: string) => POZYCJE.map((p) => gracz(s, id).pozycje[p].liczba)
const wierszePozycji = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  const sekcja = tabelaGraczy(policzStatystyki(przygotujGry(dane)), dane).sekcje.find((x) => x.sekcja === 'pozycje')!
  // Bez średniej pozycji i comebacków – tu sprawdzamy same cztery pozycje
  return sekcja.wiersze.filter((w) => w.opis.klucz.startsWith('pozycja_'))
}

describe('pozycje w grach', () => {
  it('remis „1, 1, 3”: obaj liderzy mają 1. pozycję, nikt nie ma 2.', () => {
    // Sumy: A = −50 + 30 = −20, B = 30 − 50 = −20, C = 90 + 90 = 180 → pozycje A 1, B 1, C 3
    const s = policz([gra('ga_1', ['a', 'b', 'c'], [[-50, 30, 90], [30, -50, 90]])])
    expect(liczby(s, 'a')).toEqual([1, 0, 0, 0])
    expect(liczby(s, 'b')).toEqual([1, 0, 0, 0])
    expect(liczby(s, 'c')).toEqual([0, 0, 1, 1]) // 3 graczy: 3. pozycja i ostatnia to ta sama gra
  })

  it('ostatnia ex aequo: obaj z najwyższą sumą', () => {
    // Sumy: A = −50, B = 40, C = 40 → pozycje 1, 2, 2; najgorsza zajęta pozycja = 2
    const s = policz([gra('ga_1', ['a', 'b', 'c'], [[-50, 40, 40]])])
    expect(liczby(s, 'b')).toEqual([0, 1, 0, 1])
    expect(liczby(s, 'c')).toEqual([0, 1, 0, 1])
  })

  it('gra 2-osobowa: przegrany ma 2. pozycję i ostatnią (zamierzone podwójne zaliczenie)', () => {
    const s = policz([gra('ga_1', ['a', 'b'], [[-50, 40]])])
    expect(liczby(s, 'a')).toEqual([1, 0, 0, 0])
    expect(liczby(s, 'b')).toEqual([0, 1, 0, 1])
  })

  it('wszyscy z tą samą sumą: każdy jest i 1., i ostatni', () => {
    const s = policz([gra('ga_1', ['a', 'b'], [[40, 40]])])
    expect(liczby(s, 'a')).toEqual([1, 0, 0, 1])
  })

  it('procent od liczby gier gracza; gracz w dwóch grupach sumuje obie', () => {
    // A: 4 gry (3 w Grupie 1, 1 w Grupie 2), 1. pozycja w 3 → 75%; B: 3 gry, 1. w 1 → 33,3%; E: 1 gra, 1. w 0
    const gry = [
      gra('ga_1', ['a', 'b'], [[-50, 40]]),
      gra('ga_2', ['a', 'b'], [[-50, 40]]),
      gra('ga_3', ['a', 'b'], [[40, -50]]),
      gra('ga_4', ['a', 'e'], [[-50, 40]], { grupa: 'gr_2' }),
    ]
    const s = policz(gry)
    expect(gracz(s, 'a').pozycje.pierwsza).toMatchObject({ liczba: 3, udzial: 0.75 })
    expect(gracz(s, 'a').pozycje.ostatnia).toMatchObject({ liczba: 1, udzial: 0.25 })

    const [pierwsza] = wierszePozycji(gry)
    const komorka = (id: string) => pierwsza.komorki.find((k) => k.graczId === `gc_${id}`)!
    expect(komorka('a')).toMatchObject({ tekst: '75,0%', liczba: 3 })
    expect(komorka('b')).toMatchObject({ tekst: '33,3%', liczba: 1 })
    expect(komorka('e')).toMatchObject({ tekst: '0,0%', liczba: 0 })
    expect(komorka('e').gry).toBeUndefined() // zero gier – nie ma czego pokazać po dotknięciu
  })

  it('kierunki: 1. więcej lepiej, ostatnia mniej lepiej, 2. i 3. bez wyróżnień', () => {
    // A wygrywa obie gry, B zawsze 2., C zawsze 3. (ostatni). Kolumny wg średniej: A, B, C
    const wiersze = wierszePozycji([
      gra('ga_1', ['a', 'b', 'c'], [[-50, 20, 90]]),
      gra('ga_2', ['a', 'b', 'c'], [[-50, 20, 90]]),
    ])
    expect(wiersze.map((w) => w.komorki.map((k) => k.wyroznienie))).toEqual([
      ['najlepszy', 'najgorszy', 'najgorszy'],
      [undefined, undefined, undefined],
      [undefined, undefined, undefined],
      ['najlepszy', 'najlepszy', 'najgorszy'],
    ])
  })

  it('lista gier na pozycji: od najnowszej, z lokatą', () => {
    const s = policz([
      gra('ga_1', ['a', 'b'], [[40, -50]], { data: '2024-01-01' }),
      gra('ga_2', ['a', 'b', 'c'], [[90, -50, 20]], { data: '2024-02-01', miejsce: 'lk_y' }),
    ])
    expect(gracz(s, 'a').pozycje.ostatnia.gry).toEqual([
      { graId: 'ga_2', data: '2024-02-01', lokalizacjaId: 'lk_y', pozycja: 3 },
      { graId: 'ga_1', data: '2024-01-01', lokalizacjaId: 'lk_x', pozycja: 2 },
    ])
  })

  it('gracz bez rund: gry się liczą, pozycji brak, udziały puste', () => {
    // C w składzie obu gier bez wyników
    const s = policz([gra('ga_1', ['a', 'b', 'c'], [[-50, 40, null]]), gra('ga_2', ['a', 'c'], [[-50, null]])])
    expect(gracz(s, 'c')).toMatchObject({ gier: 2, rund: 0 })
    expect(liczby(s, 'c')).toEqual([0, 0, 0, 0])
    expect(gracz(s, 'c').pozycje.pierwsza.udzial).toBeNull()
  })

  it('gra bez wyników jednego gracza liczy się do mianownika jego procentów', () => {
    // B: 2 gry w składzie, wyniki tylko w pierwszej (tam 1. pozycja) → 50%
    const s = policz([gra('ga_1', ['a', 'b'], [[40, -50]]), gra('ga_2', ['a', 'b'], [[-50, null]])])
    expect(gracz(s, 'b').pozycje.pierwsza).toMatchObject({ liczba: 1, udzial: 0.5 })
  })

  it('nie liczą się gry w toku, usunięte i cofnięte rundy', () => {
    // Liczy się tylko ga_1 bez cofniętej rundy: A = −50 (1.), B = 40
    const s = policz([
      gra('ga_1', ['a', 'b'], [[-50, 40]], { usunietaRunda: [300, -100] }),
      gra('ga_2', ['a', 'b'], [[40, -50]], { status: 'w_toku' }),
      gra('ga_3', ['a', 'b'], [[40, -50]], { usunieta: true }),
    ])
    expect(liczby(s, 'a')).toEqual([1, 0, 0, 0])
    expect(gracz(s, 'a').gier).toBe(1)
  })

  it('zgodność z Podsumowaniem ekranu gry: te same pozycje', () => {
    // Sumy: A = 20 − 50 = −30, B = −50 + 20 = −30, C = 90 + 5 = 95, D = 5 + 90 = 95 → 1, 1, 3, 3
    const dane = zbudujDane([
      gra('ga_1', ['a', 'b', 'c', 'd'], [[20, -50, 90, 5], [-50, 20, 5, 90]], { przyStole: true }),
    ])
    const [doStatystyk] = przygotujGry(dane)
    const widok = widokGry(dane, 'ga_1')
    if ('blad' in widok) throw new Error(widok.blad)
    const ekran = new Map(widok.gracze.map((g) => [g.graczId, g.miejsce]))
    expect([...ekran.values()]).toEqual([1, 1, 3, 3])
    expect(doStatystyk.miejsca).toEqual(ekran)
    for (const g of policzStatystyki([doStatystyk]).gracze) {
      const { pierwsza, trzecia, ostatnia } = g.pozycje
      expect([pierwsza.liczba, trzecia.liczba, ostatnia.liczba]).toEqual(
        ekran.get(g.graczId) === 1 ? [1, 0, 0] : [0, 1, 1],
      )
    }
  })
})

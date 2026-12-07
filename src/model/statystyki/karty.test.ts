// Testy kart graczy na fikcyjnych grach; oczekiwane teksty policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { dziesiateProcenta, kartyGraczy, liczbaPL, sredniaPL } from './karty.ts'
import { policzStatystyki } from './silnik.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'

const karty = (gry: OpisGry[]) => {
  const dane = zbudujDane(gry)
  return kartyGraczy(policzStatystyki(przygotujGry(dane)), dane)
}

describe('formatowanie liczb', () => {
  it('minus „−” i przecinek', () => {
    expect([liczbaPL(-120), liczbaPL(0), liczbaPL(340)]).toEqual(['−120', '0', '340'])
    expect([sredniaPL(54), sredniaPL(92.5), sredniaPL(-33.333), sredniaPL(null)]).toEqual(['54,0', '92,5', '−33,3', '—'])
  })

  it('wartość zaokrąglona do zera nie ma minusa', () => {
    expect(sredniaPL(-0.04)).toBe('0,0')
  })
})

describe('dziesiateProcenta – udziały razem dają 100,0%', () => {
  it('trzy równe części: brakującą dziesiątą dostaje pierwsza', () => {
    expect(dziesiateProcenta([0, 1, 1, 1])).toEqual([0, 334, 333, 333])
  })

  it('brakująca dziesiąta idzie do największej reszty', () => {
    // 1/7 = 142,857…; 2/7 = 285,714…; 4/7 = 571,428… → w dół 998, dwie dziesiąte: reszty 0,857 i 0,714
    expect(dziesiateProcenta([1, 2, 4])).toEqual([143, 286, 571])
  })

  it('brak rund → same null', () => {
    expect(dziesiateProcenta([0, 0, 0, 0])).toEqual([null, null, null, null])
  })
})

describe('kartyGraczy', () => {
  // Gra z aplikacji: przy stole A(1) B(2) C(3). R1 rozdaje A, losuje C (Joker); R2 rozdaje B, losuje A;
  // R3 rozdaje C, losuje B. Sumy: A −100+40+90 = 30, B 40−50+30 = 20, C 100+10−100 = 10
  const gry: OpisGry[] = [
    {
      id: 'ga_1', grupa: 'gr_1', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_c'],
      przyStole: true, joker: [true, false, false],
      rundy: [[-100, 40, 100], [40, -50, 10], [90, 30, -100]],
    },
  ]

  it('kolejność wg rankingu średnich', () => {
    expect(karty(gry).map((k) => [k.pozycja, k.imie, k.suma])).toEqual([
      [1, 'Gracz C', '10'],
      [2, 'Gracz B', '20'],
      [3, 'Gracz A', '30'],
    ])
  })

  const JEDNA = { dlugosc: '1', od: '01.03.2024', do: '01.03.2024', okres: '01.03.2024' }

  it('komplet tekstów karty', () => {
    // Gracz A: −100 super win, 40 wyjście, 90 bez wyjścia
    expect(karty(gry)[2]).toEqual({
      graczId: 'gc_a',
      imie: 'Gracz A',
      pozycja: 3,
      porownywalny: true,
      suma: '30',
      gier: 1,
      rund: 3,
      sredniaNaRunde: '10,0',
      maxRunda: { punkty: '90', data: '01.03.2024', miejsce: 'Miejsce X', rundGry: null },
      maxGra: { punkty: '30', data: '01.03.2024', miejsce: 'Miejsce X', rundGry: 3 },
      minGra: { punkty: '30', data: '01.03.2024', miejsce: 'Miejsce X', rundGry: 3 },
      sposoby: [
        { status: 'super_win', nazwa: 'Super win', liczba: 1, procent: '33,4%' },
        { status: 'win', nazwa: 'Win', liczba: 0, procent: '0,0%' },
        { status: 'wyjscie', nazwa: 'Wyjście', liczba: 1, procent: '33,3%' },
        { status: 'bez_wyjscia', nazwa: 'Bez wyjścia', liczba: 1, procent: '33,3%' },
      ],
      wygrana: { liczba: 1, procent: '33,4%' },
      sredniaWyjscie: '40,0',
      sredniaBezWyjscia: '90,0',
      // Sumy: C 10, B 20, A 30 → A jest 3. z 3, czyli też ostatni
      pozycje: {
        pierwsza: { liczba: 0, procent: '0,0%', gry: [] },
        druga: { liczba: 0, procent: '0,0%', gry: [] },
        trzecia: { liczba: 1, procent: '100,0%', gry: [{ graId: 'ga_1', data: '01.03.2024', miejsce: 'Miejsce X', pozycja: 3 }] },
        ostatnia: { liczba: 1, procent: '100,0%', gry: [{ graId: 'ga_1', data: '01.03.2024', miejsce: 'Miejsce X', pozycja: 3 }] },
      },
      // Po jednej rundzie każdego rodzaju i jedna gra na 3. (ostatniej) pozycji
      passy: {
        wygrane: JEDNA,
        wyjscie: JEDNA,
        bez_wyjscia: JEDNA,
        pierwsza: null,
        druga: null,
        trzecia: JEDNA,
        ostatnia: JEDNA,
      },
      joker: { losowal: '1', wylosowal: '0', procent: '0,0%' },
      forma: { pozycje: [{ pozycja: 3, ostatnia: true }], wygrane: '1', superWin: '1', win: '0', suma: '30' },
      trend: null, // jedna gra
      sredniaPozycja: '3,0',
      regularnosc: '80,4', // √(3 · 19 700 − 30²) / 3 = √58 200 / 3
      comebacki: '0', // po 1. rundzie ostatni był C, nie A
      // A rozdawał w rundzie 1: wygrał A (−100), najwięcej miał C (100)
      gdyRozdawal: {
        rund: 1,
        wygrywa: { imiona: 'Gracz A', liczba: 1 },
        najwiecejPunktow: { imiona: 'Gracz C', liczba: 1 },
      },
      // Sumy C 10, B 20, A 30 → obaj byli wyżej; kolejność jak w rankingu, jedna gra to za mało na ocenę
      rywale: [
        { graczId: 'gc_c', imie: 'Gracz C', wyzej: 0, nizej: 1, remisy: 0, gier: 1, maloGier: true, ocena: null },
        { graczId: 'gc_b', imie: 'Gracz B', wyzej: 0, nizej: 1, remisy: 0, gier: 1, maloGier: true, ocena: null },
      ],
    })
  })

  it('Joker wylosowany', () => {
    expect(karty(gry)[0].joker).toEqual({ losowal: '1', wylosowal: '1', procent: '100,0%' }) // Gracz C
  })

  it('historia bez miejsca rozgrywek i bez Jokera; gracz bez rund ma same „—”', () => {
    const [a, e, f] = karty([
      { id: 'ga_2', grupa: 'gr_2', data: '2024-02-05', miejsce: null, gracze: ['gc_a', 'gc_e', 'gc_f'], rundy: [[-50, 300, null]] },
    ])
    expect(a.suma).toBe('−50')
    expect(a.maxRunda).toEqual({ punkty: '−50', data: '05.02.2024', miejsce: '—', rundGry: null })
    expect(a.joker).toEqual({ losowal: '—', wylosowal: '—', procent: '—' })
    expect(e.imie).toBe('Gracz E')
    expect(f).toMatchObject({
      imie: 'Gracz F',
      gier: 1,
      rund: 0,
      sredniaNaRunde: '—',
      maxRunda: { punkty: '—', data: null, miejsce: null, rundGry: null },
      maxGra: { punkty: '—', data: null, miejsce: null, rundGry: null },
      minGra: { punkty: '—', data: null, miejsce: null, rundGry: null },
      wygrana: { liczba: 0, procent: '—' },
      sredniaWyjscie: '—',
    })
    expect(f.sposoby.map((s) => s.procent)).toEqual(['—', '—', '—', '—'])
  })

  it('remis w rankingu: ta sama pozycja, karty alfabetycznie po imieniu', () => {
    const wynik = karty([
      // D i B po 40, A −50
      { id: 'ga_3', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_y', gracze: ['gc_d', 'gc_b', 'gc_a'], rundy: [[40, 40, -50]] },
    ])
    expect(wynik.map((k) => [k.pozycja, k.imie])).toEqual([[1, 'Gracz A'], [2, 'Gracz B'], [2, 'Gracz D']])
  })

  it('brak gier → brak kart', () => {
    expect(karty([])).toEqual([])
  })
})

describe('widok grupy: filtr + karty', () => {
  // Grupa 1 (członkowie A–D) gra z gościem E z Grupy 2; druga gra należy do Grupy 2, trzecia jest w toku
  const dane = zbudujDane([
    { id: 'ga_4', grupa: 'gr_1', data: '2024-04-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_e'], rundy: [[-50, 40, 100]] },
    { id: 'ga_5', grupa: 'gr_2', data: '2024-04-02', miejsce: 'lk_y', gracze: ['gc_a', 'gc_e', 'gc_f'], rundy: [[300, -100, 10]] },
    { id: 'ga_6', grupa: 'gr_1', data: '2024-04-03', miejsce: 'lk_x', gracze: ['gc_c', 'gc_d'], rundy: [[-50, 20]], status: 'w_toku' },
  ])
  const widok = (grupaId: string) => {
    const wynik = policzStatystyki(filtrujGry(przygotujGry(dane), { grupaIds: [grupaId] }))
    return { gier: wynik.gier, rund: wynik.rund, karty: kartyGraczy(wynik, dane).map((x) => [x.pozycja, x.imie, x.suma]) }
  }

  it('gość spoza grupy jest na liście; gry innej grupy i w toku się nie liczą', () => {
    expect(widok('gr_1')).toEqual({
      gier: 1,
      rund: 1,
      karty: [[1, 'Gracz A', '−50'], [2, 'Gracz B', '40'], [3, 'Gracz E', '100']],
    })
  })

  it('grupa bez zakończonych gier → zero gier i brak kart', () => {
    expect(widok('gr_brak')).toEqual({ gier: 0, rund: 0, karty: [] })
  })
})

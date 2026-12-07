// Testy silnika statystyk na fikcyjnych grach. Wszystkie oczekiwane liczby policzone ręcznie
// (rachunki w komentarzach), żeby test sprawdzał definicje z docs/statystyki.md, a nie sam siebie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { policzStatystyki, progPorownan } from './silnik.ts'
import type { StatystykiGracza } from './silnik.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'

// Grupa 1: Gracz A, B, C, D. Grupa 2: Gracz A, E, F (A gra w dwóch grupach).
const GRY: OpisGry[] = [
  {
    // Gra z aplikacji: przy stole A(1) B(2) C(3) D(4). R1: rozdaje A, losuje D (Joker!). R2: rozdaje B, losuje A.
    // Sumy: A −50+30 = −20, B 40−100 = −60, C 85+100 = 185, D 20+5 = 25 → miejsca B1 A2 D3 C4
    id: 'ga_1', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_c', 'gc_d'],
    przyStole: true, joker: [true, false],
    rundy: [[-50, 40, 85, 20], [30, -100, 100, 5]],
    usunietaRunda: [300, -50, 300, 300], // cofnięta runda 3 – nie liczy się
  },
  {
    // Historia, skład inny niż grupa (bez D). Sumy: A 40−50 = −10, B 40+40 = 80, C −50+40 = −10 → A1 C1 B3
    id: 'ga_2', grupa: 'gr_1', data: '2024-02-05', miejsce: 'lk_y', gracze: ['gc_a', 'gc_b', 'gc_c'],
    rundy: [[40, 40, -50], [-50, 40, 40]],
  },
  {
    // Grupa 2. F jest w składzie, ale nie ma żadnego wyniku (gracz bez rund). Sumy: A 300, E −50, F 0
    id: 'ga_3', grupa: 'gr_2', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_e', 'gc_f'],
    rundy: [[300, -50, null]],
  },
  // Gra w toku i gra usunięta – nie liczą się
  { id: 'ga_4', grupa: 'gr_1', data: '2024-04-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], status: 'w_toku', rundy: [[-50, 300]] },
  { id: 'ga_5', grupa: 'gr_1', data: '2024-04-02', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], usunieta: true, rundy: [[-50, 300]] },
]

const gry = przygotujGry(zbudujDane(GRY))
const gracz = (s: { gracze: StatystykiGracza[] }, id: string) => s.gracze.find((g) => g.graczId === `gc_${id}`)!
const ranking = (s: { gracze: StatystykiGracza[] }) => s.gracze.map((g) => [g.graczId.slice(3), g.pozycja])

describe('policzStatystyki – wszystkie gry (Globalne)', () => {
  const s = policzStatystyki(gry)

  it('liczba gier i rund zbioru: tylko zakończone gry, bez usuniętych rund', () => {
    expect(s.gier).toBe(3) // ga_1, ga_2, ga_3
    expect(s.rund).toBe(5) // 2 + 2 + 1
  })

  it('ranking wg średniej na rundę; gracz bez rund bez pozycji, na końcu', () => {
    // E −50/1 = −50, B 20/4 = 5, D 25/2 = 12,5, C 175/4 = 43,75, A 270/5 = 54, F bez rund
    expect(ranking(s)).toEqual([['e', 1], ['b', 2], ['d', 3], ['c', 4], ['a', 5], ['f', null]])
  })

  it('Gracz A (dwie grupy = jeden gracz): komplet statystyk', () => {
    // Rundy A: −50 win, 30 wyjście, 40 wyjście, −50 win, 300 bez wyjścia
    expect(gracz(s, 'a')).toEqual({
      graczId: 'gc_a',
      gier: 3,
      rund: 5,
      suma: 270,
      pozycja: 5,
      porownywalny: true,
      porownywalnyJoker: true,
      sredniaNaRunde: 54,
      sposoby: {
        super_win: { liczba: 0, udzial: 0 },
        win: { liczba: 2, udzial: 0.4 },
        wyjscie: { liczba: 2, udzial: 0.4 },
        bez_wyjscia: { liczba: 1, udzial: 0.2 },
      },
      wygrana: { liczba: 2, udzial: 0.4 },
      srednia: { wyjscie: 35, bezWyjscia: 300 },
      maxRunda: { punkty: 300, graId: 'ga_3', data: '2024-03-01', lokalizacjaId: 'lk_x' },
      maxGra: { punkty: 300, graId: 'ga_3', data: '2024-03-01', lokalizacjaId: 'lk_x', rundGry: 1 },
      // Sumy A w grach: −20, −10, 300
      minGra: { punkty: -20, graId: 'ga_1', data: '2024-01-10', lokalizacjaId: 'lk_x', rundGry: 2 },
      // Pozycje A: ga_1 2. z 4; ga_2 1. (remis); ga_3 3. z 3 (F bez rund ma sumę 0), czyli też ostatni
      pozycje: {
        pierwsza: { liczba: 1, udzial: 1 / 3, gry: [{ graId: 'ga_2', data: '2024-02-05', lokalizacjaId: 'lk_y', pozycja: 1 }] },
        druga: { liczba: 1, udzial: 1 / 3, gry: [{ graId: 'ga_1', data: '2024-01-10', lokalizacjaId: 'lk_x', pozycja: 2 }] },
        trzecia: { liczba: 1, udzial: 1 / 3, gry: [{ graId: 'ga_3', data: '2024-03-01', lokalizacjaId: 'lk_x', pozycja: 3 }] },
        ostatnia: { liczba: 1, udzial: 1 / 3, gry: [{ graId: 'ga_3', data: '2024-03-01', lokalizacjaId: 'lk_x', pozycja: 3 }] },
      },
      // Passy A: wyjście w rundzie 2 ga_1 i rundzie 1 ga_2 (razem 2); wygrane pojedyncze → najnowsza (ga_2)
      passy: {
        wygrane: { dlugosc: 1, od: '2024-02-05', do: '2024-02-05' },
        wyjscie: { dlugosc: 2, od: '2024-01-10', do: '2024-02-05' },
        bez_wyjscia: { dlugosc: 1, od: '2024-03-01', do: '2024-03-01' },
        pierwsza: { dlugosc: 1, od: '2024-02-05', do: '2024-02-05' },
        druga: { dlugosc: 1, od: '2024-01-10', do: '2024-01-10' },
        trzecia: { dlugosc: 1, od: '2024-03-01', do: '2024-03-01' },
        ostatnia: { dlugosc: 1, od: '2024-03-01', do: '2024-03-01' },
      },
      joker: { losowal: 1, wylosowal: 0, udzial: 0 },
      sredniaPozycja: 2, // pozycje 2, 1, 3
      // Zbiór ma 3 gry, więc okno formy to wszystkie
      forma: {
        graczId: 'gc_a',
        pozycje: [{ pozycja: 2, ostatnia: false }, { pozycja: 1, ostatnia: false }, { pozycja: 3, ostatnia: true }],
        wygraneRundy: 2,
        superWin: 0,
        win: 2,
        suma: 270,
        gier: 3,
        sredniaPozycja: 2,
      },
      trend: null, // tylko 3 gry
      // pod pierwiastkiem: 5 · 97 500 − 270² = 414 600; √414 600 / 5 = √16 584
      regularnosc: expect.closeTo(128.779, 3),
      // ga_2: po 1. rundzie A i B po 40 (ostatni ex aequo), na koniec A na 1. pozycji
      comebacki: 1,
      // Tylko ga_1 ma rozdającego; A rozdaje w rundzie 1: wygrywa A (−50), najwięcej ma C (85)
      gdyRozdawal: { rund: 1, wygrywa: { liczba: 1, graczIds: ['gc_a'] }, najwiecejPunktow: { liczba: 1, graczIds: ['gc_c'] } },
      // ga_1: B wyżej, A nad C i D; ga_2: A nad B, remis z C; ga_3: E wyżej, F bez rund (nie jest rywalem)
      rywale: [
        { rywalId: 'gc_b', wyzej: 1, nizej: 1, remisy: 0 },
        { rywalId: 'gc_c', wyzej: 1, nizej: 0, remisy: 1 },
        { rywalId: 'gc_d', wyzej: 1, nizej: 0, remisy: 0 },
        { rywalId: 'gc_e', wyzej: 0, nizej: 1, remisy: 0 },
      ],
    })
  })

  it('cztery udziały sposobów sumują się do 100%, wygrana = super win + win', () => {
    for (const g of s.gracze.filter((x) => x.rund > 0)) {
      const suma = Object.values(g.sposoby).reduce((a, u) => a + u.udzial!, 0)
      expect(suma).toBeCloseTo(1)
      expect(g.wygrana.liczba).toBe(g.sposoby.super_win.liczba + g.sposoby.win.liczba)
    }
  })

  it('Gracz B: super win, średnia przy wyjściu, brak rund bez wyjścia', () => {
    // Rundy B: 40, −100, 40, 40 → suma 20; wyjście 3 × 40
    const b = gracz(s, 'b')
    expect([b.gier, b.rund, b.suma]).toEqual([2, 4, 20])
    expect(b.sposoby.super_win).toEqual({ liczba: 1, udzial: 0.25 })
    expect(b.wygrana).toEqual({ liczba: 1, udzial: 0.25 })
    expect(b.srednia).toEqual({ wyjscie: 40, bezWyjscia: null })
  })

  it('maksymalna runda: remis (40 w ga_1 i dwa razy w ga_2) → najnowsza gra', () => {
    expect(gracz(s, 'b').maxRunda).toEqual({ punkty: 40, graId: 'ga_2', data: '2024-02-05', lokalizacjaId: 'lk_y' })
    // wynik nie zależy od kolejności gier na wejściu
    expect(gracz(policzStatystyki([...gry].reverse()), 'b').maxRunda?.graId).toBe('ga_2')
  })

  it('najwyższa suma w jednej grze', () => {
    expect(gracz(s, 'b').maxGra).toMatchObject({ punkty: 80, graId: 'ga_2', rundGry: 2 }) // −60 w ga_1, 80 w ga_2
    expect(gracz(s, 'c').maxGra).toMatchObject({ punkty: 185, graId: 'ga_1' }) // 185 i −10
  })

  it('najniższa suma w jednej grze', () => {
    expect(gracz(s, 'b').minGra).toMatchObject({ punkty: -60, graId: 'ga_1', rundGry: 2 }) // −60 i 80
    expect(gracz(s, 'c').minGra).toMatchObject({ punkty: -10, graId: 'ga_2' }) // 185 i −10
  })

  it('najniższa suma: remis → najnowsza gra, bez względu na kolejność na wejściu', () => {
    const rowne = przygotujGry(
      zbudujDane([
        { id: 'ga_1', grupa: 'gr_1', data: '2024-01-01', miejsce: 'lk_x', gracze: ['gc_a'], rundy: [[-50]] },
        { id: 'ga_2', grupa: 'gr_1', data: '2024-02-01', miejsce: 'lk_y', gracze: ['gc_a'], rundy: [[-50]] },
      ]),
    )
    for (const kolejnosc of [rowne, [...rowne].reverse()]) {
      expect(gracz(policzStatystyki(kolejnosc), 'a').minGra?.graId).toBe('ga_2')
    }
  })

  it('Gracz C: średnia przy bez wyjścia', () => {
    // Rundy C: 85, 100, −50, 40 → bez wyjścia (85 + 100) / 2
    const c = gracz(s, 'c')
    expect(c.srednia).toEqual({ wyjscie: 40, bezWyjscia: 92.5 })
    expect(c.maxRunda).toMatchObject({ punkty: 100, graId: 'ga_1', data: '2024-01-10' })
  })

  it('gracz bez rund: gra się liczy, reszta pusta', () => {
    expect(gracz(s, 'f')).toEqual({
      graczId: 'gc_f',
      gier: 1,
      rund: 0,
      rywale: [],
      forma: {
        graczId: 'gc_f',
        pozycje: [null, null, null],
        wygraneRundy: 0,
        superWin: 0,
        win: 0,
        suma: 0,
        gier: 0,
        sredniaPozycja: null,
      },
      suma: 0,
      pozycja: null,
      porownywalny: false,
      porownywalnyJoker: false,
      sredniaNaRunde: null,
      sposoby: {
        super_win: { liczba: 0, udzial: null },
        win: { liczba: 0, udzial: null },
        wyjscie: { liczba: 0, udzial: null },
        bez_wyjscia: { liczba: 0, udzial: null },
      },
      wygrana: { liczba: 0, udzial: null },
      srednia: { wyjscie: null, bezWyjscia: null },
      maxRunda: null,
      maxGra: null,
      minGra: null,
      pozycje: {
        pierwsza: { liczba: 0, udzial: null, gry: [] },
        druga: { liczba: 0, udzial: null, gry: [] },
        trzecia: { liczba: 0, udzial: null, gry: [] },
        ostatnia: { liczba: 0, udzial: null, gry: [] },
      },
      passy: { wygrane: null, wyjscie: null, bez_wyjscia: null, pierwsza: null, druga: null, trzecia: null, ostatnia: null },
      joker: { losowal: 0, wylosowal: 0, udzial: null },
      sredniaPozycja: null,
      trend: null,
      regularnosc: null,
      comebacki: 0,
      gdyRozdawal: { rund: 0, wygrywa: { liczba: 0, graczIds: [] }, najwiecejPunktow: { liczba: 0, graczIds: [] } },
    })
  })

  it('średnia pozycja w grze', () => {
    expect(gracz(s, 'b').sredniaPozycja).toBe(2) // 1. i 3.
    expect(gracz(s, 'c').sredniaPozycja).toBe(2.5) // 4. i 1. (remis)
    expect(gracz(s, 'e').sredniaPozycja).toBe(1)
  })

  it('regularność: odchylenie standardowe populacji, od 2 rund', () => {
    // A: cztery razy 40 → 0. B: −50, 90, −50, 90 → średnia 20, każdy wynik o 70 od niej → 70. C: jedna runda
    const wynik = policzStatystyki(
      przygotujGry(
        zbudujDane([
          { id: 'ga_1', grupa: 'gr_1', data: '2024-01-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b'], rundy: [[40, -50], [40, 90], [40, -50], [40, 90]] },
          { id: 'ga_2', grupa: 'gr_1', data: '2024-01-02', miejsce: 'lk_x', gracze: ['gc_c'], rundy: [[300]] },
        ]),
      ),
    )
    expect(['a', 'b', 'c'].map((x) => gracz(wynik, x).regularnosc)).toEqual([0, 70, null])
  })

  it('Joker: liczy tylko rundy z zapisaną informacją (gry z aplikacji)', () => {
    expect(gracz(s, 'd').joker).toEqual({ losowal: 1, wylosowal: 1, udzial: 1 }) // runda 1 ga_1
    expect(gracz(s, 'a').joker).toEqual({ losowal: 1, wylosowal: 0, udzial: 0 }) // runda 2 ga_1
    expect(gracz(s, 'b').joker.losowal).toBe(0) // ga_2 to historia – Joker nieznany
  })
})

describe('policzStatystyki – wycinki (Grupowe, Miejsca)', () => {
  it('Grupa 1: gra w innym składzie liczy się do grupy; ranking w grupie', () => {
    const s = policzStatystyki(filtrujGry(gry, { grupaIds: ['gr_1'] }))
    expect([s.gier, s.rund]).toEqual([2, 4])
    // Średnie: A (−20−10)/4 = −7,5, B (−60+80)/4 = 5, D 25/2 = 12,5, C (185−10)/4 = 43,75
    expect(ranking(s)).toEqual([['a', 1], ['b', 2], ['d', 3], ['c', 4]])
    expect([gracz(s, 'a').gier, gracz(s, 'd').gier]).toEqual([2, 1]) // D nie grał w ga_2
  })

  it('Grupa 2: Gracz A liczony tylko z gier tej grupy', () => {
    const s = policzStatystyki(filtrujGry(gry, { grupaIds: ['gr_2'] }))
    expect([s.gier, s.rund]).toEqual([1, 1])
    expect(ranking(s)).toEqual([['e', 1], ['a', 2], ['f', null]])
    expect(gracz(s, 'a')).toMatchObject({ gier: 1, rund: 1, suma: 300, sposoby: { bez_wyjscia: { liczba: 1, udzial: 1 } } })
  })

  it('dwie grupy: gracz z obu ma jeden rekord z sumami łącznymi', () => {
    const s = policzStatystyki(filtrujGry(gry, { grupaIds: ['gr_1', 'gr_2'] }))
    expect([s.gier, s.rund]).toEqual([3, 5])
    expect(s.gracze.filter((g) => g.graczId === 'gc_a')).toHaveLength(1)
    // A: Grupa 1 to −30 w 4 rundach, Grupa 2 to 300 w 1 rundzie
    expect(gracz(s, 'a')).toMatchObject({ gier: 3, rund: 5, suma: 270 })
    // Obie grupy zaznaczone = dawne Globalne
    expect(s).toEqual(policzStatystyki(gry))
  })

  it('remis w rankingu: Miejsce Y → A i C po −5 na rundę na 1. pozycji, B trzeci', () => {
    const s = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_y' }))
    expect(ranking(s)).toEqual([['a', 1], ['c', 1], ['b', 3]])
  })

  it('Miejsce X we wszystkich grupach i tylko w Grupie 1', () => {
    const wszystkie = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_x' }))
    expect([wszystkie.gier, wszystkie.rund]).toEqual([2, 3]) // ga_1 + ga_3
    const grupa = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_x', grupaIds: ['gr_1'] }))
    expect([grupa.gier, grupa.rund]).toEqual([1, 2])
    expect(ranking(grupa)).toEqual([['b', 1], ['a', 2], ['d', 3], ['c', 4]])
  })

  it('pusty zbiór gier', () => {
    expect(policzStatystyki([])).toEqual({
      gier: 0,
      rund: 0,
      gracze: [],
      rekordyGier: {
        udzialy: { wygrane: [], wyjscie: [], bez_wyjscia: [] },
        roznice: { najwieksza: [], najmniejsza_para: [], najmniejsza_calej_gry: [] },
        dlugosc: { najdluzsza: [], najkrotsza: [] },
      },
      comebacki: [],
    })
  })
})

describe('ranking według średniej na rundę (4d)', () => {
  const policz = (opisy: OpisGry[]) => policzStatystyki(przygotujGry(zbudujDane(opisy)))
  const gra = (id: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
    id, grupa: 'gr_1', data: '2024-05-01', miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
  })

  it('mniejsza suma, ale gorsza średnia → dalsza pozycja', () => {
    // A: 60 w 1 rundzie. B: 30 + 30 + 30 = 90 w 3 rundach. C: cztery razy −50
    const s = policz([
      gra('ga_1', ['a', 'c'], [[60, -50]]),
      gra('ga_2', ['b', 'c'], [[30, -50], [30, -50], [30, -50]]),
    ])
    expect(gracz(s, 'a').suma).toBeLessThan(gracz(s, 'b').suma)
    expect(ranking(s)).toEqual([['c', 1], ['b', 2], ['a', 3]])
  })

  it('remis średnich przy różnej liczbie rund: 1, 1, 3', () => {
    // A 20/2 = 10, B 40/4 = 10, C 80/2 = 40
    const s = policz([gra('ga_1', ['a', 'b', 'c'], [[10, 10, 40], [10, 10, 40], [null, 10, null], [null, 10, null]])])
    expect(ranking(s)).toEqual([['a', 1], ['b', 1], ['c', 3]])
  })

  it('próg: 20% rund najaktywniejszego, w górę, co najmniej 1', () => {
    expect([0, 1, 5, 6, 15, 16].map(progPorownan)).toEqual([1, 1, 1, 2, 3, 4])
  })

  it('poniżej progu: bez pozycji i na końcu (wg średniej), nawet z najlepszą średnią', () => {
    // A i B po 15 rund → próg 3. C: 3 rundy (równo 20%), D: 1 runda z jednej gry, E: 2 rundy
    const s = policz([
      gra('ga_1', ['a', 'b'], Array.from({ length: 15 }, () => [-50, 40])),
      gra('ga_2', ['c', 'd'], [[-100, 20], [30, null], [30, null]]),
      gra('ga_3', ['e'], [[-100], [-100]]),
    ])
    // Średnie: A −50, C (−100+30+30)/3 = −13,3, B 40; poza progiem E −100, D 20
    expect(ranking(s)).toEqual([['a', 1], ['c', 2], ['b', 3], ['e', null], ['d', null]])
    expect(s.gracze.map((g) => g.porownywalny)).toEqual([true, true, true, false, false])
  })

  it('próg Jokera liczony osobno, od liczby losowań; zero losowań to zawsze poniżej', () => {
    // ga_1: 3 graczy, 18 rund → każdy losuje 6 razy. ga_2 [d, a], 1 runda → losuje A (7). ga_3 [f, e] → losuje E (1)
    const aplikacja = (id: string, gracze: string[], rund: number): OpisGry => ({
      ...gra(id, gracze, Array.from({ length: rund }, () => gracze.map((_, i) => (i === 0 ? -50 : 40)))),
      przyStole: true,
    })
    const s = policz([aplikacja('ga_1', ['a', 'b', 'c'], 18), aplikacja('ga_2', ['d', 'a'], 1), aplikacja('ga_3', ['f', 'e'], 1)])
    // Próg Jokera: 7 losowań A → 2
    expect(['a', 'b', 'c', 'd', 'e', 'f'].map((x) => [gracz(s, x).joker.losowal, gracz(s, x).porownywalnyJoker])).toEqual([
      [7, true], [6, true], [6, true], [0, false], [1, false], [0, false],
    ])
  })
})

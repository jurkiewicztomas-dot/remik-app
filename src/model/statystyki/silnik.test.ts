// Testy silnika statystyk na fikcyjnych grach. Wszystkie oczekiwane liczby policzone ręcznie
// (rachunki w komentarzach), żeby test sprawdzał definicje z docs/statystyki.md, a nie sam siebie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { policzStatystyki } from './silnik.ts'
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
const ranking = (s: { gracze: StatystykiGracza[] }) => s.gracze.map((g) => [g.graczId.slice(3), g.miejsce])

describe('policzStatystyki – wszystkie gry (Globalne)', () => {
  const s = policzStatystyki(gry)

  it('liczba gier i rund zbioru: tylko zakończone gry, bez usuniętych rund', () => {
    expect(s.gier).toBe(3) // ga_1, ga_2, ga_3
    expect(s.rund).toBe(5) // 2 + 2 + 1
  })

  it('ranking sum: rosnąco; gracz bez rund ma sumę 0', () => {
    // A 270, B 20, C 175, D 25, E −50, F 0
    expect(ranking(s)).toEqual([['e', 1], ['f', 2], ['b', 3], ['d', 4], ['c', 5], ['a', 6]])
  })

  it('Gracz A (dwie grupy = jeden gracz): komplet statystyk', () => {
    // Rundy A: −50 win, 30 wyjście, 40 wyjście, −50 win, 300 bez wyjścia
    expect(gracz(s, 'a')).toEqual({
      graczId: 'gc_a',
      gier: 3,
      rund: 5,
      suma: 270,
      miejsce: 6,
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
      maxGra: { punkty: 300, graId: 'ga_3', data: '2024-03-01', lokalizacjaId: 'lk_x' },
      joker: { losowal: 1, wylosowal: 0, udzial: 0 },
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
    expect(gracz(s, 'b').maxGra).toMatchObject({ punkty: 80, graId: 'ga_2' }) // −60 w ga_1, 80 w ga_2
    expect(gracz(s, 'c').maxGra).toMatchObject({ punkty: 185, graId: 'ga_1' }) // 185 i −10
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
      suma: 0,
      miejsce: 2,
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
      joker: { losowal: 0, wylosowal: 0, udzial: null },
    })
  })

  it('Joker: liczy tylko rundy z zapisaną informacją (gry z aplikacji)', () => {
    expect(gracz(s, 'd').joker).toEqual({ losowal: 1, wylosowal: 1, udzial: 1 }) // runda 1 ga_1
    expect(gracz(s, 'a').joker).toEqual({ losowal: 1, wylosowal: 0, udzial: 0 }) // runda 2 ga_1
    expect(gracz(s, 'b').joker.losowal).toBe(0) // ga_2 to historia – Joker nieznany
  })
})

describe('policzStatystyki – wycinki (Grupowe, Miejsca)', () => {
  it('Grupa 1: gra w innym składzie liczy się do grupy; ranking w grupie', () => {
    const s = policzStatystyki(filtrujGry(gry, { grupaId: 'gr_1' }))
    expect([s.gier, s.rund]).toEqual([2, 4])
    // A −20−10 = −30, B −60+80 = 20, D 25, C 185−10 = 175
    expect(ranking(s)).toEqual([['a', 1], ['b', 2], ['d', 3], ['c', 4]])
    expect([gracz(s, 'a').gier, gracz(s, 'd').gier]).toEqual([2, 1]) // D nie grał w ga_2
  })

  it('Grupa 2: Gracz A liczony tylko z gier tej grupy', () => {
    const s = policzStatystyki(filtrujGry(gry, { grupaId: 'gr_2' }))
    expect([s.gier, s.rund]).toEqual([1, 1])
    expect(ranking(s)).toEqual([['e', 1], ['f', 2], ['a', 3]])
    expect(gracz(s, 'a')).toMatchObject({ gier: 1, rund: 1, suma: 300, sposoby: { bez_wyjscia: { liczba: 1, udzial: 1 } } })
  })

  it('remis w rankingu: Miejsce Y → A i C po −10 na 1. miejscu, B trzeci', () => {
    const s = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_y' }))
    expect(ranking(s)).toEqual([['a', 1], ['c', 1], ['b', 3]])
  })

  it('Miejsce X we wszystkich grupach i tylko w Grupie 1', () => {
    const wszystkie = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_x' }))
    expect([wszystkie.gier, wszystkie.rund]).toEqual([2, 3]) // ga_1 + ga_3
    const grupa = policzStatystyki(filtrujGry(gry, { lokalizacjaId: 'lk_x', grupaId: 'gr_1' }))
    expect([grupa.gier, grupa.rund]).toEqual([1, 2])
    expect(ranking(grupa)).toEqual([['b', 1], ['a', 2], ['d', 3], ['c', 4]])
  })

  it('pusty zbiór gier', () => {
    expect(policzStatystyki([])).toEqual({ gier: 0, rund: 0, gracze: [] })
  })
})

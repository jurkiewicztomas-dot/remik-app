import { describe, expect, it } from 'vitest'
import {
  czyPartyjka,
  domyslnaGrupaStala,
  domyslnaNazwaPartyjki,
  graczeDoWyboru,
  graczePartyjkowi,
  grupyStale,
  nazwaPartyjkiZajeta,
  partyjki,
  trybStartowy,
  typGrupy,
} from './partyjka.ts'
import type { DaneRemika, Gra, Grupa, GrupaGracz } from './typy.ts'

// Fikcyjne dane: dwie grupy stałe (Paczka A: Ala, Bartek; Paczka B: Celina) i dwie partyjki
// (Wakacje: Ala + znajomi Ewa, Franek; Weekend: Bartek + znajomy Gabriel).
const czas = { utworzono: '2024-01-01T12:00:00.000Z', zmieniono: '2024-01-01T12:00:00.000Z', usunieto: false }
const progi = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }
const grupa = (id: string, nazwa: string, utworzono: string, typ?: Grupa['typ']): Grupa => ({
  id, nazwa, progi, ...czas, utworzono, ...(typ ? { typ } : {}),
})
const gg = (grupaId: string, graczId: string, kolejnosc = 0): GrupaGracz => ({
  id: `${grupaId}:${graczId}`, grupaId, graczId, kolejnosc, ...czas,
})
const gra = (id: string, grupaId: string, data: string): Gra => ({
  id, grupaId, data, lokalizacjaId: null, status: 'zakonczona', ...czas, utworzono: `${data}T18:00:00.000Z`,
})

const dane: DaneRemika = {
  grupy: [
    grupa('gr_a', 'Paczka A', '2024-01-01T00:00:00.000Z'), // bez pola typ = stała (stare rekordy)
    grupa('gr_b', 'Paczka B', '2024-01-02T00:00:00.000Z', 'stala'),
    grupa('gr_wak', 'Wakacje', '2024-06-01T00:00:00.000Z', 'partyjka'),
    grupa('gr_wee', 'Weekend', '2024-07-01T00:00:00.000Z', 'partyjka'),
  ],
  gracze: ['ala', 'bartek', 'celina', 'ewa', 'franek', 'gabriel', 'sam'].map((x) => ({
    id: `gc_${x}`, imie: x[0].toUpperCase() + x.slice(1), ...czas,
  })),
  grupaGracze: [
    gg('gr_a', 'gc_ala'), gg('gr_a', 'gc_bartek', 1), gg('gr_b', 'gc_celina'),
    gg('gr_wak', 'gc_ala'), gg('gr_wak', 'gc_ewa', 1), gg('gr_wak', 'gc_franek', 2),
    gg('gr_wee', 'gc_bartek'), gg('gr_wee', 'gc_gabriel', 1),
  ],
  lokalizacje: [],
  gry: [gra('ga_1', 'gr_a', '2024-05-01'), gra('ga_2', 'gr_b', '2024-05-10'), gra('ga_3', 'gr_wak', '2024-06-02')],
  graGracze: [],
  rundyWyniki: [],
}

const ids = (l: { id: string }[]) => l.map((x) => x.id)

describe('rodzaj grupy', () => {
  it('brak pola typ = grupa stała', () => {
    expect(typGrupy(dane.grupy[0])).toBe('stala')
    expect(typGrupy(dane.grupy[2])).toBe('partyjka')
    expect(czyPartyjka(dane.grupy[0])).toBe(false)
    expect(czyPartyjka(dane.grupy[2])).toBe(true)
  })

  it('grupyStale: tylko stałe, alfabetycznie; partyjki: najnowsza pierwsza', () => {
    expect(ids(grupyStale(dane))).toEqual(['gr_a', 'gr_b'])
    expect(ids(partyjki(dane))).toEqual(['gr_wee', 'gr_wak'])
  })
})

describe('gracze do wyboru', () => {
  it('gracze partyjkowi: w partyjce i w żadnej grupie stałej (gracz grupy stałej w partyjce NIE jest partyjkowy)', () => {
    expect([...graczePartyjkowi(dane)].sort()).toEqual(['gc_ewa', 'gc_franek', 'gc_gabriel'])
  })

  it('tryb grupa: bez znajomych z partyjek (także gracz bez żadnej grupy jest widoczny)', () => {
    expect(graczeDoWyboru(dane, 'grupa').map((g) => g.imie)).toEqual(['Ala', 'Bartek', 'Celina', 'Sam'])
  })

  it('nowa partyjka: tak samo – znajomi innych partyjek nie są oferowani', () => {
    expect(graczeDoWyboru(dane, 'partyjka').map((g) => g.imie)).toEqual(['Ala', 'Bartek', 'Celina', 'Sam'])
    expect(graczeDoWyboru(dane, 'partyjka', null)).toHaveLength(4)
  })

  it('kontynuacja partyjki: dochodzą znajomi tej partyjki, a nie innych', () => {
    expect(graczeDoWyboru(dane, 'partyjka', 'gr_wak').map((g) => g.imie)).toEqual([
      'Ala', 'Bartek', 'Celina', 'Ewa', 'Franek', 'Sam',
    ])
  })

  it('partyjkaId jest ignorowane w trybie grupa', () => {
    expect(graczeDoWyboru(dane, 'grupa', 'gr_wak')).toHaveLength(4)
  })

  it('członkostwo w nieistniejącej grupie nie robi z nikogo partyjkowego', () => {
    const z = { ...dane, grupaGracze: [...dane.grupaGracze, gg('gr_zniknela', 'gc_sam')] }
    expect(graczePartyjkowi(z).has('gc_sam')).toBe(false)
  })
})

describe('domyślne wartości', () => {
  it('domyślna grupa stała: grupa ostatniej gry STAŁEJ, mimo że ostatnia gra jest w partyjce', () => {
    // ostatnia gra: ga_3 (partyjka, 2024-06-02); ostatnia stała: ga_2 w gr_b
    expect(domyslnaGrupaStala(dane)).toBe('gr_b')
  })

  it('bez gier stałych – pierwsza grupa stała alfabetycznie; bez grup stałych – null', () => {
    expect(domyslnaGrupaStala({ ...dane, gry: [gra('ga_3', 'gr_wak', '2024-06-02')] })).toBe('gr_a')
    expect(domyslnaGrupaStala({ ...dane, grupy: dane.grupy.slice(2) })).toBeNull()
  })

  it('tryb startowy = typ grupy ostatniej gry; bez gier – grupa', () => {
    expect(trybStartowy(dane)).toBe('partyjka')
    expect(trybStartowy({ ...dane, gry: dane.gry.slice(0, 2) })).toBe('grupa')
    expect(trybStartowy({ ...dane, gry: [] })).toBe('grupa')
  })

  it('domyślna nazwa partyjki z datą', () => {
    expect(domyslnaNazwaPartyjki('2026-12-16')).toBe('Partyjka 16.12.2026')
  })

  it('nazwa partyjki zajęta: bez względu na wielkość liter i spacje; grupa stała o tej nazwie nie blokuje', () => {
    expect(nazwaPartyjkiZajeta(dane, '  wakacje ')).toBe(true)
    expect(nazwaPartyjkiZajeta(dane, 'WEEKEND')).toBe(true)
    expect(nazwaPartyjkiZajeta(dane, 'Paczka A')).toBe(false)
    expect(nazwaPartyjkiZajeta(dane, '   ')).toBe(false)
  })
})

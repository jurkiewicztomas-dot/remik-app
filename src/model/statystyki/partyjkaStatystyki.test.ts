// Etap 5: partyjka nie może zmienić statystyk grup stałych (dane fikcyjne).
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { policzStatystyki } from './silnik.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'
import { grupyStale } from '../partyjka.ts'

const GRY_STALE: OpisGry[] = [
  { id: 'ga_1', grupa: 'gr_1', data: '2024-01-10', miejsce: 'lk_x', gracze: ['gc_a', 'gc_b', 'gc_c', 'gc_d'], przyStole: true, rundy: [[-50, 40, 85, 20], [30, -100, 100, 5]] },
  { id: 'ga_2', grupa: 'gr_2', data: '2024-02-05', miejsce: 'lk_y', gracze: ['gc_a', 'gc_e', 'gc_f'], rundy: [[40, -50, 40], [-50, 40, 40]] },
]
// Partyjka „gr_p”: Gracz A (z grupy stałej) i dwoje znajomych (gc_z1, gc_z2) – dwie gry
const GRY_PARTYJKA: OpisGry[] = [
  { id: 'ga_p1', grupa: 'gr_p', data: '2024-03-01', miejsce: 'lk_x', gracze: ['gc_a', 'gc_z1', 'gc_z2'], przyStole: true, rundy: [[-100, 50, 60], [10, -50, 70]] },
  { id: 'ga_p2', grupa: 'gr_p', data: '2024-03-02', miejsce: 'lk_x', gracze: ['gc_z1', 'gc_z2', 'gc_a'], przyStole: true, rundy: [[-50, 20, 30]] },
]

function zPartyjka() {
  const baza = zbudujDane([...GRY_STALE, ...GRY_PARTYJKA])
  const c = { utworzono: '2024-03-01T00:00:00.000Z', zmieniono: '2024-03-01T00:00:00.000Z', usunieto: false }
  const progi = baza.grupy[0].progi
  return {
    ...baza,
    grupy: [...baza.grupy, { id: 'gr_p', nazwa: 'Partyjka testowa', progi, typ: 'partyjka' as const, ...c }],
    gracze: [...baza.gracze, { id: 'gc_z1', imie: 'Znajomy 1', ...c }, { id: 'gc_z2', imie: 'Znajomy 2', ...c }],
    grupaGracze: [
      ...baza.grupaGracze,
      ...['gc_a', 'gc_z1', 'gc_z2'].map((g, i) => ({ id: `gr_p:${g}`, grupaId: 'gr_p', graczId: g, kolejnosc: i + 1, ...c })),
    ],
  }
}

describe('partyjka a statystyki grup stałych', () => {
  const bez = zbudujDane(GRY_STALE)
  const z = zPartyjka()

  it('zakres wszystkich grup stałych: identyczne statystyki z partyjką w bazie i bez niej', () => {
    const idStale = grupyStale(z).map((g) => g.id)
    expect(idStale).toEqual(['gr_1', 'gr_2'])
    const przed = policzStatystyki(filtrujGry(przygotujGry(bez), { grupaIds: ['gr_1', 'gr_2'] }))
    const po = policzStatystyki(filtrujGry(przygotujGry(z), { grupaIds: idStale }))
    expect(po).toEqual(przed)
    expect(po.gracze.some((g) => g.graczId.startsWith('gc_z'))).toBe(false)
  })

  it('partyjka jako zakres: tylko jej gry i gracze, łącznie z obu gier', () => {
    const s = policzStatystyki(filtrujGry(przygotujGry(z), { grupaIds: ['gr_p'] }))
    expect(s.gracze.map((g) => g.graczId).sort()).toEqual(['gc_a', 'gc_z1', 'gc_z2'])
    // Gracz A: 2 gry, 3 rundy (2 w pierwszej grze, 1 w drugiej) – statystyki łączne dla całej partyjki
    const a = s.gracze.find((g) => g.graczId === 'gc_a')!
    expect(a.gier).toBe(2)
    expect(a.rund).toBe(3)
  })
})

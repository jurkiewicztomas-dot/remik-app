import { describe, expect, it } from 'vitest'
import { czyKolejnoscPrzyStoleZnana, zbudujUzupelnienieZakonczono } from './uzupelnienieZakonczono.ts'
import type { DaneRemika, Gra, GraGracz } from './typy.ts'

// Fikcyjne dane. Gry: zakończona w aplikacji (ga_a), druga taka sama z już ustawionym zakonczono (ga_b),
// w toku (ga_c), usunięta (ga_d), z importu (ga_h, miejsca = null), bez składu (ga_e).
const baza = { utworzono: '2024-05-01T18:00:00.000Z', usunieto: false }
const gra = (id: string, zmiana: Partial<Gra>): Gra => ({
  id, grupaId: 'gr_a', data: '2024-05-01', lokalizacjaId: null, status: 'zakonczona', zmieniono: '2024-05-01T19:30:00.000Z', ...baza, ...zmiana,
})
const gg = (graId: string, graczId: string, miejsce: number | null): GraGracz => ({
  id: `${graId}:${graczId}`, graId, graczId, miejscePrzyStole: miejsce, zmieniono: baza.utworzono, ...baza,
})
const dane: DaneRemika = {
  grupy: [], gracze: [], grupaGracze: [], lokalizacje: [], rundyWyniki: [],
  gry: [
    gra('ga_a', {}),
    gra('ga_b', { zakonczono: '2024-05-01T19:00:00.000Z' }),
    gra('ga_c', { status: 'w_toku' }),
    gra('ga_d', { usunieto: true }),
    gra('ga_h', {}),
    gra('ga_e', {}),
  ],
  graGracze: [
    gg('ga_a', 'gc_1', 1), gg('ga_a', 'gc_2', 2),
    gg('ga_b', 'gc_1', 1), gg('ga_b', 'gc_2', 2),
    gg('ga_c', 'gc_1', 1), gg('ga_c', 'gc_2', 2),
    gg('ga_d', 'gc_1', 1), gg('ga_d', 'gc_2', 2),
    gg('ga_h', 'gc_1', null), gg('ga_h', 'gc_2', null),
  ],
}
const teraz = new Date('2024-05-02T10:00:00.000Z')

describe('czyKolejnoscPrzyStoleZnana', () => {
  it('tak tylko, gdy jest skład i każdy gracz ma miejsce', () => {
    expect(czyKolejnoscPrzyStoleZnana(dane, 'ga_a')).toBe(true)
    expect(czyKolejnoscPrzyStoleZnana(dane, 'ga_h')).toBe(false) // import
    expect(czyKolejnoscPrzyStoleZnana(dane, 'ga_e')).toBe(false) // brak składu
    const polowa = { ...dane, graGracze: dane.graGracze.map((x) => (x.id === 'ga_a:gc_2' ? { ...x, miejscePrzyStole: null } : x)) }
    expect(czyKolejnoscPrzyStoleZnana(polowa, 'ga_a')).toBe(false)
  })
})

describe('zbudujUzupelnienieZakonczono (backfill)', () => {
  it('uzupełnia tylko zakończoną grę z aplikacji bez zakonczono: zakonczono = stare zmieniono, zmieniono = teraz', () => {
    expect(zbudujUzupelnienieZakonczono(dane, teraz)).toEqual([
      {
        tabela: 'gry',
        rekord: { ...dane.gry[0], zakonczono: '2024-05-01T19:30:00.000Z', zmieniono: teraz.toISOString() },
      },
    ])
  })

  it('zmieniono jest co najmniej 1 ms po poprzednim, także gdy zegar telefonu się cofnął', () => {
    const [z] = zbudujUzupelnienieZakonczono(dane, new Date('2024-05-01T10:00:00.000Z'))
    expect(z.rekord.zmieniono).toBe('2024-05-01T19:30:00.001Z')
    expect((z.rekord as Gra).zakonczono).toBe('2024-05-01T19:30:00.000Z')
  })

  it('jest idempotentne: po zapisie drugie wywołanie nic nie zwraca', () => {
    const [z] = zbudujUzupelnienieZakonczono(dane, teraz)
    const po = { ...dane, gry: dane.gry.map((g) => (g.id === z.rekord.id ? (z.rekord as Gra) : g)) }
    expect(zbudujUzupelnienieZakonczono(po, new Date('2024-05-03T10:00:00.000Z'))).toEqual([])
  })

  it('pusty ciąg znaków i null w zakonczono też liczą się jako brak', () => {
    const d = { ...dane, gry: [gra('ga_a', { zakonczono: null }), gra('ga_b', { zakonczono: '' })], graGracze: dane.graGracze }
    expect(zbudujUzupelnienieZakonczono(d, teraz).map((z) => z.rekord.id)).toEqual(['ga_a', 'ga_b'])
  })

  it('nie rusza gier w toku, usuniętych, z importu ani bez składu', () => {
    const ids = zbudujUzupelnienieZakonczono(dane, teraz).map((z) => z.rekord.id)
    expect(ids).toEqual(['ga_a'])
  })
})

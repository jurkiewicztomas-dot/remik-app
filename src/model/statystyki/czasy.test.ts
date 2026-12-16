import { describe, expect, it } from 'vitest'
import { czasyZbioru, mediana } from './czasy.ts'
import { zbudujGre } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { przygotujGry } from './zbiorGier.ts'
import type { DaneRemika } from '../typy.ts'

// Fikcyjne gry z aplikacji (znana kolejność przy stole). Wszystkie założone o 18:00 swojego dnia;
// `zapisy` = czasy zapisu rund (HH:MM), `koniec` = zakonczono. Czasy w ms liczone ręcznie (1 min = 60 000).
const MIN = 60_000
const wiersz = [[-50, 10]]

interface Czasy {
  zapisy: string[]
  koniec: string | null
}
function gra(opis: Omit<OpisGry, 'rundy' | 'gracze' | 'grupa' | 'miejsce'>, c: Czasy, dopisek?: (d: DaneRemika) => void): DaneRemika {
  const czesc = zbudujGre({
    ...opis,
    grupa: 'gr_1',
    miejsce: 'lk_x',
    gracze: ['gc_a', 'gc_b'],
    przyStole: opis.przyStole ?? true,
    rundy: c.zapisy.map(() => wiersz[0]),
  })
  const dane: DaneRemika = { grupy: [], gracze: [], grupaGracze: [], lokalizacje: [], ...czesc }
  dane.gry[0] = { ...dane.gry[0], zakonczono: c.koniec === null ? null : `${opis.data}T${c.koniec}:00.000Z` }
  dane.rundyWyniki = dane.rundyWyniki.map((w) => ({ ...w, utworzono: `${opis.data}T${c.zapisy[w.nrRundy - 1]}:00.000Z` }))
  if (dopisek) dopisek(dane)
  return dane
}
const polacz = (...lista: DaneRemika[]): DaneRemika => ({
  grupy: [], gracze: [], grupaGracze: [], lokalizacje: [],
  gry: lista.flatMap((d) => d.gry),
  graGracze: lista.flatMap((d) => d.graGracze),
  rundyWyniki: lista.flatMap((d) => d.rundyWyniki),
})
const czasy = (...lista: DaneRemika[]) => czasyZbioru(przygotujGry(polacz(...lista)))

// A: gra 40 min, rundy 10 / 20 / 5 min
const A = gra({ id: 'ga_a', data: '2024-01-10' }, { zapisy: ['18:10', '18:30', '18:35'], koniec: '18:40' })
// B: gra 20 min, rundy 5 / 10
const B = gra({ id: 'ga_b', data: '2024-01-11' }, { zapisy: ['18:05', '18:15'], koniec: '18:20' })
// C: gra 10 min, rundy 4 / 5
const C = gra({ id: 'ga_c', data: '2024-01-12' }, { zapisy: ['18:04', '18:09'], koniec: '18:10' })
// H: gra z importu (bez kolejności przy stole) – żadnych czasów
const H = gra({ id: 'ga_h', data: '2024-01-13', przyStole: false }, { zapisy: ['18:03', '18:50'], koniec: '19:00' })
// W: zakończona, ale bez zakonczono – rundy mają czasy (6 min), gra nie
const W = gra({ id: 'ga_w', data: '2024-01-14' }, { zapisy: ['18:06'], koniec: null })

describe('czasyZbioru – rekordy surowe', () => {
  const z = czasy(A, B, C, H, W)

  it('najdłuższa i najkrótsza gra (z datą, miejscem, liczbą rund)', () => {
    expect(z.najdluzszaGra).toEqual([
      { graId: 'ga_a', data: '2024-01-10', lokalizacjaId: 'lk_x', rundGry: 3, czas: 40 * MIN },
    ])
    expect(z.najkrotszaGra).toEqual([
      { graId: 'ga_c', data: '2024-01-12', lokalizacjaId: 'lk_x', rundGry: 2, czas: 10 * MIN },
    ])
  })

  it('najdłuższa i najkrótsza runda (z numerem rundy)', () => {
    expect(z.najdluzszaRunda).toEqual([
      { graId: 'ga_a', data: '2024-01-10', lokalizacjaId: 'lk_x', rundGry: 3, nrRundy: 2, czas: 20 * MIN },
    ])
    expect(z.najkrotszaRunda).toEqual([
      { graId: 'ga_c', data: '2024-01-12', lokalizacjaId: 'lk_x', rundGry: 2, nrRundy: 1, czas: 4 * MIN },
    ])
  })

  it('gra z importu nie ma czasów (ani gry, ani rund); gra bez zakonczono ma tylko czasy rund', () => {
    const ids = [...z.najdluzszaGra, ...z.najkrotszaGra].map((r) => r.graId)
    expect(ids).not.toContain('ga_h')
    expect(ids).not.toContain('ga_w')
    expect(z.gra.n).toBe(3) // A, B, C
    expect(z.runda.n).toBe(8) // A 3 + B 2 + C 2 + W 1 (H nie)
    expect(z.gierZbioru).toBe(5)
  })

  it('remis po dokładnych ms: wszystkie takie gry i rundy, od najnowszej; w tej samej grze późniejsza runda pierwsza', () => {
    const X = gra({ id: 'ga_x', data: '2024-01-10' }, { zapisy: ['18:05', '18:10'], koniec: '18:10' })
    const Y = gra({ id: 'ga_y', data: '2024-01-11' }, { zapisy: ['18:05', '18:10'], koniec: '18:10' })
    const z2 = czasy(X, Y)
    expect(z2.najdluzszaGra.map((r) => r.graId)).toEqual(['ga_y', 'ga_x'])
    expect(z2.najkrotszaGra.map((r) => r.graId)).toEqual(['ga_y', 'ga_x'])
    expect(z2.najkrotszaRunda.map((r) => `${r.graId}:${r.nrRundy}`)).toEqual(['ga_y:2', 'ga_y:1', 'ga_x:2', 'ga_x:1'])
    expect(z2.najdluzszaRunda).toHaveLength(4)
  })

  it('różnica poniżej minuty to nie remis (porównanie po ms, nie po zaokrągleniu do minut)', () => {
    const P = gra({ id: 'ga_p', data: '2024-01-10' }, { zapisy: ['18:05'], koniec: '18:10' })
    const Q = gra({ id: 'ga_q', data: '2024-01-11' }, { zapisy: ['18:05'], koniec: '18:10' })
    // Q kończy się 20 s później niż P
    Q.gry[0] = { ...Q.gry[0], zakonczono: '2024-01-11T18:10:20.000Z' }
    expect(czasy(P, Q).najdluzszaGra.map((r) => r.graId)).toEqual(['ga_q'])
    expect(czasy(P, Q).najkrotszaGra.map((r) => r.graId)).toEqual(['ga_p'])
  })

  it('gra w zbiorze to tylko zakończona: gra w toku nie wchodzi nawet z czasami rund', () => {
    const T = gra({ id: 'ga_t', data: '2024-01-15', status: 'w_toku' }, { zapisy: ['18:01'], koniec: null })
    expect(czasy(A, T).runda.n).toBe(3)
  })

  it('poprawka rundy (inne zmieniono, to samo utworzono) nie zmienia czasów', () => {
    const poprawiona = gra({ id: 'ga_a', data: '2024-01-10' }, { zapisy: ['18:10', '18:30', '18:35'], koniec: '18:40' }, (d) => {
      d.rundyWyniki = d.rundyWyniki.map((w) => (w.nrRundy === 2 ? { ...w, zmieniono: '2024-01-10T23:00:00.000Z', punkty: 20 } : w))
    })
    expect(czasy(poprawiona)).toEqual(czasy(A))
  })

  it('cofnięta i wpisana od nowa runda: czas rundy i następnej liczą się od nowego zapisu', () => {
    // runda 2 wpisana ponownie o 18:50 (gra kończy się 19:00); poprzednio 18:30
    const odNowa = gra({ id: 'ga_a', data: '2024-01-10' }, { zapisy: ['18:10', '18:50'], koniec: '19:00' })
    const z3 = czasy(odNowa)
    expect(z3.najdluzszaRunda[0]).toMatchObject({ nrRundy: 2, czas: 40 * MIN })
    expect(z3.najdluzszaGra[0].czas).toBe(60 * MIN)
  })
})

describe('czasyZbioru – średnia i mediana', () => {
  const z = czasy(A, B, C, H, W)

  it('gra: średnia i mediana po grach z czasem (40, 20, 10 min)', () => {
    expect(z.gra).toEqual({ n: 3, srednia: (70 / 3) * MIN, mediana: 20 * MIN })
  })

  it('runda: po wszystkich rundach z czasem, nie średnia ze średnich gier', () => {
    // rundy: A 10, 20, 5; B 5, 10; C 4, 5; W 6 → suma 65 min / 8; posortowane 4,5,5,5,6,10,10,20 → mediana (5+6)/2
    expect(z.runda).toEqual({ n: 8, srednia: (65 / 8) * MIN, mediana: 5.5 * MIN })
  })

  it('pusty zbiór albo same gry z importu: brak rekordów, n = 0, średnia i mediana null', () => {
    for (const zbior of [czasyZbioru([]), czasy(H)]) {
      expect(zbior.najdluzszaGra).toEqual([])
      expect(zbior.najkrotszaGra).toEqual([])
      expect(zbior.najdluzszaRunda).toEqual([])
      expect(zbior.najkrotszaRunda).toEqual([])
      expect(zbior.gra).toEqual({ n: 0, srednia: null, mediana: null })
      expect(zbior.runda).toEqual({ n: 0, srednia: null, mediana: null })
    }
    expect(czasy(H).gierZbioru).toBe(1)
  })

  it('mediana: nieparzysta liczba = środkowa, parzysta = średnia dwóch środkowych, pusta = null', () => {
    expect(mediana([30, 10, 20])).toBe(20)
    expect(mediana([40, 10, 20, 30])).toBe(25)
    expect(mediana([7])).toBe(7)
    expect(mediana([])).toBeNull()
  })
})

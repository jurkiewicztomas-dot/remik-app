import { describe, expect, it } from 'vitest'
import { BladApi } from './api.ts'
import type { OdpowiedzOk } from './api.ts'
import { TABELE_ARKUSZA } from './konwersja.ts'
import { odczytajPobranie, opisAktualizacji } from './pobieranie.ts'
import { czyPotwierdzenieUsuniecia } from './czyszczenie.ts'

const T = '2026-12-01T10:00:00.000Z'
const gracz = (id: string, imie: string) => ({ id, imie, utworzono: T, zmieniono: T, usunieto: 'FALSE' })

function odpowiedz(dane: Record<string, unknown[]> = {}): OdpowiedzOk {
  const pelne = Object.fromEntries(TABELE_ARKUSZA.map((t) => [t, [] as unknown[]]))
  return { ok: true, czasSerwera: T, dane: { ...pelne, ...dane } }
}

describe('odczytajPobranie', () => {
  it('zamienia wiersze na rekordy z typami', () => {
    const p = odczytajPobranie(odpowiedz({ gracze: [gracz('gc_a', 'Ala'), { ...gracz('gc_b', 'Bartek'), usunieto: 'TRUE' }] }))
    expect(p.pominiete).toEqual([])
    expect(p.czasSerwera).toBe(T)
    expect(p.rekordy.gracze).toEqual([
      { id: 'gc_a', imie: 'Ala', utworzono: T, zmieniono: T, usunieto: false },
      { id: 'gc_b', imie: 'Bartek', utworzono: T, zmieniono: T, usunieto: true },
    ])
    expect(p.rekordy.gry).toEqual([])
  })

  it('brak danych, brak tabeli albo zły czas = błąd całego pobrania', () => {
    expect(() => odczytajPobranie({ ok: true, czasSerwera: T })).toThrow(BladApi)
    const bezGier = odpowiedz()
    delete (bezGier.dane as Record<string, unknown>).gry
    expect(() => odczytajPobranie(bezGier)).toThrow(/„gry”/)
    expect(() => odczytajPobranie({ ...odpowiedz(), czasSerwera: 'kiedyś' })).toThrow(/czasu/)
    expect(() => odczytajPobranie({ ...odpowiedz(), dane: [] })).toThrow(BladApi)
  })

  it('błędne wiersze są pomijane i zgłaszane, poprawne wchodzą', () => {
    const p = odczytajPobranie(
      odpowiedz({
        gracze: [gracz('gc_a', 'Ala'), { ...gracz('gc_b', 'Bartek'), usunieto: 'może' }, 'śmieć', { ...gracz('gc_c', 'Celina'), imie: 5 }],
      }),
    )
    expect(p.rekordy.gracze.map((r) => r.id)).toEqual(['gc_a'])
    expect(p.pominiete).toHaveLength(3)
    expect(p.pominiete[0]).toMatchObject({ tabela: 'gracze', id: 'gc_b' })
    expect(p.pominiete[0].powod).toMatch(/TRUE albo FALSE/)
    expect(p.pominiete[1]).toMatchObject({ id: '?' })
    expect(p.pominiete[2]).toMatchObject({ id: 'gc_c', powod: expect.stringMatching(/imie/) })
  })
})

describe('czyPotwierdzenieUsuniecia', () => {
  it('akceptuje USUŃ i USUN w dowolnej wielkości liter, ze spacjami', () => {
    for (const t of ['USUŃ', 'usuń', ' Usuń ', 'USUN', 'usun']) expect(czyPotwierdzenieUsuniecia(t)).toBe(true)
  })
  it('odrzuca resztę', () => {
    for (const t of ['', 'tak', 'USU', 'usuń dane', 'OK']) expect(czyPotwierdzenieUsuniecia(t)).toBe(false)
  })
})

describe('opisAktualizacji', () => {
  const nic = { nowe: 0, zaktualizowane: 0, pominiete: [] }

  it('mówi, że dane są aktualne, gdy nic nie przyszło', () => {
    expect(opisAktualizacji(null, nic)).toBe('Dane są aktualne – w arkuszu nie ma nic nowszego.')
  })

  it('podaje liczbę nowych i zaktualizowanych rekordów', () => {
    expect(opisAktualizacji(null, { ...nic, nowe: 3, zaktualizowane: 1 })).toBe(
      'Zaktualizowano z arkusza. Nowe: 3, zaktualizowane: 1.',
    )
  })

  it('zgłasza pominięte wiersze', () => {
    const pominiete = [{ tabela: 'gry', id: 'ga_x', powod: 'zły status' }]
    expect(opisAktualizacji(null, { ...nic, nowe: 2, pominiete })).toBe(
      'Zaktualizowano z arkusza. Nowe: 2, zaktualizowane: 0. Pominięte wiersze: 1 (szczegóły w Ustawieniach).',
    )
  })

  it('błąd ma pierwszeństwo przed wynikiem wcześniejszego pobrania', () => {
    expect(opisAktualizacji('Brak internetu.', { ...nic, nowe: 5 })).toBe('Nie udało się zaktualizować: Brak internetu.')
  })
})

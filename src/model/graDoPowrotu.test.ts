import { describe, expect, it } from 'vitest'
import { graDlaPaska, graDoPowrotu } from './graDoPowrotu.ts'
import { DOMYSLNE_PROGI } from './typy.ts'
import type { DaneRemika, Gra, GraGracz, StatusGry } from './typy.ts'

// Fikcyjne dane: jedna grupa, dwóch graczy.
const czas = (iso: string) => ({ utworzono: iso, zmieniono: iso, usunieto: false })
const poczatek = czas('2024-01-01T10:00:00.000Z')

const gra = (id: string, status: StatusGry, utworzono: string, zmieniono = utworzono): Gra => ({
  id, grupaId: 'gr_a', data: utworzono.slice(0, 10), lokalizacjaId: null, status, utworzono, zmieniono, usunieto: false,
})

const sklad = (graId: string, miejsca: (number | null)[] = [1, 2]): GraGracz[] =>
  miejsca.map((miejscePrzyStole, i) => ({
    id: `${graId}:gc_${i}`, graId, graczId: `gc_${i}`, miejscePrzyStole, ...poczatek,
  }))

const dane = (gry: Gra[], graGracze: GraGracz[] = gry.flatMap((g) => sklad(g.id))): DaneRemika => ({
  grupy: [{ id: 'gr_a', nazwa: 'Grupa 1', progi: DOMYSLNE_PROGI, ...poczatek }],
  gracze: [
    { id: 'gc_0', imie: 'Gracz A', ...poczatek },
    { id: 'gc_1', imie: 'Gracz B', ...poczatek },
  ],
  grupaGracze: [],
  lokalizacje: [],
  gry,
  graGracze,
  rundyWyniki: [],
})

describe('graDoPowrotu', () => {
  it('bez gier w toku zwraca null', () => {
    expect(graDoPowrotu(dane([]))).toBeNull()
    expect(graDoPowrotu(dane([gra('ga_1', 'zakonczona', '2024-03-01T10:00:00.000Z')]))).toBeNull()
  })

  it('wybiera grę w toku, pomijając zakończone', () => {
    const d = dane([
      gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z'),
      gra('ga_2', 'zakonczona', '2024-04-01T10:00:00.000Z'),
    ])
    expect(graDoPowrotu(d)).toBe('ga_1')
  })

  it('przy kilku wybiera ostatnio założoną', () => {
    const d = dane([
      gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z'),
      gra('ga_2', 'w_toku', '2024-03-02T10:00:00.000Z'),
    ])
    expect(graDoPowrotu(d)).toBe('ga_2')
  })

  it('wznowiona starsza gra (nowsze `zmieniono`) wygrywa z nowszą', () => {
    const d = dane([
      gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z', '2024-03-03T10:00:00.000Z'),
      gra('ga_2', 'w_toku', '2024-03-02T10:00:00.000Z'),
    ])
    expect(graDoPowrotu(d)).toBe('ga_1')
  })

  it('pomija grę usuniętą i grę, której ekranu nie da się otworzyć', () => {
    const usunieta = { ...gra('ga_3', 'w_toku', '2024-03-03T10:00:00.000Z'), usunieto: true }
    const bezSkladu = gra('ga_2', 'w_toku', '2024-03-02T10:00:00.000Z')
    const dobra = gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z')
    const d = dane([dobra, bezSkladu, usunieta], [...sklad('ga_1'), ...sklad('ga_3')])
    expect(graDoPowrotu(d)).toBe('ga_1')
    expect(graDoPowrotu(dane([bezSkladu], sklad('ga_2', [null, null])))).toBeNull()
  })
})

describe('graDlaPaska (pasek WRÓĆ DO GRY)', () => {
  const wToku = dane([gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z')])

  it('na ekranach innych niż start i gra zwraca grę w toku', () => {
    for (const widok of ['historia', 'statystyki', 'ustawienia', 'nowaGra', 'nowyEkran']) {
      expect(graDlaPaska(wToku, widok)).toBe('ga_1')
    }
  })

  it('na starcie i w grze paska nie ma', () => {
    expect(graDlaPaska(wToku, 'start')).toBeNull()
    expect(graDlaPaska(wToku, 'gra')).toBeNull()
  })

  it('bez gry w toku albo bez danych paska nie ma', () => {
    expect(graDlaPaska(dane([gra('ga_1', 'zakonczona', '2024-03-01T10:00:00.000Z')]), 'historia')).toBeNull()
    expect(graDlaPaska(null, 'historia')).toBeNull()
  })

  it('wybiera tę samą grę co przycisk na starcie', () => {
    const d = dane([
      gra('ga_1', 'w_toku', '2024-03-01T10:00:00.000Z'),
      gra('ga_2', 'w_toku', '2024-03-02T10:00:00.000Z'),
    ])
    expect(graDlaPaska(d, 'historia')).toBe(graDoPowrotu(d))
  })
})

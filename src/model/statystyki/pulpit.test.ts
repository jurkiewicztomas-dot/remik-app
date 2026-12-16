// Kafelki pulpitu. Gracze i miejsca fikcyjne, wyniki policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { policzForme } from './forma.ts'
import { zestawienieOgolne } from './ogolne.ts'
import { kandydaciCiekawostek, najlepszaForma, najwiecejWygranych, ostatniaGra, tempoGry } from './pulpit.ts'
import { czasyZbioru } from './czasy.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, reszta: Partial<OpisGry> = {}): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: ['gc_a', 'gc_c'], rundy: [[40, -50]], ...reszta,
})

function zbior(opisy: OpisGry[]) {
  const dane = zbudujDane(opisy)
  const gry = przygotujGry(dane)
  const statystyki = policzStatystyki(gry)
  return { dane, gry, statystyki, forma: policzForme(gry) }
}

const imiona = (s: { lista: { imie: string }[] }) => s.lista.map((g) => g.imie)

describe('ostatniaGra', () => {
  it('najnowsza gra, zwycięzca i suma', () => {
    // Ten sam dzień: późniejsza jest ga_1 (godzina 2)
    const { gry, dane } = zbior([
      gra('ga_1', '2024-03-01', { miejsce: 'lk_y', godzina: 2, rundy: [[40, -100]] }),
      gra('ga_2', '2024-03-01'),
    ])
    expect(ostatniaGra(gry, dane)).toEqual({
      graId: 'ga_1',
      data: '01.03.2024',
      miejsce: 'Miejsce Y',
      zwyciezcy: { lista: [{ graczId: 'gc_c', imie: 'Gracz C' }], reszta: 0 },
      suma: '−100',
    })
  })

  it('remis zwycięzców: do 3 imion alfabetycznie, potem „+N”; brak lokalu → „—”', () => {
    const { gry, dane } = zbior([
      gra('ga_1', '2024-01-01', {
        miejsce: null,
        gracze: ['gc_e', 'gc_d', 'gc_c', 'gc_b', 'gc_a'],
        rundy: [[10, 10, 10, 10, 10]],
      }),
    ])
    const wynik = ostatniaGra(gry, dane)!
    expect(imiona(wynik.zwyciezcy)).toEqual(['Gracz A', 'Gracz B', 'Gracz C'])
    expect([wynik.zwyciezcy.reszta, wynik.suma, wynik.miejsce]).toEqual([2, '10', '—'])
  })
})

describe('najlepszaForma i najwiecejWygranych', () => {
  // Stara gra (poza oknem): 20 rund A i B. Okno: trzy krótkie gry A i C, wszystkie wygrywa C.
  // Rundy: A 23, C 3 → próg ceil(23 / 5) = 5, więc C jest poniżej progu.
  const krotkie = zbior([
    gra('ga_0', '2024-01-01', { gracze: ['gc_a', 'gc_b'], rundy: Array.from({ length: 20 }, () => [-50, 40]) }),
    gra('ga_1', '2024-02-01'),
    gra('ga_2', '2024-02-02'),
    gra('ga_3', '2024-02-03'),
  ])

  it('najlepsza forma pomija graczy poniżej progu', () => {
    // A w oknie trzy razy 2. pozycja; C trzy razy 1., ale się nie porównuje
    const wynik = najlepszaForma(krotkie.statystyki, krotkie.forma, krotkie.dane)!
    expect([imiona(wynik.gracze), wynik.sredniaPozycja]).toEqual([['Gracz A'], '2,0'])
  })

  it('najwięcej wygranych liczy się bez progu i tylko w oknie', () => {
    const wynik = najwiecejWygranych(krotkie.forma, krotkie.dane)!
    expect([imiona(wynik.gracze), wynik.wygrane]).toEqual([['Gracz C'], 3])
  })

  it('remis: ex aequo', () => {
    // Każde z A i B: pozycje 1 i 2 w dwóch grach (średnia 1,5), po jednej wygranej rundzie
    const { statystyki, forma, dane } = zbior([
      gra('ga_1', '2024-01-01', { gracze: ['gc_b', 'gc_a'], rundy: [[-50, 40]] }),
      gra('ga_2', '2024-01-02', { gracze: ['gc_b', 'gc_a'], rundy: [[40, -50]] }),
    ])
    const najlepsza = najlepszaForma(statystyki, forma, dane)!
    expect([imiona(najlepsza.gracze), najlepsza.sredniaPozycja]).toEqual([['Gracz A', 'Gracz B'], '1,5'])
    const wygrane = najwiecejWygranych(forma, dane)!
    expect([imiona(wygrane.gracze), wygrane.wygrane]).toEqual([['Gracz A', 'Gracz B'], 1])
  })

  it('nikt nie ma 2 gier w oknie → brak najlepszej formy', () => {
    const { statystyki, forma, dane } = zbior([gra('ga_1', '2024-01-01')])
    expect(najlepszaForma(statystyki, forma, dane)).toBeNull()
  })
})

describe('kandydaciCiekawostek', () => {
  // Jedna gra z 5 rundami. Sumy: A −120, B −90, C 556.
  const opis = gra('ga_1', '2024-01-01', {
    gracze: ['gc_a', 'gc_b', 'gc_c'],
    rundy: [[-50, 10, 90], [-50, 20, 100], [10, -50, 85], [20, -100, 200], [-50, 30, 81]],
  })
  const kandydaci = (opisy: OpisGry[]) => {
    const { statystyki, dane } = zbior(opisy)
    return kandydaciCiekawostek(zestawienieOgolne(statystyki, dane))
  }
  const zdanie = (lista: ReturnType<typeof kandydaci>, klucz: string) => lista.find((k) => k.klucz === klucz)?.zdanie

  it('9 rekordów i 7 pass; passy oznaczone, wszystko prowadzi do rekordów', () => {
    const lista = kandydaci([opis])
    expect(lista).toHaveLength(16)
    expect(lista.filter((k) => !k.passa)).toHaveLength(9)
    expect(lista.filter((k) => k.passa).map((k) => k.klucz)).toEqual([
      'passa:wygrane',
      'passa:wyjscie',
      'passa:bez_wyjscia',
      'passa:pierwsza',
      'passa:druga',
      'passa:trzecia',
      'passa:ostatnia',
    ])
    expect(lista.every((k) => k.ekran === 'rekordy')).toBe(true)
  })

  it('jedno zdanie na ciekawostkę', () => {
    const lista = kandydaci([opis])
    expect(zdanie(lista, 'rekord:max_runda')).toBe('Najwięcej punktów w jednej rundzie: 200 – Gracz C')
    expect(zdanie(lista, 'gra:wygrane')).toBe('Największy % wygranych rund w grze (od 5 rund): 60,0% – Gracz A')
    expect(zdanie(lista, 'gra:najwieksza')).toBe('Największa różnica punktów w grze: 676 – Gracz A (−120) · Gracz C (556)')
    // A: rundy 1–2, B: rundy 3–4
    expect(zdanie(lista, 'passa:wygrane')).toBe('Najdłuższa passa (wygrane rundy): 2 – Gracz A, Gracz B')
  })

  it('kilka gier z tą samą różnicą: najnowsza i „+N”', () => {
    const lista = kandydaci([opis, { ...opis, id: 'ga_2', data: '2024-02-01' }])
    expect(zdanie(lista, 'gra:najwieksza')).toBe('Największa różnica punktów w grze: 676 – Gracz A (−120) · Gracz C (556) +1')
  })

  it('rekordy bez wyniku nie są kandydatami', () => {
    // Jedna runda: nie ma rekordów udziałów (od 5 rund) ani passy „bez wyjścia”
    const klucze = kandydaci([gra('ga_1', '2024-01-01')]).map((k) => k.klucz)
    expect(klucze).not.toContain('gra:wygrane')
    expect(klucze).not.toContain('passa:bez_wyjscia')
    expect(klucze).toContain('rekord:max_runda')
  })
})

describe('pusty zbiór gier', () => {
  it('kafelki nie mają wyniku, a lista ciekawostek jest pusta', () => {
    const { gry, statystyki, forma, dane } = zbior([])
    expect(ostatniaGra(gry, dane)).toBeNull()
    expect(najlepszaForma(statystyki, forma, dane)).toBeNull()
    expect(najwiecejWygranych(forma, dane)).toBeNull()
    expect(kandydaciCiekawostek(zestawienieOgolne(statystyki, dane))).toEqual([])
  })
})

describe('tempoGry', () => {
  const MIN = 60_000
  const puste = czasyZbioru([])

  it('formatuje średnią i medianę oraz podpisuje liczbą gier i rund', () => {
    const t = tempoGry({
      ...puste,
      gra: { n: 12, srednia: 84 * MIN, mediana: 90 * MIN },
      runda: { n: 55, srednia: 7.9 * MIN, mediana: 0.5 * MIN },
    })
    expect(t.gra).toEqual({ srednia: '1 h 24 min', mediana: '1 h 30 min', podpis: 'z 12 gier' })
    expect(t.runda).toEqual({ srednia: '7 min', mediana: '< 1 min', podpis: 'z 55 rund' })
  })

  it('odmiana przy jednej grze i jednej rundzie', () => {
    const t = tempoGry({ ...puste, gra: { n: 1, srednia: 2 * 60 * MIN, mediana: 2 * 60 * MIN }, runda: { n: 1, srednia: MIN, mediana: MIN } })
    expect(t.gra).toEqual({ srednia: '2 h', mediana: '2 h', podpis: 'z 1 gry' })
    expect(t.runda.podpis).toBe('z 1 rundy')
  })

  it('brak czasów (pusty zbiór, same gry z importu): „—” i „brak czasów”, bez błędu', () => {
    expect(tempoGry(puste)).toEqual({
      gra: { srednia: '—', mediana: '—', podpis: 'brak czasów' },
      runda: { srednia: '—', mediana: '—', podpis: 'brak czasów' },
    })
  })

  it('gra bez czasu gry, ale z czasami rund: osobno', () => {
    const t = tempoGry({ ...puste, runda: { n: 3, srednia: 5 * MIN, mediana: 4 * MIN } })
    expect(t.gra.podpis).toBe('brak czasów')
    expect(t.runda).toEqual({ srednia: '5 min', mediana: '4 min', podpis: 'z 3 rund' })
  })
})

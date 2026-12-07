// Zakładka MIEJSCE: lokale, domyślny lokal, nagłówek i zawężenie gier. Dane fikcyjne.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { domyslnyLokal, listaLokali, okresGier } from './lokale.ts'
import { policzStatystyki } from './silnik.ts'
import { tabelaGraczy } from './tabela.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, miejsce: string | null, reszta: Partial<OpisGry> = {}): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce, gracze: ['gc_a', 'gc_b'], rundy: [[-50, 40]], ...reszta,
})

// Grupa 1: X – ga_1, ga_2 (2 rundy); Y – ga_3; bez lokalu – ga_4. Grupa 2: Y – ga_5, ga_6. Z – tylko gra w toku.
const opisy: OpisGry[] = [
  gra('ga_1', '2024-01-10', 'lk_x'),
  gra('ga_2', '2024-03-05', 'lk_x', { rundy: [[-50, 40], [20, -100]] }),
  gra('ga_3', '2024-02-01', 'lk_y'),
  gra('ga_4', '2024-09-01', null),
  gra('ga_5', '2024-04-01', 'lk_y', { grupa: 'gr_2' }),
  gra('ga_6', '2024-05-01', 'lk_y', { grupa: 'gr_2' }),
  gra('ga_7', '2024-10-01', 'lk_z', { status: 'w_toku' }),
]
const dane = zbudujDane(opisy)
dane.lokalizacje.push({ ...dane.lokalizacje[0], id: 'lk_z', nazwa: 'Miejsce Z' })
const wszystkie = przygotujGry(dane)
const grupa1 = filtrujGry(wszystkie, { grupaIds: ['gr_1'] })
const ids = (gry: { id: string }[]) => gry.map((g) => g.id)

describe('filtr lokalu', () => {
  it('sam lokal oraz grupa + lokal; gry bez lokalu odpadają', () => {
    expect(ids(filtrujGry(wszystkie, { lokalizacjaId: 'lk_y' }))).toEqual(['ga_3', 'ga_5', 'ga_6'])
    expect(ids(filtrujGry(wszystkie, { grupaIds: ['gr_1'], lokalizacjaId: 'lk_y' }))).toEqual(['ga_3'])
  })
})

describe('listaLokali', () => {
  it('od największej liczby gier; lokal tylko z grą w toku nie występuje', () => {
    // Wszystkie gry: Y = 3 (ga_3, ga_5, ga_6), X = 2; Grupa 1: X = 2, Y = 1
    expect(listaLokali(wszystkie, dane.lokalizacje)).toEqual([
      { id: 'lk_y', nazwa: 'Miejsce Y', gier: 3 },
      { id: 'lk_x', nazwa: 'Miejsce X', gier: 2 },
    ])
    expect(listaLokali(grupa1, dane.lokalizacje).map((l) => [l.id, l.gier])).toEqual([['lk_x', 2], ['lk_y', 1]])
  })

  it('przy remisie alfabetycznie, niezależnie od kolejności w słowniku', () => {
    const gry = grupa1.filter((g) => g.id !== 'ga_2') // X = 1, Y = 1
    expect(listaLokali(gry, [...dane.lokalizacje].reverse()).map((l) => l.nazwa)).toEqual(['Miejsce X', 'Miejsce Y'])
  })

  it('brak gier z lokalem → pusta lista i brak domyślnego', () => {
    const gry = wszystkie.filter((g) => g.lokalizacjaId === null)
    expect(listaLokali(gry, dane.lokalizacje)).toEqual([])
    expect(domyslnyLokal(gry, [])).toBeNull()
  })
})

describe('domyslnyLokal', () => {
  it('lokal najnowszej gry; nowsza gra bez lokalu się nie liczy', () => {
    // Grupa 1: najnowsza z lokalem to ga_2 (05.03, X); ga_4 (01.09) nie ma lokalu. Wszystkie: ga_6 (Y)
    expect(domyslnyLokal(grupa1, listaLokali(grupa1, dane.lokalizacje))).toBe('lk_x')
    expect(domyslnyLokal(wszystkie, listaLokali(wszystkie, dane.lokalizacje))).toBe('lk_y')
  })

  it('dwie gry tego samego dnia: rozstrzyga `utworzono`', () => {
    const gry = przygotujGry(
      zbudujDane([gra('ga_1', '2024-01-10', 'lk_y', { godzina: 2 }), gra('ga_2', '2024-01-10', 'lk_x')]),
    )
    expect(domyslnyLokal(gry, listaLokali(gry, dane.lokalizacje))).toBe('lk_y')
  })
})

describe('nagłówek lokalu', () => {
  it('gry, rundy i okres', () => {
    // X: ga_1 (1 runda, 10.01) i ga_2 (2 rundy, 05.03)
    const gry = filtrujGry(grupa1, { lokalizacjaId: 'lk_x' })
    expect(policzStatystyki(gry)).toMatchObject({ gier: 2, rund: 3 })
    expect(okresGier(gry)).toEqual({ od: '2024-01-10', do: '2024-03-05' })
    expect(okresGier([])).toBeNull()
  })
})

describe('tabela dla lokalu', () => {
  it('to samo, co tabela policzona na samych grach tego lokalu', () => {
    const same = zbudujDane(opisy.filter((o) => o.miejsce === 'lk_y'))
    const tabela = tabelaGraczy(policzStatystyki(filtrujGry(wszystkie, { lokalizacjaId: 'lk_y' })), dane)
    expect(tabela).toEqual(tabelaGraczy(policzStatystyki(przygotujGry(same)), same))
  })
})

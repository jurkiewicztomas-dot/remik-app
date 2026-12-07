// Zakres ekranu „Wyniki”: chipy grup, filtr miejsca, linia o zbiorze i losowa ciekawostka. Dane fikcyjne.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import type { Ciekawostka } from './pulpit.ts'
import { opisZbioru, przelaczGrupe, wybierzCiekawostke } from './zakres.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, miejsce: string | null, reszta: Partial<OpisGry> = {}): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce, gracze: ['gc_a', 'gc_b'], rundy: [[-50, 40]], ...reszta,
})

// Grupa 1: tylko Miejsce X; Grupa 2: tylko Miejsce Y
const dane = zbudujDane([
  gra('ga_1', '2024-01-10', 'lk_x'),
  gra('ga_2', '2024-03-05', 'lk_x', { rundy: [[-50, 40], [20, -100]] }),
  gra('ga_3', '2024-02-01', 'lk_y', { grupa: 'gr_2' }),
])
const gry = przygotujGry(dane)
const przelacz = (grupaIds: string[], lokalId: string | null, grupaId: string) =>
  przelaczGrupe({ grupaIds, lokalId }, grupaId, gry, dane.lokalizacje)

describe('przelaczGrupe', () => {
  it('dokłada i zdejmuje grupę', () => {
    expect(przelacz(['gr_1'], null, 'gr_2')).toEqual({ grupaIds: ['gr_1', 'gr_2'], lokalId: null })
    expect(przelacz(['gr_1', 'gr_2'], null, 'gr_1')).toEqual({ grupaIds: ['gr_2'], lokalId: null })
  })

  it('ostatniej zaznaczonej nie da się odznaczyć', () => {
    expect(przelacz(['gr_1'], 'lk_x', 'gr_1')).toEqual({ grupaIds: ['gr_1'], lokalId: 'lk_x' })
  })

  it('lokal zostaje, gdy ma gry w nowym zbiorze, inaczej wraca do „wszystkie”', () => {
    expect(przelacz(['gr_1'], 'lk_x', 'gr_2').lokalId).toBe('lk_x')
    expect(przelacz(['gr_1', 'gr_2'], 'lk_x', 'gr_1').lokalId).toBeNull()
  })
})

describe('opisZbioru', () => {
  it('gry, rundy i okres', () => {
    expect(opisZbioru(gry)).toBe('3 gry · 4 rundy · 10.01.2024 – 05.03.2024')
  })

  it('jedna gra i jeden dzień', () => {
    expect(opisZbioru(gry.filter((g) => g.id === 'ga_1'))).toBe('1 gra · 1 runda · 10.01.2024')
  })

  it('odmiana: 5, 12, 22', () => {
    const kopie = (n: number) => Array.from({ length: n }, () => gry.find((g) => g.id === 'ga_1')!)
    expect(opisZbioru(kopie(5))).toContain('5 gier · 5 rund')
    expect(opisZbioru(kopie(12))).toContain('12 gier · 12 rund')
    expect(opisZbioru(kopie(22))).toContain('22 gry · 22 rundy')
  })
})

describe('wybierzCiekawostke', () => {
  const kandydat = (klucz: string, passa = false): Ciekawostka => ({ klucz, zdanie: klucz, ekran: 'rekordy', passa })
  const pula = [kandydat('r1'), kandydat('p1', true), kandydat('r2')]

  it('ten sam los daje tę samą ciekawostkę', () => {
    expect(wybierzCiekawostke(pula, 0, false)?.klucz).toBe('r1')
    expect(wybierzCiekawostke(pula, 0.5, false)?.klucz).toBe('p1')
    expect(wybierzCiekawostke(pula, 0.99, false)?.klucz).toBe('r2')
  })

  it('przy filtrze lokalu bez pass; pusta pula → null', () => {
    expect(wybierzCiekawostke(pula, 0.5, true)?.klucz).toBe('r2')
    expect(wybierzCiekawostke([], 0.5, false)).toBeNull()
  })
})

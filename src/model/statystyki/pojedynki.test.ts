// Pojedynki. Gracze fikcyjni, bilanse policzone ręcznie.
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { kartyGraczy } from './karty.ts'
import { pojedynki } from './pojedynki.ts'
import { policzStatystyki } from './silnik.ts'
import { przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, gracze: string[], rundy: (number | null)[][]): OpisGry => ({
  id, grupa: 'gr_1', data, miejsce: 'lk_x', gracze: gracze.map((g) => `gc_${g}`), rundy,
})

const GRY = [
  // A −50, B 20, C 40 → A nad B i C, B nad C
  gra('ga_1', '2024-01-01', ['a', 'b', 'c'], [[-50, 20, 40]]),
  // A 30, B 30, C −50 → A i B remis, C nad obojgiem
  gra('ga_2', '2024-02-01', ['a', 'b', 'c'], [[30, 30, -50]]),
  // A −50, B 10 (po jednej rundzie: liczy się suma gry)
  gra('ga_3', '2024-03-01', ['a', 'b'], [[-50, 10]]),
  gra('ga_4', '2024-04-01', ['a', 'b'], [[-50, 10]]),
  // A 90 + 90 = 180, B −50 + 40 = −10 → B nad A
  gra('ga_5', '2024-05-01', ['a', 'b'], [[90, -50], [90, 40]]),
  // D w składzie bez rund – ta gra nie jest dla D „wspólna”
  gra('ga_6', '2024-06-01', ['a', 'b', 'd'], [[-50, 10, null]]),
]

const dane = zbudujDane(GRY)
const gry = przygotujGry(dane)

describe('pojedynki', () => {
  it('liczy wyżej / niżej / remisy w każdej parze, symetrycznie', () => {
    const wynik = pojedynki(gry)
    expect(wynik.get('gc_a')).toEqual([
      { rywalId: 'gc_b', wyzej: 4, nizej: 1, remisy: 1 },
      { rywalId: 'gc_c', wyzej: 1, nizej: 1, remisy: 0 },
    ])
    expect(wynik.get('gc_b')).toEqual([
      { rywalId: 'gc_a', wyzej: 1, nizej: 4, remisy: 1 },
      { rywalId: 'gc_c', wyzej: 1, nizej: 1, remisy: 0 },
    ])
  })

  it('gracz bez rund nie ma pojedynków i nie jest niczyim rywalem', () => {
    expect(pojedynki(gry).has('gc_d')).toBe(false)
  })

  it('na karcie: ocena od 5 wspólnych gier, pary z mniejszą liczbą na końcu', () => {
    const karty = kartyGraczy(policzStatystyki(gry), dane)
    const rywale = (id: string) => karty.find((k) => k.graczId === id)!.rywale
    expect(rywale('gc_a')).toEqual([
      { graczId: 'gc_b', imie: 'Gracz B', wyzej: 4, nizej: 1, remisy: 1, gier: 6, maloGier: false, ocena: 'lepiej' },
      { graczId: 'gc_c', imie: 'Gracz C', wyzej: 1, nizej: 1, remisy: 0, gier: 2, maloGier: true, ocena: null },
    ])
    expect(rywale('gc_b')[0].ocena).toBe('gorzej')
    expect(rywale('gc_d')).toEqual([])
  })

  it('równy bilans i para poniżej 5 gier nie mają oceny; para bez progu idzie po ocenianych', () => {
    // A i C: 4 gry (za mało); A i B: 6 gier, 3 : 3
    const rowno = zbudujDane([
      ...[1, 2, 3].map((m) => gra(`ga_a${m}`, `2024-0${m}-01`, ['a', 'b'], [[-50, 10]])),
      ...[4, 5, 6].map((m) => gra(`ga_b${m}`, `2024-0${m}-01`, ['a', 'b'], [[10, -50]])),
      ...[1, 2, 3, 4].map((m) => gra(`ga_c${m}`, `2024-0${m}-02`, ['a', 'c'], [[80, -100]])),
    ])
    const a = kartyGraczy(policzStatystyki(przygotujGry(rowno)), rowno).find((k) => k.graczId === 'gc_a')!
    // C ma lepszą średnią (stoi w rankingu przed B), ale przez za małą liczbę gier jest na końcu
    expect(a.rywale.map((r) => [r.graczId, r.maloGier, r.ocena])).toEqual([
      ['gc_b', false, null],
      ['gc_c', true, null],
    ])
  })
})

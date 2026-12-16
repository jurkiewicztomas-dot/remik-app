import { describe, expect, it } from 'vitest'
import { sprawdzNowaGrupe, zbudujNowaGrupe } from './nowaGrupa.ts'
import type { WejscieNowejGrupy } from './nowaGrupa.ts'
import type { PrzedrostekId } from './id.ts'
import { DOMYSLNE_PROGI } from './typy.ts'
import type { DaneRemika, Grupa, GrupaGracz } from './typy.ts'

// Fikcyjne dane: Paczka A (Ala, Bartek), partyjka Wakacje (Ala + znajomy Ewa)
const czas = { utworzono: '2024-01-01T12:00:00.000Z', zmieniono: '2024-01-01T12:00:00.000Z', usunieto: false }
const grupa = (id: string, nazwa: string, typ?: Grupa['typ']): Grupa => ({ id, nazwa, progi: DOMYSLNE_PROGI, ...czas, ...(typ ? { typ } : {}) })
const gg = (grupaId: string, graczId: string, kolejnosc: number): GrupaGracz => ({ id: `${grupaId}:${graczId}`, grupaId, graczId, kolejnosc, ...czas })
const dane: DaneRemika = {
  grupy: [grupa('gr_a', 'Paczka A'), grupa('gr_wak', 'Wakacje', 'partyjka')],
  gracze: ['ala', 'bartek', 'celina', 'ewa'].map((x) => ({ id: `gc_${x}`, imie: x, ...czas })),
  grupaGracze: [gg('gr_a', 'gc_ala', 1), gg('gr_a', 'gc_bartek', 2), gg('gr_wak', 'gc_ala', 1), gg('gr_wak', 'gc_ewa', 2)],
  lokalizacje: [], gry: [], graGracze: [], rundyWyniki: [],
}
const wejscie = (z: Partial<WejscieNowejGrupy> = {}): WejscieNowejGrupy => ({
  nazwa: 'Paczka B', data: '2026-12-17', miejsce: { rodzaj: 'brak' }, gracze: ['gc_celina', 'gc_ala'], ...z,
})
const losowe = () => {
  let n = 0
  return (p: PrzedrostekId) => `${p}${String(++n).padStart(10, '0')}`
}

describe('sprawdzNowaGrupe', () => {
  it('poprawny formularz = brak błędów', () => expect(sprawdzNowaGrupe(dane, wejscie())).toEqual([]))

  it('nazwa: pusta, za długa, zajęta przez grupę stałą (nie przez partyjkę)', () => {
    expect(sprawdzNowaGrupe(dane, wejscie({ nazwa: ' ' }))).toContain('Wpisz nazwę grupy.')
    expect(sprawdzNowaGrupe(dane, wejscie({ nazwa: 'x'.repeat(61) })).join()).toMatch(/za długa/)
    expect(sprawdzNowaGrupe(dane, wejscie({ nazwa: ' paczka  a ' })).join()).toMatch(/już istnieje/)
    expect(sprawdzNowaGrupe(dane, wejscie({ nazwa: 'Wakacje' }))).toEqual([])
  })

  it('gracze: min. 2, bez powtórzeń, bez znajomych z partyjek', () => {
    expect(sprawdzNowaGrupe(dane, wejscie({ gracze: ['gc_ala'] }))).toContain('Potrzeba co najmniej 2 graczy.')
    expect(sprawdzNowaGrupe(dane, wejscie({ gracze: ['gc_ala', 'gc_ala'] }))).toContain('Ten sam gracz występuje dwa razy.')
    expect(sprawdzNowaGrupe(dane, wejscie({ gracze: ['gc_ala', 'gc_ewa'] }))).toContain('Wybrany gracz nie jest dostępny w grupie stałej.')
  })

  it('data niepoprawna', () => expect(sprawdzNowaGrupe(dane, wejscie({ data: '2026-02-30' }))).toContain('Wpisz poprawną datę.'))
})

describe('zbudujNowaGrupe', () => {
  it('grupa stała z domyślnymi progami, lista graczy w kolejności przy stole, potem gra i skład', () => {
    const { graId, zmiany } = zbudujNowaGrupe(dane, wejscie({ nazwa: '  Paczka   B ' }), new Date('2026-12-17T18:00:00.000Z'), losowe())
    expect(zmiany.map((z) => z.tabela)).toEqual(['grupy', 'grupa_gracze', 'grupa_gracze', 'gry', 'gra_gracze', 'gra_gracze'])
    expect(zmiany[0].rekord).toMatchObject({ id: 'gr_0000000001', nazwa: 'Paczka B', typ: 'stala', progi: DOMYSLNE_PROGI })
    expect(zmiany[1].rekord).toMatchObject({ id: 'gr_0000000001:gc_celina', kolejnosc: 1 })
    expect(zmiany[2].rekord).toMatchObject({ graczId: 'gc_ala', kolejnosc: 2 })
    expect(zmiany[3].rekord).toMatchObject({ id: graId, grupaId: 'gr_0000000001', status: 'w_toku' })
  })

  it('niepoprawny formularz rzuca błąd', () => {
    expect(() => zbudujNowaGrupe(dane, wejscie({ nazwa: '' }))).toThrow(/nazwę grupy/)
  })
})

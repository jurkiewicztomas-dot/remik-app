import { describe, expect, it } from 'vitest'
import { bladNowegoImienia, sprawdzNowaPartyjke, zbudujNowaPartyjke } from './nowaPartyjka.ts'
import type { PozycjaSkladu, WejscieNowejPartyjki } from './nowaPartyjka.ts'
import { graczeDoWyboru, propozycjaDlaPartyjki, propozycjaZGry } from './partyjka.ts'
import type { PrzedrostekId } from './id.ts'
import { DOMYSLNE_PROGI } from './typy.ts'
import type { DaneRemika, Gra, GraGracz, Grupa, GrupaGracz } from './typy.ts'

// Fikcyjne dane: Paczka A (Ala, Bartek), Paczka B (Celina); partyjka „Wakacje” (Ala + znajomi Ewa, Franek)
// z jedną zakończoną grą (kolejność przy stole: Franek, Ala, Ewa); partyjka „Weekend” (znajomy Gabriel).
const czas = { utworzono: '2024-01-01T12:00:00.000Z', zmieniono: '2024-01-01T12:00:00.000Z', usunieto: false }
const progi = DOMYSLNE_PROGI
const grupa = (id: string, nazwa: string, typ?: Grupa['typ']): Grupa => ({ id, nazwa, progi, ...czas, ...(typ ? { typ } : {}) })
const gg = (grupaId: string, graczId: string, kolejnosc: number): GrupaGracz => ({
  id: `${grupaId}:${graczId}`, grupaId, graczId, kolejnosc, ...czas,
})
const gra: Gra = { id: 'ga_wak1', grupaId: 'gr_wak', data: '2024-06-02', lokalizacjaId: 'lk_dom', status: 'zakonczona', ...czas }
const sklad = (graId: string, kolejnosc: string[]): GraGracz[] =>
  kolejnosc.map((graczId, i) => ({ id: `${graId}:${graczId}`, graId, graczId, miejscePrzyStole: i + 1, ...czas }))

const dane: DaneRemika = {
  grupy: [grupa('gr_a', 'Paczka A'), grupa('gr_b', 'Paczka B', 'stala'), grupa('gr_wak', 'Wakacje', 'partyjka'), grupa('gr_wee', 'Weekend', 'partyjka')],
  gracze: ['ala', 'bartek', 'celina', 'ewa', 'franek', 'gabriel'].map((x) => ({ id: `gc_${x}`, imie: x[0].toUpperCase() + x.slice(1), ...czas })),
  grupaGracze: [
    gg('gr_a', 'gc_ala', 1), gg('gr_a', 'gc_bartek', 2), gg('gr_b', 'gc_celina', 1),
    gg('gr_wak', 'gc_ala', 1), gg('gr_wak', 'gc_ewa', 2), gg('gr_wak', 'gc_franek', 3),
    gg('gr_wee', 'gc_gabriel', 1),
  ],
  lokalizacje: [{ id: 'lk_dom', nazwa: 'Dom Testowy', ...czas }],
  gry: [gra],
  graGracze: sklad('ga_wak1', ['gc_franek', 'gc_ala', 'gc_ewa']),
  rundyWyniki: [],
}

const istn = (...ids: string[]): PozycjaSkladu[] => ids.map((id) => ({ rodzaj: 'istniejacy', id }))
const nowy = (imie: string): PozycjaSkladu => ({ rodzaj: 'nowy', imie })
const wejscie = (zmiany: Partial<WejscieNowejPartyjki> = {}): WejscieNowejPartyjki => ({
  partyjka: { rodzaj: 'nowa', nazwa: 'Partyjka 16.12.2026' },
  data: '2026-12-16',
  miejsce: { rodzaj: 'brak' },
  sklad: [...istn('gc_ala'), nowy('Hubert'), nowy('Iga')],
  ...zmiany,
})
const losowe = () => {
  let n = 0
  return (p: PrzedrostekId) => `${p}${String(++n).padStart(10, '0')}`
}
const tabele = (z: { tabela: string }[]) => z.map((x) => x.tabela)

describe('sprawdzNowaPartyjke', () => {
  it('poprawny formularz = brak błędów (nowa partyjka z gracza grupy stałej i dwóch znajomych)', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie())).toEqual([])
  })

  it('nazwa nowej partyjki: pusta, za długa, zajęta (bez względu na wielkość liter)', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'nowa', nazwa: '   ' } }))).toContain('Wpisz nazwę partyjki.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'nowa', nazwa: 'x'.repeat(61) } })).join()).toMatch(/za długa/)
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'nowa', nazwa: ' wakacje ' } })).join()).toMatch(/już istnieje/)
    // grupa STAŁA o tej samej nazwie nie blokuje
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'nowa', nazwa: 'Paczka A' } }))).toEqual([])
  })

  it('istniejąca partyjka musi istnieć i być partyjką (nie grupą stałą)', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_a' } }))).toContain('Wybrana partyjka nie istnieje.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_nie' } }))).toContain('Wybrana partyjka nie istnieje.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_wak' } }))).toEqual([])
  })

  it('2–8 graczy, bez powtórzeń; data i miejsce jak w grze grupy stałej', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: istn('gc_ala') }))).toContain('Potrzeba co najmniej 2 graczy.')
    const dziewieciu = [...istn('gc_ala', 'gc_bartek', 'gc_celina'), ...'ABCDEF'.split('').map((x) => nowy(`Znajomy ${x}`))]
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: dziewieciu }))).toContain('Najwyżej 8 graczy.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: istn('gc_ala', 'gc_ala') }))).toContain('Ten sam gracz występuje dwa razy.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ data: '2026-02-30' }))).toContain('Wpisz poprawną datę.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ miejsce: { rodzaj: 'nowe', nazwa: ' ' } })).join()).toMatch(/nazwę nowego miejsca/)
  })

  it('znajomi: duplikat imienia w składzie (także z inną wielkością liter) jest zablokowany', () => {
    const bledy = sprawdzNowaPartyjke(dane, wejscie({ sklad: [...istn('gc_ala'), nowy('Hubert'), nowy(' hubert ')] }))
    expect(bledy.join()).toMatch(/hubert.*już w składzie/i)
  })

  it('imię równe graczowi grupy stałej jest zablokowane z podpowiedzią „wybierz z listy”', () => {
    const bledy = sprawdzNowaPartyjke(dane, wejscie({ sklad: [...istn('gc_ala'), nowy('bartek')] }))
    expect(bledy.join()).toMatch(/jest już na liście graczy – wybierz z listy/)
  })

  it('imię równe znajomemu TEJ partyjki jest zablokowane, a znajomego innej partyjki – dozwolone (to inna osoba)', () => {
    const wWakacjach = (imie: string) =>
      sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_wak' }, sklad: [...istn('gc_ala'), nowy(imie)] }))
    expect(wWakacjach('Ewa').join()).toMatch(/jest już na liście graczy/)
    expect(wWakacjach('Gabriel')).toEqual([]) // Gabriel jest znajomym partyjki „Weekend”
    // nowa partyjka: Ewa z „Wakacji” to osobna osoba
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: [...istn('gc_ala'), nowy('Ewa')] }))).toEqual([])
  })

  it('imię: puste i za długie', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: [...istn('gc_ala'), nowy('  ')] }))).toContain('Wpisz imię znajomego.')
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: [...istn('gc_ala'), nowy('x'.repeat(31))] })).join()).toMatch(/za długie/)
  })

  it('znajomy innej partyjki nie może wejść do składu przez ID (nie jest oferowany)', () => {
    expect(sprawdzNowaPartyjke(dane, wejscie({ sklad: istn('gc_ala', 'gc_gabriel') }))).toContain('Wybrany gracz nie jest dostępny w tej partyjce.')
    // znajomy TEJ partyjki – dozwolony
    expect(sprawdzNowaPartyjke(dane, wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_wak' }, sklad: istn('gc_ala', 'gc_ewa') }))).toEqual([])
  })
})

describe('bladNowegoImienia (przy dodawaniu znajomego)', () => {
  it('null, gdy imię jest wolne; uwzględnia już dopisanych znajomych', () => {
    expect(bladNowegoImienia(dane, 'Hubert', null, [])).toBeNull()
    expect(bladNowegoImienia(dane, 'hubert', null, [nowy('Hubert')])).toMatch(/już w składzie/)
    expect(bladNowegoImienia(dane, ' Ala ', null, [])).toMatch(/już na liście graczy/)
  })
})

describe('zbudujNowaPartyjke', () => {
  it('nowa partyjka: grupa (typ partyjka, domyślne progi), znajomi, członkostwo, gra i skład w kolejności przy stole', () => {
    const { graId, zmiany } = zbudujNowaPartyjke(dane, wejscie(), new Date('2026-12-16T18:00:00.000Z'), losowe())
    expect(tabele(zmiany)).toEqual([
      'grupy', 'gracze', 'gracze', 'grupa_gracze', 'grupa_gracze', 'grupa_gracze', 'gry', 'gra_gracze', 'gra_gracze', 'gra_gracze',
    ])
    const [grupaRek, hubert, iga] = zmiany.map((z) => z.rekord) as never[] as Record<string, unknown>[]
    expect(grupaRek).toMatchObject({ id: 'gr_0000000001', nazwa: 'Partyjka 16.12.2026', typ: 'partyjka', progi: DOMYSLNE_PROGI })
    expect(grupaRek.progi).not.toBe(DOMYSLNE_PROGI) // kopia, nie wspólny obiekt
    expect(hubert).toMatchObject({ id: 'gc_0000000002', imie: 'Hubert' })
    expect(iga).toMatchObject({ imie: 'Iga' })
    const czlonkostwa = zmiany.filter((z) => z.tabela === 'grupa_gracze').map((z) => z.rekord)
    expect(czlonkostwa).toMatchObject([
      { id: 'gr_0000000001:gc_ala', graczId: 'gc_ala', kolejnosc: 1 },
      { graczId: 'gc_0000000002', kolejnosc: 2 },
      { graczId: 'gc_0000000003', kolejnosc: 3 },
    ])
    const graRek = zmiany.find((z) => z.tabela === 'gry')!.rekord
    expect(graRek).toMatchObject({ id: graId, grupaId: 'gr_0000000001', data: '2026-12-16', status: 'w_toku', lokalizacjaId: null })
    expect(zmiany.filter((z) => z.tabela === 'gra_gracze').map((z) => z.rekord)).toMatchObject([
      { graczId: 'gc_ala', miejscePrzyStole: 1 },
      { graczId: 'gc_0000000002', miejscePrzyStole: 2 },
      { graczId: 'gc_0000000003', miejscePrzyStole: 3 },
    ])
  })

  it('kontynuacja: bez nowej grupy; dopisuje tylko brakujących członków (nowy znajomy, gracz grupy stałej)', () => {
    const { zmiany } = zbudujNowaPartyjke(
      dane,
      wejscie({ partyjka: { rodzaj: 'istniejaca', id: 'gr_wak' }, sklad: [...istn('gc_franek', 'gc_ala', 'gc_bartek'), nowy('Hubert')] }),
      new Date('2026-12-16T18:00:00.000Z'),
      losowe(),
    )
    expect(tabele(zmiany)).toEqual(['gracze', 'grupa_gracze', 'grupa_gracze', 'gry', 'gra_gracze', 'gra_gracze', 'gra_gracze', 'gra_gracze'])
    // Franek i Ala są już w partyjce; Bartek (grupa stała) i Hubert dochodzą, numeracja kontynuuje (max było 3)
    expect(zmiany.filter((z) => z.tabela === 'grupa_gracze').map((z) => z.rekord)).toMatchObject([
      { id: 'gr_wak:gc_bartek', grupaId: 'gr_wak', kolejnosc: 4 },
      { grupaId: 'gr_wak', kolejnosc: 5 },
    ])
    expect(zmiany.find((z) => z.tabela === 'gry')!.rekord).toMatchObject({ grupaId: 'gr_wak' })
  })

  it('nowe miejsce tworzy lokalizację, istniejące jest używane', () => {
    const z1 = zbudujNowaPartyjke(dane, wejscie({ miejsce: { rodzaj: 'nowe', nazwa: 'Plaża' } }), new Date(), losowe()).zmiany
    expect(tabele(z1)).toContain('lokalizacje')
    const z2 = zbudujNowaPartyjke(dane, wejscie({ miejsce: { rodzaj: 'istniejace', id: 'lk_dom' } }), new Date(), losowe()).zmiany
    expect(tabele(z2)).not.toContain('lokalizacje')
    expect(z2.find((z) => z.tabela === 'gry')!.rekord).toMatchObject({ lokalizacjaId: 'lk_dom' })
  })

  it('niepoprawny formularz rzuca błąd i nic nie buduje', () => {
    expect(() => zbudujNowaPartyjke(dane, wejscie({ sklad: istn('gc_ala') }))).toThrow(/co najmniej 2/)
  })

  it('po zapisie znajomi nie są oferowani w trybie GRUPA i w innych partyjkach, ale są w swojej', () => {
    const { zmiany } = zbudujNowaPartyjke(dane, wejscie(), new Date(), losowe())
    const po: DaneRemika = {
      ...dane,
      grupy: [...dane.grupy, ...zmiany.filter((z) => z.tabela === 'grupy').map((z) => z.rekord as Grupa)],
      gracze: [...dane.gracze, ...zmiany.filter((z) => z.tabela === 'gracze').map((z) => z.rekord as never)],
      grupaGracze: [...dane.grupaGracze, ...zmiany.filter((z) => z.tabela === 'grupa_gracze').map((z) => z.rekord as GrupaGracz)],
    }
    const imiona = (tryb: 'grupa' | 'partyjka', id: string | null = null) => graczeDoWyboru(po, tryb, id).map((g) => g.imie)
    expect(imiona('grupa')).not.toContain('Hubert')
    expect(imiona('partyjka', 'gr_wak')).not.toContain('Hubert')
    expect(imiona('partyjka', 'gr_0000000001' as string)).toEqual(expect.arrayContaining(['Hubert', 'Iga']))
  })
})

describe('propozycja następnej gry', () => {
  it('z gry partyjki: skład w kolejności przy stole i to samo miejsce', () => {
    expect(propozycjaZGry(dane, 'ga_wak1')).toEqual({
      partyjkaId: 'gr_wak', gracze: ['gc_franek', 'gc_ala', 'gc_ewa'], lokalizacjaId: 'lk_dom',
    })
  })

  it('gra grupy stałej i nieistniejąca – brak propozycji', () => {
    const stala: DaneRemika = { ...dane, gry: [...dane.gry, { ...gra, id: 'ga_a', grupaId: 'gr_a' }] }
    expect(propozycjaZGry(stala, 'ga_a')).toBeNull()
    expect(propozycjaZGry(dane, 'ga_brak')).toBeNull()
  })

  it('z partyjki: wg ostatniej gry (data, potem utworzono); partyjka bez gier – null', () => {
    const druga: DaneRemika = {
      ...dane,
      gry: [...dane.gry, { ...gra, id: 'ga_wak2', data: '2026-12-01', lokalizacjaId: null }],
      graGracze: [...dane.graGracze, ...sklad('ga_wak2', ['gc_ala', 'gc_ewa'])],
    }
    expect(propozycjaDlaPartyjki(druga, 'gr_wak')).toEqual({ partyjkaId: 'gr_wak', gracze: ['gc_ala', 'gc_ewa'], lokalizacjaId: null })
    expect(propozycjaDlaPartyjki(dane, 'gr_wee')).toBeNull()
  })
})

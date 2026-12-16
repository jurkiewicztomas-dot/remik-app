// Testy kreatora statystyk (etap 6, docs/kreator.md) na fikcyjnych grach; oczekiwane wyniki policzone ręcznie
// albo porównane z silnikiem WYNIKÓW (parytet – ten sam zbiór gier i te same reguły).
import { describe, expect, it } from 'vitest'
import { zbudujDane } from './daneTestowe.ts'
import type { OpisGry } from './daneTestowe.ts'
import { bledyDefinicji, odczytajDefinicjeZMeta, podpowiedzKierunku, sprawdzOdwolania } from './definicja.ts'
import type { DefinicjaStatystyki, Warunek } from './definicja.ts'
import { policzDefinicje } from './definicje.ts'
import type { WierszDefinicji } from './definicje.ts'
import { policzForme } from './forma.ts'
import { najwiecejWygranych } from './pulpit.ts'
import { POZYCJE, STATUSY, policzStatystyki } from './silnik.ts'
import type { RodzajPassy } from './silnik.ts'
import { filtrujGry, przygotujGry } from './zbiorGier.ts'

const gra = (id: string, data: string, miejsce: string | null, gracze: string[], rundy: (number | null)[][], grupa = 'gr_1'): OpisGry => ({
  id, grupa, data, miejsce, gracze: gracze.map((g) => `gc_${g}`), rundy,
})

// Grupa 1 (sumy i pozycje w komentarzach):
// ga_1 2024-01-10 X: A −80 (1.), B −50 (2.), C 471 (3., ostatni)
// ga_2 2024-02-10 Y: B −20 (1.), A 10 (2., ostatni)
// ga_3 2024-03-10 X: B −70 (1.), C −45 (2.), D 85 (3., ostatni); D bez wyniku w rundzie 2
// ga_4 2025-01-05 bez miejsca: A −50 (1.), E 30 (2.), C 100 i D 100 (3., obaj ostatni)
// ga_5 2025-02-05 X: B −30, A −10; E w składzie bez żadnej rundy
// ga_6 2025-03-01 X – Grupa 2, poza filtrem
const GRY = [
  gra('ga_1', '2024-01-10', 'lk_x', ['a', 'b', 'c'], [[-50, 40, 90], [20, -100, 81], [-50, 10, 300]]),
  gra('ga_2', '2024-02-10', 'lk_y', ['a', 'b'], [[-50, 30], [60, -50]]),
  gra('ga_3', '2024-03-10', 'lk_x', ['b', 'c', 'd'], [[-100, 5, 85], [30, -50, null]]),
  gra('ga_4', '2025-01-05', null, ['a', 'c', 'd', 'e'], [[-50, 100, 100, 30]]),
  gra('ga_5', '2025-02-05', 'lk_x', ['a', 'b', 'e'], [[-50, 20, null], [40, -50, null]]),
  gra('ga_6', '2025-03-01', 'lk_x', ['a', 'e', 'f'], [[-50, 40, 50]], 'gr_2'),
]
const DANE = zbudujDane(GRY)
const WSZYSTKIE = przygotujGry(DANE)

const def = (zmiany: Partial<DefinicjaStatystyki> & Pick<DefinicjaStatystyki, 'jednostka' | 'metryka'>): DefinicjaStatystyki => ({
  wersja: 1,
  id: 'sd_test000000',
  nazwa: 'Test',
  utworzono: '2026-12-20T18:00:00.000Z',
  zmieniono: '2026-12-20T18:00:00.000Z',
  filtr: { grupaIds: ['gr_1'] },
  grupuj: ['gracz'],
  kierunek: 'neutralny',
  ...zmiany,
})

const WYGRANE: Warunek = { rodzaj: 'status', statusy: ['super_win', 'win'] }

/** Przykład 5.1 z docs/kreator.md – kryterium etapu */
const KRYTERIUM = def({ jednostka: 'runda', metryka: 'liczba', warunek: WYGRANE, filtr: { grupaIds: ['gr_1'], ostatnieN: 3 }, kierunek: 'wiecej_lepiej' })

const policz = (d: DefinicjaStatystyki) => policzDefinicje(WSZYSTKIE, d)
const wartosci = (wiersze: WierszDefinicji[]) => Object.fromEntries(wiersze.map((w) => [w.id, w.wartosc]))
const zGracza = (wiersze: WierszDefinicji[]) => Object.fromEntries(wiersze.map((w) => [w.klucz.graczId!.slice(3), w.wartosc]))

describe('kryterium etapu: wygrane rundy z 3 ostatnich gier = kafelek pulpitu', () => {
  const gryGrupy = filtrujGry(WSZYSTKIE, { grupaIds: ['gr_1'] })
  const forma = policzForme(gryGrupy)
  const wynik = policz(KRYTERIUM)

  it('te same gry (okno 3 najnowszych gier zbioru)', () => {
    expect(wynik.gry.map((g) => g.id)).toEqual(forma.gry.map((g) => g.graId))
    expect(wynik.gry.map((g) => g.id)).toEqual(['ga_3', 'ga_4', 'ga_5'])
  })

  it('te same liczby dla każdego gracza (brak wiersza = 0)', () => {
    for (const [graczId, f] of forma.gracze) {
      const wiersz = wynik.wiersze.find((w) => w.klucz.graczId === graczId)
      expect([graczId, wiersz?.wartosc ?? 0]).toEqual([graczId, f.wygraneRundy])
    }
    // Ręcznie: B – super win w ga_3 i win w ga_5; A – win w ga_4 i ga_5; C – win w ga_3
    expect(zGracza(wynik.wiersze)).toEqual({ a: 2, b: 2, c: 1, d: 0, e: 0 })
  })

  it('ci sami najlepsi co w kafelku', () => {
    const kafelek = najwiecejWygranych(forma, DANE)!
    const najwiecej = Math.max(...wynik.wiersze.map((w) => w.wartosc ?? 0))
    expect(kafelek.wygrane).toBe(najwiecej)
    expect(kafelek.gracze.lista.map((g) => g.graczId).sort()).toEqual(
      wynik.wiersze.filter((w) => w.wartosc === najwiecej).map((w) => w.klucz.graczId).sort(),
    )
  })
})

describe('parytet z silnikiem WYNIKÓW (ten sam zbiór gier)', () => {
  const statystyki = policzStatystyki(filtrujGry(WSZYSTKIE, { grupaIds: ['gr_1'] }))
  const wiersz = (d: DefinicjaStatystyki, graczId: string) => policz(d).wiersze.find((w) => w.klucz.graczId === graczId)!
  const R = (z: Omit<Parameters<typeof def>[0], 'jednostka'>) => def({ jednostka: 'runda', ...z })
  const G = (z: Omit<Parameters<typeof def>[0], 'jednostka'>) => def({ jednostka: 'gra', ...z })
  const NA_POZYCJI = { pierwsza: 1, druga: 2, trzecia: 3, ostatnia: 'ostatnia' } as const
  const PASSY_KREATORA: Record<RodzajPassy, DefinicjaStatystyki> = {
    wygrane: R({ metryka: 'passa', warunek: WYGRANE }),
    wyjscie: R({ metryka: 'passa', warunek: { rodzaj: 'status', statusy: ['wyjscie'] } }),
    bez_wyjscia: R({ metryka: 'passa', warunek: { rodzaj: 'status', statusy: ['bez_wyjscia'] } }),
    ...Object.fromEntries(POZYCJE.map((p) => [p, G({ metryka: 'passa', warunek: { rodzaj: 'pozycja', pozycje: [NA_POZYCJI[p]] } })])),
  } as Record<RodzajPassy, DefinicjaStatystyki>

  for (const g of statystyki.gracze) {
    it(`${g.graczId}: rundy, gry, suma, średnie, udziały, rekordy, pozycje, passy, ranking`, () => {
      expect(wiersz(R({ metryka: 'liczba' }), g.graczId).wartosc).toBe(g.rund)
      expect(wiersz(G({ metryka: 'liczba' }), g.graczId).wartosc).toBe(g.gier)
      expect(wiersz(R({ metryka: 'suma', wartosc: 'punkty_rundy' }), g.graczId).wartosc).toBe(g.suma)
      const srednia = wiersz(R({ metryka: 'srednia', wartosc: 'punkty_rundy', kierunek: 'mniej_lepiej' }), g.graczId)
      expect(srednia.wartosc).toBe(g.sredniaNaRunde)
      expect(srednia.porownywalny).toBe(g.porownywalny)
      expect(srednia.pozycja?.pozycja ?? null).toBe(g.pozycja)
      for (const st of STATUSY) {
        expect(wiersz(R({ metryka: 'procent', warunek: { rodzaj: 'status', statusy: [st] } }), g.graczId).wartosc).toBe(g.sposoby[st].udzial)
      }
      expect(wiersz(R({ metryka: 'procent', warunek: WYGRANE }), g.graczId).wartosc).toBe(g.wygrana.udzial)
      const sredniaPrzy = (st: 'wyjscie' | 'bez_wyjscia') =>
        wiersz(R({ metryka: 'srednia', wartosc: 'punkty_rundy', warunek: { rodzaj: 'status', statusy: [st] } }), g.graczId).wartosc
      expect(sredniaPrzy('wyjscie')).toBe(g.srednia.wyjscie)
      expect(sredniaPrzy('bez_wyjscia')).toBe(g.srednia.bezWyjscia)
      expect(wiersz(R({ metryka: 'max', wartosc: 'punkty_rundy' }), g.graczId).wartosc).toBe(g.maxRunda?.punkty ?? null)
      expect(wiersz(G({ metryka: 'max', wartosc: 'suma_gry' }), g.graczId).wartosc).toBe(g.maxGra?.punkty ?? null)
      expect(wiersz(G({ metryka: 'min', wartosc: 'suma_gry' }), g.graczId).wartosc).toBe(g.minGra?.punkty ?? null)
      expect(wiersz(G({ metryka: 'srednia', wartosc: 'pozycja_gry' }), g.graczId).wartosc).toBe(g.sredniaPozycja)
      for (const p of POZYCJE) {
        const w = wiersz(G({ metryka: 'procent', warunek: { rodzaj: 'pozycja', pozycje: [NA_POZYCJI[p]] } }), g.graczId)
        expect([p, w.wartosc, w.licznik ?? 0]).toEqual([p, g.pozycje[p].udzial, g.pozycje[p].liczba])
      }
      for (const [rodzaj, d] of Object.entries(PASSY_KREATORA)) {
        expect([rodzaj, wiersz(d, g.graczId).passa]).toEqual([rodzaj, g.passy[rodzaj as RodzajPassy]])
      }
    })
  }
})

describe('filtry zbioru gier (kolejność: grupy → miejsca → okres → ostatnie N)', () => {
  const rundy = (filtr: DefinicjaStatystyki['filtr']) => policz(def({ jednostka: 'runda', metryka: 'liczba', filtr }))

  it('okres: rok, miesiąc, zakres z końcami włącznie', () => {
    const rok = rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'rok', rok: 2025 } })
    expect([rok.gier, zGracza(rok.wiersze)]).toEqual([2, { a: 3, b: 2, c: 1, d: 1, e: 1 }])
    expect(rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'miesiac', rok: 2024, miesiac: 2 } }).gry.map((g) => g.id)).toEqual(['ga_2'])
    const zakres = rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'zakres', od: '2024-02-10', do: '2025-01-05' } })
    expect(zakres.gry.map((g) => g.id)).toEqual(['ga_2', 'ga_3', 'ga_4'])
    expect(rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'zakres', od: '2025-01-06' } }).gry.map((g) => g.id)).toEqual(['ga_5'])
  })

  it('miejsca: lista, „bez miejsca” = null', () => {
    expect(rundy({ grupaIds: ['gr_1'], lokalizacjaIds: [null] }).gry.map((g) => g.id)).toEqual(['ga_4'])
    expect(rundy({ grupaIds: ['gr_1'], lokalizacjaIds: ['lk_x', 'lk_y'] }).gier).toBe(4)
  })

  it('ostatnie N po okresie: N najnowszych gier całego zbioru', () => {
    const wynik = rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'rok', rok: 2024 }, ostatnieN: 2 })
    expect([wynik.gry.map((g) => g.id), wynik.rund]).toEqual([['ga_2', 'ga_3'], 4])
    expect(zGracza(wynik.wiersze)).toEqual({ a: 2, b: 4, c: 2, d: 1 })
  })

  it('grupy: obie grupy razem, pusty zbiór bez wierszy', () => {
    expect(rundy({ grupaIds: ['gr_1', 'gr_2'] }).gier).toBe(6)
    const pusty = rundy({ grupaIds: ['gr_1'], okres: { rodzaj: 'rok', rok: 2030 } })
    expect([pusty.gier, pusty.rund, pusty.wiersze]).toEqual([0, 0, []])
  })

  it('filtr graczy ogranicza tylko wiersze – pozycja liczona wśród wszystkich', () => {
    const wynik = policz(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'punkty_rundy', kierunek: 'mniej_lepiej', filtr: { grupaIds: ['gr_1'], graczIds: ['gc_c'] } }))
    // Średnie: B −18,9, A −16,25, C 87,7, D 92,5 (E 1 runda < próg 2) → C 3. z 4
    expect(wynik.wiersze.map((w) => [w.klucz.graczId, w.pozycja])).toEqual([['gc_c', { pozycja: 3, z: 4 }]])
  })
})

describe('metryki na grach i gra bez rund gracza', () => {
  it('% ostatniej pozycji: remis na końcu liczy się każdemu; gra bez rund w mianowniku', () => {
    const wynik = policz(def({ jednostka: 'gra', metryka: 'procent', warunek: { rodzaj: 'pozycja', pozycje: ['ostatnia'] } }))
    const w = Object.fromEntries(wynik.wiersze.map((x) => [x.klucz.graczId!.slice(3), [x.licznik, x.mianownik]]))
    // C: ostatni w ga_1 i ga_4 (z D), 2. w ga_3; D: ostatni w ga_3 i ga_4; E: 2. w ga_4, ga_5 bez rund
    expect([w.c, w.d, w.e]).toEqual([[2, 3], [2, 2], [0, 2]])
  })

  it('gracz w składzie bez jednostek: liczba i suma 0, średnia, max i % „—”', () => {
    const okres = { grupaIds: ['gr_1'], okres: { rodzaj: 'rok' as const, rok: 2025 }, lokalizacjaIds: ['lk_x'] }
    const e = (d: DefinicjaStatystyki) => policz(d).wiersze.find((w) => w.klucz.graczId === 'gc_e')!.wartosc
    expect(e(def({ jednostka: 'runda', metryka: 'liczba', filtr: okres }))).toBe(0)
    expect(e(def({ jednostka: 'runda', metryka: 'suma', wartosc: 'punkty_rundy', filtr: okres }))).toBe(0)
    expect(e(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'punkty_rundy', filtr: okres }))).toBeNull()
    expect(e(def({ jednostka: 'gra', metryka: 'max', wartosc: 'pozycja_gry', filtr: okres }))).toBeNull()
    expect(e(def({ jednostka: 'runda', metryka: 'procent', warunek: WYGRANE, filtr: okres }))).toBeNull()
  })
})

describe('passy', () => {
  const passa = (filtr: DefinicjaStatystyki['filtr'], grupuj: DefinicjaStatystyki['grupuj'] = ['gracz']) =>
    policz(def({ jednostka: 'runda', metryka: 'passa', warunek: WYGRANE, filtr, grupuj })).wiersze.filter((w) => w.klucz.graczId === 'gc_a')

  it('bez okresu: dwie passy po 2 → najnowsza (przez granice gier)', () => {
    expect(passa({ grupaIds: ['gr_1'] }).map((w) => w.passa)).toEqual([{ dlugosc: 2, od: '2025-01-05', do: '2025-02-05' }])
  })

  it('okres ucina passę na granicy', () => {
    // Bez okresu A ma win w 3. rundzie ga_1 i w 1. rundzie ga_2; od 2024-02-01 zostaje tylko ta druga
    const [w] = passa({ grupaIds: ['gr_1'], okres: { rodzaj: 'zakres', od: '2024-02-01', do: '2024-12-31' } })
    expect([w.wartosc, w.passa]).toEqual([1, { dlugosc: 1, od: '2024-02-10', do: '2024-02-10' }])
  })

  it('grupowanie po roku: każdy rok osobno', () => {
    expect(passa({ grupaIds: ['gr_1'] }, ['gracz', 'rok']).map((w) => [w.klucz.rok, w.passa])).toEqual([
      [2024, { dlugosc: 2, od: '2024-01-10', do: '2024-02-10' }],
      [2025, { dlugosc: 2, od: '2025-01-05', do: '2025-02-05' }],
    ])
  })

  it('gracz z rundami bez takiej passy: 0; gracz bez rund: „—”', () => {
    const w = (od: string) =>
      zGracza(policz(def({ jednostka: 'runda', metryka: 'passa', warunek: WYGRANE, filtr: { grupaIds: ['gr_1'], okres: { rodzaj: 'zakres', od } } })).wiersze)
    // D gra w ga_4 bez wygranej; E w ga_5 jest w składzie, ale bez rund
    expect(w('2025-01-01').d).toBe(0)
    expect(w('2025-02-01').e).toBeNull()
  })
})

describe('grupowanie gracz × rok: próg w obrębie roku', () => {
  const wynik = policz(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'punkty_rundy', grupuj: ['gracz', 'rok'], kierunek: 'mniej_lepiej' }))

  it('wartości, kolejność, pozycje i wyróżnienia w każdym roku', () => {
    // 2024: rundy A 5, B 7, C 5, D 1 → próg 2, D poniżej. Średnie: B −20, A −14, C 85,2, D 85.
    // 2025: rundy A 3, B 2, C 1, D 1, E 1 → próg 1. Średnie: A −20, B −15, E 30, C 100, D 100.
    expect(wynik.wiersze.map((w) => [w.id, w.wartosc, w.porownywalny, w.pozycja?.pozycja ?? null, w.wyroznienie])).toEqual([
      ['gracz=gc_b|rok=2024', -20, true, 1, 'najlepszy'],
      ['gracz=gc_a|rok=2024', -14, true, 2, null],
      ['gracz=gc_c|rok=2024', 85.2, true, 3, 'najgorszy'],
      ['gracz=gc_d|rok=2024', 85, false, null, null],
      ['gracz=gc_a|rok=2025', -20, true, 1, 'najlepszy'],
      ['gracz=gc_b|rok=2025', -15, true, 2, null],
      ['gracz=gc_e|rok=2025', 30, true, 3, null],
      ['gracz=gc_c|rok=2025', 100, true, 4, 'najgorszy'],
      ['gracz=gc_d|rok=2025', 100, true, 4, 'najgorszy'],
    ])
    expect(wynik.wiersze[0].pozycja).toEqual({ pozycja: 1, z: 3 })
  })
})

describe('grupowanie bez gracza (docs/kreator.md, rozdz. 9)', () => {
  it('liczba gier w miejscu = unikalne gry; „bez miejsca” na końcu; bez progu i „k z n”', () => {
    const wynik = policz(def({ jednostka: 'gra', metryka: 'liczba', grupuj: ['lokalizacja'], kierunek: 'wiecej_lepiej' }))
    expect(wynik.wiersze.map((w) => [w.klucz.lokalizacjaId, w.wartosc, w.jednostek, w.porownywalny, w.pozycja, w.wyroznienie])).toEqual([
      ['lk_x', 3, 9, null, null, 'najlepszy'],
      ['lk_y', 1, 2, null, null, 'najgorszy'],
      [null, 1, 4, null, null, 'najgorszy'],
    ])
  })

  it('filtr graczy zawęża jednostki', () => {
    const wynik = policz(def({ jednostka: 'gra', metryka: 'liczba', grupuj: ['lokalizacja'], filtr: { grupaIds: ['gr_1'], graczIds: ['gc_d'] } }))
    expect(wynik.wiersze.map((w) => [w.klucz.lokalizacjaId, w.wartosc])).toEqual([['lk_x', 1], [null, 1]])
  })

  it('rundy z warunkiem: wiersze graczy łącznie; % od wszystkich wierszy roku', () => {
    const superWin = policz(def({ jednostka: 'runda', metryka: 'liczba', warunek: { rodzaj: 'status', statusy: ['super_win'] }, grupuj: ['rok'] }))
    expect(wartosci(superWin.wiersze)).toEqual({ 'rok=2024': 2, 'rok=2025': 0 })
    const bez = policz(def({ jednostka: 'runda', metryka: 'procent', warunek: { rodzaj: 'status', statusy: ['bez_wyjscia'] }, grupuj: ['rok'] }))
    // 2024: 18 wierszy, bez wyjścia: C 90, 81, 300 i D 85; 2025: 8 wierszy, C 100 i D 100
    expect(bez.wiersze.map((w) => [w.klucz.rok, w.licznik, w.mianownik])).toEqual([[2024, 4, 18], [2025, 2, 8]])
  })
})

describe('bledyDefinicji', () => {
  const pola = (d: DefinicjaStatystyki) => bledyDefinicji(d).map((b) => b.pole)

  it('przykłady z docs/kreator.md są poprawne', () => {
    expect(bledyDefinicji(KRYTERIUM)).toEqual([])
    expect(pola(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'punkty_rundy', filtr: { grupaIds: ['gr_1', 'gr_2'], okres: { rodzaj: 'rok', rok: 2026 } } }))).toEqual([])
    expect(pola(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'punkty_rundy', grupuj: ['gracz', 'rok'] }))).toEqual([])
  })

  it('passa: miejsce, grupowanie po miejscu i bez gracza – niedostępna', () => {
    const passa: Pick<DefinicjaStatystyki, 'jednostka' | 'metryka' | 'warunek'> = { jednostka: 'runda', metryka: 'passa', warunek: WYGRANE }
    expect(pola(def({ ...passa, filtr: { grupaIds: ['gr_1'], lokalizacjaIds: ['lk_x'] } }))).toEqual(['metryka'])
    expect(pola(def({ ...passa, grupuj: ['gracz', 'lokalizacja'] }))).toEqual(['metryka'])
    expect(pola(def({ ...passa, grupuj: ['rok'] }))).toEqual(['metryka'])
  })

  it('wartość i warunek pasują do jednostki i metryki', () => {
    expect(pola(def({ jednostka: 'runda', metryka: 'procent' }))).toEqual(['warunek'])
    expect(pola(def({ jednostka: 'gra', metryka: 'suma', wartosc: 'pozycja_gry' }))).toEqual(['wartosc'])
    expect(pola(def({ jednostka: 'runda', metryka: 'srednia', wartosc: 'suma_gry' }))).toEqual(['wartosc'])
    expect(pola(def({ jednostka: 'runda', metryka: 'liczba', wartosc: 'punkty_rundy' }))).toEqual(['wartosc'])
    expect(pola(def({ jednostka: 'runda', metryka: 'liczba', warunek: { rodzaj: 'pozycja', pozycje: [1] } }))).toEqual(['warunek'])
    expect(pola(def({ jednostka: 'gra', metryka: 'liczba', warunek: { rodzaj: 'pozycja', pozycje: [] } }))).toEqual(['warunek'])
    expect(pola(def({ jednostka: 'gra', metryka: 'liczba', warunek: { rodzaj: 'pozycja', pozycje: [1] }, grupuj: ['rok'] }))).toEqual(['grupuj'])
  })

  it('filtr i grupowanie', () => {
    const z = (filtr: DefinicjaStatystyki['filtr']) => pola(def({ jednostka: 'runda', metryka: 'liczba', filtr }))
    expect(z({ grupaIds: [] })).toEqual(['filtr'])
    expect(z({ grupaIds: ['gr_1'], ostatnieN: 0 })).toEqual(['filtr'])
    expect(z({ grupaIds: ['gr_1'], okres: { rodzaj: 'zakres' } })).toEqual(['filtr'])
    expect(z({ grupaIds: ['gr_1'], okres: { rodzaj: 'zakres', od: '2025-01-02', do: '2025-01-01' } })).toEqual(['filtr'])
    expect(z({ grupaIds: ['gr_1'], okres: { rodzaj: 'miesiac', rok: 2025, miesiac: 13 } })).toEqual(['filtr'])
    expect(pola(def({ jednostka: 'runda', metryka: 'liczba', grupuj: ['gracz', 'gracz'] }))).toEqual(['grupuj'])
    expect(pola(def({ jednostka: 'runda', metryka: 'liczba', grupuj: [] }))).toEqual(['grupuj'])
  })

  it('policzDefinicje nie liczy niepoprawnej definicji', () => {
    expect(() => policz(def({ jednostka: 'runda', metryka: 'procent' }))).toThrow(/Niepoprawna definicja/)
  })
})

describe('podpowiedzKierunku', () => {
  it('jak kierunki wbudowanych statystyk', () => {
    expect(podpowiedzKierunku({ metryka: 'liczba', warunek: WYGRANE })).toBe('wiecej_lepiej')
    expect(podpowiedzKierunku({ metryka: 'procent', warunek: { rodzaj: 'status', statusy: ['bez_wyjscia'] } })).toBe('mniej_lepiej')
    expect(podpowiedzKierunku({ metryka: 'procent', warunek: { rodzaj: 'status', statusy: ['wyjscie'] } })).toBe('neutralny')
    expect(podpowiedzKierunku({ metryka: 'passa', warunek: { rodzaj: 'pozycja', pozycje: [1] } })).toBe('wiecej_lepiej')
    expect(podpowiedzKierunku({ metryka: 'procent', warunek: { rodzaj: 'pozycja', pozycje: ['ostatnia'] } })).toBe('mniej_lepiej')
    expect(podpowiedzKierunku({ metryka: 'procent', warunek: { rodzaj: 'pozycja', pozycje: [1, 2] } })).toBe('neutralny')
    expect(podpowiedzKierunku({ metryka: 'srednia', warunek: WYGRANE })).toBe('mniej_lepiej')
    expect(podpowiedzKierunku({ metryka: 'suma' })).toBe('neutralny')
    expect(podpowiedzKierunku({ metryka: 'liczba' })).toBe('neutralny')
  })
})

describe('sprawdzOdwolania', () => {
  const zPartyjka = { ...DANE, grupy: [...DANE.grupy, { ...DANE.grupy[0], id: 'gr_p', nazwa: 'Partyjka 1', typ: 'partyjka' as const }] }
  const odw = (grupaIds: string[], reszta: Partial<DefinicjaStatystyki['filtr']> = {}) =>
    sprawdzOdwolania(def({ jednostka: 'runda', metryka: 'liczba', filtr: { grupaIds, ...reszta } }), zPartyjka)

  it('partyjka tylko sama; brak grupy blokuje; brak miejsca tylko ostrzega', () => {
    expect(odw(['gr_p'])).toEqual({ blokuje: false, ostrzezenia: [] })
    expect(odw(['gr_1', 'gr_2'])).toEqual({ blokuje: false, ostrzezenia: [] })
    expect(odw(['gr_1', 'gr_p']).blokuje).toBe(true)
    expect(odw(['gr_zz']).blokuje).toBe(true)
    const miejsce = odw(['gr_1'], { lokalizacjaIds: ['lk_zz', null] })
    expect([miejsce.blokuje, miejsce.ostrzezenia.length]).toEqual([false, 1])
  })
})

describe('odczytajDefinicjeZMeta', () => {
  it('poprawne wchodzą (także po JSON), nieznana wersja i powtórzone ID są pomijane', () => {
    const json = JSON.parse(JSON.stringify(KRYTERIUM)) as unknown
    const wynik = odczytajDefinicjeZMeta([json, { ...KRYTERIUM, id: 'sd_inna000000', wersja: 2 }, KRYTERIUM, 'tekst', { ...KRYTERIUM, id: 'sd_zla0000000', metryka: 'procent', warunek: undefined }])
    expect(wynik.definicje).toEqual([KRYTERIUM])
    expect(wynik.pominiete.map((p) => p.indeks)).toEqual([1, 2, 3, 4])
  })

  it('brak zapisu = pusta lista; zapis, który nie jest listą, zgłoszony', () => {
    expect(odczytajDefinicjeZMeta(undefined)).toEqual({ definicje: [], pominiete: [] })
    expect(odczytajDefinicjeZMeta({}).pominiete).toHaveLength(1)
  })
})

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { czyNadpisac } from '../src/model/scalanie.ts'
import { BladImportu, dataZeStaregoId, normalizujStatus, zbudujImport } from './import-logika.ts'
import type { ArkuszeGrupy, KonfigImportu, WierszRundy } from './import-logika.ts'

// Wyłącznie fikcyjne dane: gracze Ala, Bartek, Celina; miejsca testowe.
const skrot = (klucz: string) => createHash('sha256').update(klucz).digest()

const konfig: KonfigImportu = {
  wyjscie: '',
  gracze: [
    { klucz: 'ala', imie: 'Ala' },
    { klucz: 'bartek', imie: 'Bartek' },
    { klucz: 'celina', imie: 'Celina' },
  ],
  grupy: [
    { klucz: 'paczka-a', nazwa: 'Paczka A', plik: '', kolumny: { Ala: 'ala', Bartek: 'bartek' } },
    { klucz: 'paczka-b', nazwa: 'Paczka B', plik: '', kolumny: { Bartek: 'bartek', Celina: 'celina' } },
  ],
  lokalizacje: { 'KAWIARNIA TESTOWA': 'Kawiarnia Testowa', 'kawiarnia testowa': 'Kawiarnia Testowa' },
}

const runda = (wiersz: number, idGry: string, nrRundy: number, a: [string, number], b: [string, number], kol = ['Ala', 'Bartek']): WierszRundy => ({
  wiersz,
  idGry,
  nrRundy,
  wyniki: {
    [kol[0]]: { status: a[0], punkty: a[1] },
    [kol[1]]: { status: b[0], punkty: b[1] },
  },
})

function arkusze(): Map<string, ArkuszeGrupy> {
  return new Map([
    [
      'paczka-a',
      {
        kolumny: ['Ala', 'Bartek'],
        rundy: [
          runda(2, '20240301', 1, ['WIN', -50], ['Bez wyjścia', 120]),
          runda(3, '20240301', 2, ['wyjście', 30], ['super win', -100]),
        ],
        gry: [
          // Suma Bartka w arkuszu jest nieaktualna (19 zamiast 20) → raport
          { wiersz: 2, idGry: '20240301', data: '2024-03-01', liczbaRund: 2, sumy: { Ala: -20, Bartek: 19 }, miejsca: { Ala: 1, Bartek: 2 }, lokalizacja: 'KAWIARNIA TESTOWA' },
        ],
      },
    ],
    [
      'paczka-b',
      {
        kolumny: ['Bartek', 'Celina'],
        rundy: [runda(2, '20240302', 1, ['win', -50], ['bez wyjscia', 90], ['Bartek', 'Celina'])],
        gry: [
          { wiersz: 2, idGry: '20240302', data: '2024-03-02', liczbaRund: 1, sumy: { Bartek: -50, Celina: 90 }, miejsca: { Bartek: 1, Celina: 2 }, lokalizacja: 'kawiarnia testowa ' },
        ],
      },
    ],
  ])
}

describe('normalizujStatus', () => {
  it.each([
    ['SUPER WIN', 'super_win'],
    ['Win', 'win'],
    ['Wyjście', 'wyjscie'],
    ['bez  wyjścia', 'bez_wyjscia'],
    ['remis', null],
  ])('%s → %s', (tekst, status) => expect(normalizujStatus(tekst)).toBe(status))
})

describe('dataZeStaregoId', () => {
  it('RRRRMMDD → RRRR-MM-DD', () => expect(dataZeStaregoId('20240301')).toBe('2024-03-01'))
  it('odrzuca nieistniejącą datę', () => expect(dataZeStaregoId('20240231')).toBeNull())
  it('odrzuca inny format', () => expect(dataZeStaregoId('2024-03-01')).toBeNull())
})

describe('zbudujImport', () => {
  const wynik = zbudujImport(konfig, arkusze(), skrot)
  const d = wynik.dane

  it('scala tego samego gracza z dwóch grup i lokalizacje o tej samej nazwie', () => {
    expect(d.grupy).toHaveLength(2)
    expect(d.gracze.map((g) => g.imie).sort()).toEqual(['Ala', 'Bartek', 'Celina'])
    expect(d.grupaGracze).toHaveLength(4)
    expect(d.lokalizacje).toHaveLength(1)
    expect(d.gry.every((g) => g.lokalizacjaId === d.lokalizacje[0].id)).toBe(true)
  })

  it('tworzy gry, składy i wyniki z rund', () => {
    expect(d.gry.map((g) => g.data)).toEqual(['2024-03-01', '2024-03-02'])
    expect(d.gry.every((g) => g.status === 'zakonczona')).toBe(true)
    expect(d.graGracze).toHaveLength(4)
    expect(d.graGracze.every((g) => g.miejscePrzyStole === null)).toBe(true)
    expect(d.rundyWyniki).toHaveLength(6)
    expect(d.rundyWyniki.every((r) => r.rozdawal === null)).toBe(true)
    expect(d.rundyWyniki.map((r) => r.status)).toEqual(['win', 'bez_wyjscia', 'wyjscie', 'super_win', 'win', 'bez_wyjscia'])
  })

  it('znaczniki czasu = data gry, godz. 12:00 UTC; gracz = najwcześniejsza gra', () => {
    expect(d.gry[1].utworzono).toBe('2024-03-02T12:00:00.000Z')
    const bartek = d.gracze.find((g) => g.imie === 'Bartek')!
    expect(bartek.utworzono).toBe('2024-03-01T12:00:00.000Z')
    expect(bartek.zmieniono).toBe(bartek.utworzono)
  })

  it('ID są deterministyczne i mają poprawny format', () => {
    const drugi = zbudujImport(konfig, arkusze(), skrot)
    expect(drugi.dane).toEqual(d)
    expect(d.gry[0].id).toMatch(/^ga_[0-9a-z]{10}$/)
    expect(d.rundyWyniki[0].id).toBe(`${d.gry[0].id}:1:${d.rundyWyniki[0].graczId}`)
  })

  it('raportuje niezgodną sumę z BAZA_GIER, ale liczy z rund', () => {
    expect(wynik.podsumowanie.map((p) => [p.gier, p.rund, p.niezgodneSumy])).toEqual([
      [1, 2, 1],
      [1, 1, 0],
    ])
    expect(wynik.raport).toHaveLength(1)
    expect(wynik.raport[0]).toContain('suma Bartek 19 → 20')
  })

  it('zatrzymuje import przy statusie niezgodnym z punktami', () => {
    const a = arkusze()
    a.get('paczka-a')!.rundy[0].wyniki.Ala.status = 'wyjście'
    expect(() => zbudujImport(konfig, a, skrot)).toThrow(BladImportu)
  })

  it('zatrzymuje import przy luce w numerach rund', () => {
    const a = arkusze()
    a.get('paczka-a')!.rundy[1].nrRundy = 3
    expect(() => zbudujImport(konfig, a, skrot)).toThrow(/numery rund/)
  })

  it('zatrzymuje import przy lokalizacji bez pisowni w konfiguracji', () => {
    const a = arkusze()
    a.get('paczka-b')!.gry[0].lokalizacja = 'NIEZNANE MIEJSCE'
    expect(() => zbudujImport(konfig, a, skrot)).toThrow(/NIEZNANE MIEJSCE/)
  })
})

describe('zbudujImport – poprawka scalGry (gra przeciągnięta na drugi dzień)', () => {
  const POPRAWKA = '2024-04-01T10:00:00.000Z'
  const konfigScal: KonfigImportu = {
    ...konfig,
    scalGry: [{ grupa: 'paczka-a', gra: '20240301', dolacz: '20240302', zmieniono: POPRAWKA }],
  }

  /** Paczka A ma drugą „grę” 02.03 (w Excelu nad grą 01.03), która jest dalszym ciągiem gry 01.03 */
  function arkuszeZDolaczana(): Map<string, ArkuszeGrupy> {
    const a = arkusze()
    const pa = a.get('paczka-a')!
    pa.rundy.unshift(runda(9, '20240302', 1, ['wyjście', 10], ['win', -50]))
    pa.gry[0].sumy.Bartek = 20 // usuwamy celową niezgodność z innych testów
    pa.gry.unshift({ wiersz: 9, idGry: '20240302', data: '2024-03-02', liczbaRund: 1, sumy: { Ala: 10, Bartek: -50 }, miejsca: { Ala: 2, Bartek: 1 }, lokalizacja: 'KAWIARNIA TESTOWA' })
    return a
  }

  const przed = zbudujImport(konfig, arkuszeZDolaczana(), skrot) // import sprzed poprawki
  const wynik = zbudujImport(konfigScal, arkuszeZDolaczana(), skrot)
  const d = wynik.dane
  const graA = d.gry.find((g) => g.data === '2024-03-01')!
  const dolaczona = d.gry.find((g) => g.data === '2024-03-02' && g.grupaId === graA.grupaId)!

  it('dopisuje rundy dołączonej gry na końcu (runda 1 → 3)', () => {
    const rundy = d.rundyWyniki.filter((r) => r.graId === graA.id)
    expect(rundy.map((r) => r.nrRundy)).toEqual([1, 1, 2, 2, 3, 3])
    const trzecia = rundy.filter((r) => r.nrRundy === 3)
    expect(trzecia.map((r) => [r.punkty, r.status])).toEqual([[10, 'wyjscie'], [-50, 'win']])
    expect(trzecia.every((r) => r.utworzono === POPRAWKA && r.zmieniono === POPRAWKA)).toBe(true)
  })

  it('zapisuje dołączoną grę, jej skład i wyniki jako usunięte – z tymi samymi ID co wcześniej', () => {
    expect(dolaczona.id).toBe(przed.dane.gry.find((g) => g.data === '2024-03-02' && g.grupaId === graA.grupaId)!.id)
    expect(dolaczona.usunieto).toBe(true)
    const sklad = d.graGracze.filter((g) => g.graId === dolaczona.id)
    const wyniki = d.rundyWyniki.filter((r) => r.graId === dolaczona.id)
    expect(sklad).toHaveLength(2)
    expect(wyniki).toHaveLength(2)
    expect([...sklad, ...wyniki, dolaczona].every((r) => r.usunieto && r.zmieniono === POPRAWKA)).toBe(true)
  })

  it('usunięcie nadpisze rekordy z wcześniejszego importu (zmieniono jest nowsze)', () => {
    const stare = przed.dane.gry.find((g) => g.id === dolaczona.id)!
    expect(czyNadpisac(stare, dolaczona)).toBe(true)
  })

  it('porównuje grę scaloną z sumą obu wierszy BAZA_GIER', () => {
    expect(wynik.podsumowanie[0]).toMatchObject({ gier: 1, rund: 3, scalonych: 1, niezgodneSumy: 0 })
    expect(wynik.raport).toEqual([expect.stringContaining('dołączono rundy gier 20240302')])
  })

  it('odrzuca czas poprawki, który nie jest późniejszy niż dołączana gra', () => {
    const zly = { ...konfig, scalGry: [{ ...konfigScal.scalGry![0], zmieniono: '2024-03-02T12:00:00.000Z' }] }
    expect(() => zbudujImport(zly, arkuszeZDolaczana(), skrot)).toThrow(/późniejszą/)
  })

  it('odrzuca scalenie z nieistniejącą grą', () => {
    const zly = { ...konfig, scalGry: [{ ...konfigScal.scalGry![0], dolacz: '20240309' }] }
    expect(() => zbudujImport(zly, arkuszeZDolaczana(), skrot)).toThrow(/20240309/)
  })
})

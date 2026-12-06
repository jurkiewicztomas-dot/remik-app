// Test kodu Apps Script (remik-api.gs) na atrapie arkusza w pamięci – bez Google.
// Atrapa odtwarza tylko to, czego używa skrypt, i pilnuje reguł Arkuszy:
// zapis poza rozmiarem arkusza to błąd, a komórki bez formatu tekstowego są odnotowywane.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'
import { TABELE_ARKUSZA, wierszNaRekord } from '../src/sync/konwersja.ts'
import { PRZYKLADY } from '../src/sync/przyklady-testowe.ts'

const KOD = readFileSync(new URL('./remik-api.gs', import.meta.url), 'utf8')
const URZADZENIE = 'ur_k2m9xqa4dp'

class AtrapaZakresu {
  arkusz: AtrapaArkusza
  w: number
  k: number
  lw: number
  lk: number
  constructor(arkusz: AtrapaArkusza, w: number, k: number, lw: number, lk: number) {
    this.arkusz = arkusz
    this.w = w
    this.k = k
    this.lw = lw
    this.lk = lk
  }
  private sprawdzGranice() {
    if (this.w < 1 || this.k < 1 || this.lw < 1 || this.lk < 1) throw new Error('Zły zakres')
    if (this.w + this.lw - 1 > this.arkusz.maxWierszy || this.k + this.lk - 1 > this.arkusz.maxKolumn) {
      throw new Error(`Zakres poza arkuszem „${this.arkusz.nazwa}”`)
    }
  }
  getValues(): string[][] {
    this.sprawdzGranice()
    return Array.from({ length: this.lw }, (_, i) =>
      Array.from({ length: this.lk }, (_, j) => this.arkusz.komorki.get(`${this.w + i},${this.k + j}`) ?? ''),
    )
  }
  setValues(wartosci: string[][]) {
    this.sprawdzGranice()
    if (wartosci.length !== this.lw || wartosci.some((r) => r.length !== this.lk)) {
      throw new Error('Wymiary wartości nie pasują do zakresu')
    }
    this.arkusz.wywolaniaSetValues.push({ w: this.w, k: this.k, lw: this.lw, lk: this.lk })
    this.arkusz.log.push('set')
    wartosci.forEach((r, i) =>
      r.forEach((v, j) => {
        const klucz = `${this.w + i},${this.k + j}`
        if (!this.arkusz.tekstowe.has(klucz) && v !== '') this.arkusz.bezFormatu.push(klucz)
        this.arkusz.komorki.set(klucz, String(v))
      }),
    )
    return this
  }
  setNumberFormat(format: string) {
    this.sprawdzGranice()
    if (format !== '@') throw new Error(`Nieoczekiwany format: ${format}`)
    for (let i = 0; i < this.lw; i++) for (let j = 0; j < this.lk; j++) this.arkusz.tekstowe.add(`${this.w + i},${this.k + j}`)
    return this
  }
  setFontWeight() {
    return this
  }
}

/** Nie ma tu `clear()` ani usuwania wierszy – wywołanie ich w skrypcie = TypeError = test na czerwono */
class AtrapaArkusza {
  nazwa: string
  komorki = new Map<string, string>()
  tekstowe = new Set<string>()
  bezFormatu: string[] = []
  wywolaniaSetValues: { w: number; k: number; lw: number; lk: number }[] = []
  log: string[]
  maxWierszy = 1000
  maxKolumn = 26
  constructor(nazwa: string, log: string[]) {
    this.nazwa = nazwa
    this.log = log
  }
  getName() {
    return this.nazwa
  }
  getLastRow() {
    return Math.max(0, ...[...this.komorki].filter(([, v]) => v !== '').map(([k]) => Number(k.split(',')[0])))
  }
  getLastColumn() {
    return Math.max(0, ...[...this.komorki].filter(([, v]) => v !== '').map(([k]) => Number(k.split(',')[1])))
  }
  getMaxRows() {
    return this.maxWierszy
  }
  getMaxColumns() {
    return this.maxKolumn
  }
  insertRowsAfter(po: number, ile: number) {
    if (po !== this.maxWierszy) throw new Error('Atrapa obsługuje tylko dodawanie wierszy na końcu')
    this.maxWierszy += ile
  }
  insertColumnsAfter(po: number, ile: number) {
    if (po !== this.maxKolumn) throw new Error('Atrapa obsługuje tylko dodawanie kolumn na końcu')
    this.maxKolumn += ile
  }
  setFrozenRows() {}
  getRange(w: number, k: number, lw = 1, lk = 1) {
    return new AtrapaZakresu(this, w, k, lw, lk)
  }

  // --- pomoce testowe (nie istnieją w prawdziwym Arkuszu) ---
  naglowki(): string[] {
    return Array.from({ length: this.getLastColumn() }, (_, i) => this.komorki.get(`1,${i + 1}`) ?? '')
  }
  wiersze(): Record<string, string>[] {
    const n = this.naglowki()
    return Array.from({ length: Math.max(0, this.getLastRow() - 1) }, (_, i) =>
      Object.fromEntries(n.map((h, j) => [h, this.komorki.get(`${i + 2},${j + 1}`) ?? ''])),
    )
  }
  /** Wstawia wiersz „ręcznie” (jakby był tam od dawna) */
  dopisz(dane: Record<string, string>) {
    const n = this.naglowki()
    const nr = this.getLastRow() + 1
    n.forEach((h, j) => this.komorki.set(`${nr},${j + 1}`, dane[h] ?? ''))
    return nr
  }
}

interface Srodowisko {
  arkusze: Map<string, AtrapaArkusza>
  log: string[]
  zablokowane: { tak: boolean }
  zwolnienia: { n: number }
  vmApi: { doPost: (e: unknown) => string; przygotuj: () => void }
}

function nowe(): Srodowisko {
  const arkusze = new Map<string, AtrapaArkusza>()
  const log: string[] = []
  const zablokowane = { tak: false }
  const zwolnienia = { n: 0 }
  const wlasciwosci = new Map<string, string>()
  const ss = {
    getName: () => 'Remik TEST',
    getSheetByName: (n: string) => arkusze.get(n) ?? null,
    insertSheet: (n: string) => {
      const a = new AtrapaArkusza(n, log)
      arkusze.set(n, a)
      return a
    },
  }
  const kontekst = vm.createContext({
    console: { log: () => {} },
    Utilities: {
      getUuid: () => Math.random().toString(16).slice(2).padEnd(32, '0'),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: () => Array.from({ length: 32 }, (_, i) => i * 7 - 100),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => wlasciwosci.get(k) ?? null,
        setProperty: (k: string, v: string) => void wlasciwosci.set(k, v),
      }),
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush: () => void log.push('flush') },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => !zablokowane.tak,
        releaseLock: () => void zwolnienia.n++,
      }),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
  })
  vm.runInContext(`${KOD}\nthis.api = { doPost, przygotuj }`, kontekst)
  const vmApi = (kontekst as { api: Srodowisko['vmApi'] }).api
  vmApi.przygotuj()
  // klucz utworzony przez przygotuj – potrzebny do zapytań
  const klucz = wlasciwosci.get('KLUCZ_API') as string
  ;(vmApi as unknown as { klucz: string }).klucz = klucz
  return { arkusze, log, zablokowane, zwolnienia, vmApi }
}

let s: Srodowisko
beforeEach(() => {
  s = nowe()
})

interface Wpis {
  seq: number
  tabela: string
  rekord: Record<string, unknown>
}
interface Odp {
  ok: boolean
  blad?: string
  czasSerwera?: string
  wyniki?: { seq: number; wynik: string; powod?: string }[]
  dane?: Record<string, Record<string, string>[]>
}

function wyslij(dane: unknown, akcja = 'zapisz', urzadzenie = URZADZENIE): Odp {
  const klucz = (s.vmApi as unknown as { klucz: string }).klucz
  const tresc = JSON.stringify({ wersja: 1, klucz, urzadzenie, akcja, dane })
  return JSON.parse(s.vmApi.doPost({ postData: { contents: tresc } })) as Odp
}

const T0 = '2026-12-01T10:00:00.000Z'
const gracz = (id: string, imie: string, zmieniono = T0) => ({
  id,
  imie,
  utworzono: T0,
  zmieniono,
  usunieto: false,
})
const wpisGracza = (seq: number, id: string, imie: string, zmieniono = T0): Wpis => ({
  seq,
  tabela: 'gracze',
  rekord: gracz(id, imie, zmieniono),
})
const arkuszGraczy = () => s.arkusze.get('gracze') as AtrapaArkusza
const dziennik = () => s.arkusze.get('_dziennik') as AtrapaArkusza

describe('przygotuj', () => {
  it('tworzy zakładki z nagłówkami i klucz; ponowne uruchomienie niczego nie psuje', () => {
    expect([...s.arkusze.keys()].sort()).toEqual(
      ['_dziennik', 'gracze', 'gry', 'gra_gracze', 'grupa_gracze', 'grupy', 'lokalizacje', 'rundy_wyniki'].sort(),
    )
    expect(arkuszGraczy().naglowki()).toEqual(['id', 'imie', 'utworzono', 'zmieniono', 'usunieto'])
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    s.vmApi.przygotuj()
    expect(arkuszGraczy().wiersze()).toHaveLength(1)
  })
})

describe('zapisz – podstawy', () => {
  it('nowy rekord trafia do wiersza 2; wynik dla każdego seq', () => {
    const o = wyslij([wpisGracza(7, 'gc_aaaaaaaaaa', 'Ala'), wpisGracza(9, 'gc_bbbbbbbbbb', 'Bartek')])
    expect(o.ok).toBe(true)
    expect(o.wyniki).toEqual([
      { seq: 7, wynik: 'przyjety' },
      { seq: 9, wynik: 'przyjety' },
    ])
    expect(Number.isNaN(Date.parse(o.czasSerwera as string))).toBe(false)
    expect(arkuszGraczy().wiersze().map((w) => w.imie)).toEqual(['Ala', 'Bartek'])
  })

  it('zamienia typy na tekst: liczba, TRUE/FALSE, null → pusta, obiekt → JSON', () => {
    wyslij([
      {
        seq: 1,
        tabela: 'rundy_wyniki',
        rekord: {
          id: 'ga_x:1:gc_y', graId: 'ga_x', nrRundy: 1, graczId: 'gc_y', punkty: -50, status: 'win',
          rozdawal: null, joker: true, utworzono: T0, zmieniono: T0, usunieto: false,
        },
      },
      {
        seq: 2,
        tabela: 'grupy',
        rekord: {
          id: 'gr_z', nazwa: 'Paczka A', progi: { superWin: -100, win: -50 },
          utworzono: T0, zmieniono: T0, usunieto: true,
        },
      },
    ])
    const r = (s.arkusze.get('rundy_wyniki') as AtrapaArkusza).wiersze()[0]
    expect(r).toMatchObject({ nrRundy: '1', punkty: '-50', rozdawal: '', joker: 'TRUE', usunieto: 'FALSE' })
    const g = (s.arkusze.get('grupy') as AtrapaArkusza).wiersze()[0]
    expect(JSON.parse(g.progi)).toEqual({ superWin: -100, win: -50 })
    expect(g.usunieto).toBe('TRUE')
  })

  it('nowe wiersze jednej tabeli trafiają jednym setValues; wszystkie komórki mają format tekstowy', () => {
    const wpisy = Array.from({ length: 50 }, (_, i) => wpisGracza(i + 1, `gc_${String(i).padStart(10, '0')}`, `Gracz ${i}`))
    const przed = arkuszGraczy().wywolaniaSetValues.length
    wyslij(wpisy)
    const nowe = arkuszGraczy().wywolaniaSetValues.slice(przed)
    expect(nowe).toHaveLength(1)
    expect(nowe[0]).toMatchObject({ w: 2, lw: 50 })
    for (const a of s.arkusze.values()) expect(a.bezFormatu).toEqual([])
  })

  it('arkusz rośnie, gdy brakuje wierszy (ponad 1000)', () => {
    const wpisy = Array.from({ length: 500 }, (_, i) => wpisGracza(i + 1, `gc_a${String(i).padStart(9, '0')}`, `A${i}`))
    wyslij(wpisy)
    wyslij(wpisy.map((w) => ({ ...w, seq: w.seq + 500, rekord: { ...w.rekord, id: `gc_b${String(w.seq).padStart(9, '0')}` } })))
    wyslij(wpisy.map((w) => ({ ...w, seq: w.seq + 1000, rekord: { ...w.rekord, id: `gc_c${String(w.seq).padStart(9, '0')}` } })))
    expect(arkuszGraczy().wiersze()).toHaveLength(1500)
    expect(arkuszGraczy().maxWierszy).toBeGreaterThanOrEqual(1501)
  })

  it('flush() jest ostatnią operacją przed odpowiedzią', () => {
    s.log.length = 0
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    expect(s.log.at(-1)).toBe('flush')
  })

  it('pusta paczka = ok z pustą listą wyników', () => {
    expect(wyslij([])).toMatchObject({ ok: true, wyniki: [] })
  })
})

describe('zapisz – konflikty (upsert po id)', () => {
  beforeEach(() => {
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala', '2026-12-01T10:00:00.000Z')])
  })

  it('nowsze zmieniono nadpisuje wiersz w miejscu (bez duplikatu)', () => {
    const o = wyslij([wpisGracza(2, 'gc_aaaaaaaaaa', 'Alicja', '2026-12-02T10:00:00.000Z')])
    expect(o.wyniki).toEqual([{ seq: 2, wynik: 'przyjety' }])
    expect(arkuszGraczy().wiersze()).toHaveLength(1)
    expect(arkuszGraczy().wiersze()[0]).toMatchObject({ imie: 'Alicja', zmieniono: '2026-12-02T10:00:00.000Z' })
  })

  it('równe zmieniono też jest przyjęte (ponowne wysłanie tego samego nic nie psuje)', () => {
    const o = wyslij([wpisGracza(2, 'gc_aaaaaaaaaa', 'Ala', '2026-12-01T10:00:00.000Z')])
    expect(o.wyniki).toEqual([{ seq: 2, wynik: 'przyjety' }])
    expect(arkuszGraczy().wiersze()).toHaveLength(1)
  })

  it('starsze zmieniono → „starszy”, arkusz bez zmian', () => {
    const o = wyslij([wpisGracza(2, 'gc_aaaaaaaaaa', 'Stare', '2026-11-30T10:00:00.000Z')])
    expect(o.wyniki).toEqual([{ seq: 2, wynik: 'starszy' }])
    expect(arkuszGraczy().wiersze()[0].imie).toBe('Ala')
  })

  it('dwa wpisy tego samego id w jednej paczce: wygrywa nowszy, jeden wiersz', () => {
    const o = wyslij([
      wpisGracza(2, 'gc_bbbbbbbbbb', 'B1', '2026-12-02T10:00:00.000Z'),
      wpisGracza(3, 'gc_bbbbbbbbbb', 'B2', '2026-12-02T11:00:00.000Z'),
      wpisGracza(4, 'gc_bbbbbbbbbb', 'B0', '2026-12-02T09:00:00.000Z'),
    ])
    expect(o.wyniki?.map((w) => w.wynik)).toEqual(['przyjety', 'przyjety', 'starszy'])
    const b = arkuszGraczy().wiersze().filter((w) => w.id === 'gc_bbbbbbbbbb')
    expect(b).toHaveLength(1)
    expect(b[0].imie).toBe('B2')
  })

  it('zmienione wiersze zapisywane odcinkami; sąsiednie wiersze nietknięte', () => {
    wyslij([2, 3, 4, 5, 6].map((n) => wpisGracza(10 + n, `gc_r${n}aaaaaaaaa`, `R${n}`)))
    const przed = arkuszGraczy().wywolaniaSetValues.length
    // wiersze arkusza: 2 = Ala, 3..7 = R2..R6; zmieniamy R2, R3 (kolejne) i R5 (osobno)
    wyslij([
      wpisGracza(20, 'gc_r2aaaaaaaaa', 'R2x', '2026-12-03T10:00:00.000Z'),
      wpisGracza(21, 'gc_r3aaaaaaaaa', 'R3x', '2026-12-03T10:00:00.000Z'),
      wpisGracza(22, 'gc_r5aaaaaaaaa', 'R5x', '2026-12-03T10:00:00.000Z'),
    ])
    const wywolania = arkuszGraczy().wywolaniaSetValues.slice(przed)
    expect(wywolania).toEqual([
      { w: 3, k: 1, lw: 2, lk: 5 },
      { w: 6, k: 1, lw: 1, lk: 5 },
    ])
    expect(arkuszGraczy().wiersze().map((w) => w.imie)).toEqual(['Ala', 'R2x', 'R3x', 'R4', 'R5x', 'R6'])
  })

  it('wiersz wpisany wcześniej ręcznie w arkuszu z nowszym zmieniono też chroni przed starszym wpisem', () => {
    arkuszGraczy().dopisz({ id: 'gc_cccccccccc', imie: 'Ręcznie', zmieniono: '2026-12-05T10:00:00.000Z' })
    const o = wyslij([wpisGracza(2, 'gc_cccccccccc', 'Z telefonu', '2026-12-04T10:00:00.000Z')])
    expect(o.wyniki).toEqual([{ seq: 2, wynik: 'starszy' }])
    expect(arkuszGraczy().wiersze().find((w) => w.id === 'gc_cccccccccc')?.imie).toBe('Ręcznie')
  })
})

describe('zapisz – odrzucenia (nie blokują reszty)', () => {
  it('zmieniono z przyszłości (> zegar + 5 min) jest odrzucone z powodem', () => {
    const za10min = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    const za2min = new Date(Date.now() + 2 * 60 * 1000).toISOString()
    const o = wyslij([
      wpisGracza(1, 'gc_aaaaaaaaaa', 'Przyszłość', za10min),
      wpisGracza(2, 'gc_bbbbbbbbbb', 'Dopuszczalne', za2min),
      wpisGracza(3, 'gc_cccccccccc', 'Zwykły'),
    ])
    expect(o.wyniki?.map((w) => w.wynik)).toEqual(['odrzucony', 'przyjety', 'przyjety'])
    expect(o.wyniki?.[0].powod).toMatch(/przyszłości/)
    expect(arkuszGraczy().wiersze().map((w) => w.imie)).toEqual(['Dopuszczalne', 'Zwykły'])
  })

  it('błędne wpisy: nieznana tabela, brak id, zły zmieniono, zła nazwa pola, rekord nie-obiekt', () => {
    const o = wyslij([
      { seq: 1, tabela: 'cokolwiek', rekord: gracz('gc_a', 'X') },
      { seq: 2, tabela: 'gracze', rekord: { imie: 'Bez id', zmieniono: T0 } },
      { seq: 3, tabela: 'gracze', rekord: { id: 'gc_b', imie: 'Zły czas', zmieniono: 'wczoraj' } },
      { seq: 4, tabela: 'gracze', rekord: { id: 'gc_d', 'imie;drop': 'x', zmieniono: T0 } },
      { seq: 5, tabela: 'gracze', rekord: null },
      wpisGracza(6, 'gc_eeeeeeeeee', 'Dobry'),
    ])
    expect(o.wyniki?.map((w) => [w.seq, w.wynik])).toEqual([
      [1, 'odrzucony'], [2, 'odrzucony'], [3, 'odrzucony'], [4, 'odrzucony'], [5, 'odrzucony'],
      [6, 'przyjety'],
    ])
    expect(o.wyniki?.every((w) => w.wynik === 'przyjety' || typeof w.powod === 'string')).toBe(true)
    expect(arkuszGraczy().wiersze().map((w) => w.imie)).toEqual(['Dobry'])
    expect(arkuszGraczy().naglowki()).toEqual(['id', 'imie', 'utworzono', 'zmieniono', 'usunieto']) // bez nowych kolumn z odrzuconych
  })
})

describe('zapisz – kolumny po nazwie', () => {
  it('rozpoznaje kolumny po nagłówku także po przestawieniu; nieznane pole = nowa kolumna', () => {
    // użytkownik przestawił kolumny: imie i id zamieniły się miejscami
    const a = arkuszGraczy()
    a.komorki.set('1,1', 'imie')
    a.komorki.set('1,2', 'id')
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    expect(a.wiersze()[0]).toMatchObject({ id: 'gc_aaaaaaaaaa', imie: 'Ala' })

    const o = wyslij([
      { seq: 2, tabela: 'gracze', rekord: { ...gracz('gc_bbbbbbbbbb', 'Bartek'), pseudonim: 'Bart' } },
    ])
    expect(o.wyniki).toEqual([{ seq: 2, wynik: 'przyjety' }])
    expect(a.naglowki().at(-1)).toBe('pseudonim')
    expect(a.wiersze().map((w) => [w.id, w.pseudonim])).toEqual([
      ['gc_aaaaaaaaaa', ''],
      ['gc_bbbbbbbbbb', 'Bart'],
    ])
    expect(a.bezFormatu).toEqual([])
  })

  it('dopisanie nieznanego pola do istniejącego wiersza nie rusza innych komórek', () => {
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    wyslij([{ seq: 2, tabela: 'gracze', rekord: { ...gracz('gc_aaaaaaaaaa', 'Ala', '2026-12-02T10:00:00.000Z'), nowe: 'x' } }])
    expect(arkuszGraczy().wiersze()).toEqual([
      { id: 'gc_aaaaaaaaaa', imie: 'Ala', utworzono: T0, zmieniono: '2026-12-02T10:00:00.000Z', usunieto: 'FALSE', nowe: 'x' },
    ])
  })
})

describe('zapisz – dziennik', () => {
  it('dopisuje wiersz na każdy wpis (także starszy i odrzucony); kolejne zapisy dopisują, nie nadpisują', () => {
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala', '2026-12-02T10:00:00.000Z')])
    wyslij([
      wpisGracza(2, 'gc_aaaaaaaaaa', 'Stare', '2026-12-01T10:00:00.000Z'),
      { seq: 3, tabela: 'nieznana', rekord: { id: 'x', zmieniono: T0 } },
    ])
    const d = dziennik().wiersze()
    expect(d).toHaveLength(3)
    expect(d.map((w) => w.wynik.split(':')[0])).toEqual(['przyjety', 'starszy', 'odrzucony'])
    expect(d[0]).toMatchObject({ urzadzenie: URZADZENIE, tabela: 'gracze', id: 'gc_aaaaaaaaaa', zmieniono: '2026-12-02T10:00:00.000Z' })
    expect(JSON.parse(d[0].rekord)).toMatchObject({ imie: 'Ala' })
    expect(d[2].wynik).toMatch(/Nieznana tabela/)
    expect(Number.isNaN(Date.parse(d[0].czas))).toBe(false)
  })
})

describe('zapisz – błędy całego zapytania (kolejka w aplikacji zostaje bez zmian)', () => {
  it('brak blokady → ok:false i nic nie zapisano', () => {
    s.zablokowane.tak = true
    const o = wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    expect(o.ok).toBe(false)
    expect(o.blad).toMatch(/zajęty/)
    expect(arkuszGraczy().wiersze()).toHaveLength(0)
    expect(dziennik().wiersze()).toHaveLength(0)
  })

  it('blokada jest zwalniana po udanym zapisie i po błędzie', () => {
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    expect(s.zwolnienia.n).toBe(1)
    s.arkusze.get('gracze')!.getRange = () => {
      throw new Error('awaria Arkuszy')
    }
    const o = wyslij([wpisGracza(2, 'gc_bbbbbbbbbb', 'Bartek')])
    expect(o.ok).toBe(false)
    expect(o.blad).toMatch(/awaria/)
    expect(s.zwolnienia.n).toBe(2)
  })

  it('zły format: dane nie są listą, ponad 500 wpisów, brak seq, powtórzony seq', () => {
    expect(wyslij({ a: 1 }).ok).toBe(false)
    expect(wyslij(null).ok).toBe(false)
    const duzo = Array.from({ length: 501 }, (_, i) => wpisGracza(i + 1, `gc_${i}`, 'X'))
    expect(wyslij(duzo)).toMatchObject({ ok: false, blad: expect.stringMatching(/500/) })
    expect(wyslij([{ tabela: 'gracze', rekord: gracz('gc_a', 'X') }]).ok).toBe(false)
    expect(wyslij([wpisGracza(1, 'gc_a', 'X'), wpisGracza(1, 'gc_b', 'Y')]).ok).toBe(false)
    expect(arkuszGraczy().wiersze()).toHaveLength(0)
  })

  it('dokładnie 500 wpisów jest w porządku', () => {
    const wpisy = Array.from({ length: 500 }, (_, i) => wpisGracza(i + 1, `gc_${String(i).padStart(10, '0')}`, 'X'))
    const o = wyslij(wpisy)
    expect(o.ok).toBe(true)
    expect(o.wyniki).toHaveLength(500)
  })
})

describe('pobierz', () => {
  it('zwraca wszystkie tabele, także z usunieto; puste komórki pomija', () => {
    wyslij([
      wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala'),
      { seq: 2, tabela: 'gracze', rekord: { ...gracz('gc_bbbbbbbbbb', 'Bartek'), usunieto: true } },
      { seq: 3, tabela: 'gry', rekord: { id: 'ga_x', grupaId: 'gr_x', data: '2024-03-01', lokalizacjaId: null, status: 'zakonczona', utworzono: T0, zmieniono: T0, usunieto: false } },
    ])
    const o = wyslij(null, 'pobierz')
    expect(o.ok).toBe(true)
    expect(Number.isNaN(Date.parse(o.czasSerwera as string))).toBe(false)
    expect(Object.keys(o.dane as object).sort()).toEqual([...TABELE_ARKUSZA].sort())
    expect((o.dane as NonNullable<Odp['dane']>).gracze.map((w) => [w.imie, w.usunieto])).toEqual([
      ['Ala', 'FALSE'],
      ['Bartek', 'TRUE'],
    ])
    const gra = (o.dane as NonNullable<Odp['dane']>).gry[0]
    expect(gra).not.toHaveProperty('lokalizacjaId') // pusta komórka = brak pola
    expect((o.dane as NonNullable<Odp['dane']>).rundy_wyniki).toEqual([])
  })

  it('pomija wiersze bez id i puste nagłówki; niczego nie zmienia w arkuszu', () => {
    wyslij([wpisGracza(1, 'gc_aaaaaaaaaa', 'Ala')])
    arkuszGraczy().dopisz({ id: '  ', imie: 'Duch', zmieniono: T0 })
    arkuszGraczy().dopisz({ id: 'gc_cccccccccc', imie: 'Celina', zmieniono: T0 })
    const przed = JSON.stringify([...arkuszGraczy().komorki])
    const wywolania = arkuszGraczy().wywolaniaSetValues.length
    const o = wyslij(null, 'pobierz')
    expect((o.dane as NonNullable<Odp['dane']>).gracze.map((w) => w.imie)).toEqual(['Ala', 'Celina'])
    expect(JSON.stringify([...arkuszGraczy().komorki])).toBe(przed)
    expect(arkuszGraczy().wywolaniaSetValues.length).toBe(wywolania)
    expect(dziennik().wiersze()).toHaveLength(1) // pobieranie nie dopisuje do dziennika
  })

  it('brakująca zakładka daje pustą listę, a pusty arkusz – puste tabele', () => {
    s.arkusze.delete('lokalizacje')
    const o = wyslij(null, 'pobierz')
    expect(o.ok).toBe(true)
    expect((o.dane as NonNullable<Odp['dane']>).lokalizacje).toEqual([])
  })

  it('brak blokady → ok:false; blokada zwalniana', () => {
    s.zablokowane.tak = true
    const o = wyslij(null, 'pobierz')
    expect(o).toMatchObject({ ok: false, blad: expect.stringMatching(/zajęty/) })
    s.zablokowane.tak = false
    wyslij(null, 'pobierz')
    expect(s.zwolnienia.n).toBe(1)
  })

  it('kontrakt: rekordy zapisane przez zapisz wracają z pobierz identyczne po konwersji w aplikacji', () => {
    const wpisy: Wpis[] = []
    let seq = 1
    for (const tabela of TABELE_ARKUSZA) {
      for (const rekord of PRZYKLADY[tabela]) wpisy.push({ seq: seq++, tabela, rekord })
    }
    expect(wyslij(wpisy).wyniki?.every((w) => w.wynik === 'przyjety')).toBe(true)

    const o = wyslij(null, 'pobierz')
    for (const tabela of TABELE_ARKUSZA) {
      const odczytane = (o.dane as NonNullable<Odp['dane']>)[tabela].map((w) => wierszNaRekord(tabela, w))
      expect(odczytane).toEqual(PRZYKLADY[tabela].map((rekord) => ({ rekord })))
    }
  })
})

describe('zasady kodu', () => {
  it('skrypt nigdy nie czyści ani nie usuwa wierszy, kolumn i zakładek', () => {
    expect(KOD).not.toMatch(/\.(clear|clearContent|clearContents|clearFormat|deleteRows?|deleteColumns?|deleteSheet|removeRows?)\(/)
  })
})

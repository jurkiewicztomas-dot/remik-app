// Test kodu Apps Script (remik-api.gs) na atrapie arkusza w pamięci – bez Google.
// Atrapa odtwarza tylko to, czego używa skrypt, i pilnuje reguł Arkuszy:
// zapis poza rozmiarem arkusza to błąd, a komórki bez formatu tekstowego są odnotowywane.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'
import { policzKarty } from '../src/model/punktyKart.ts'
import type { Karta } from '../src/model/punktyKart.ts'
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
  vmApi: { doPost: (e: unknown) => string; przygotuj: () => void; sprawdzClaude: () => void }
  wlasciwosci: Map<string, string>
  logiKonsoli: string[]
  /** Atrapa API Claude: co dostała i co ma odpowiedzieć */
  claude: { zapytania: ZapytanieHttp[]; kod: number; tresc: string; rzuc: boolean }
  dzien: { dzis: string }
}

interface ZapytanieHttp {
  adres: string
  opcje: {
    method?: string
    headers: Record<string, string>
    payload?: string
    muteHttpExceptions?: boolean
    timeoutSeconds?: number
  }
}

function nowe(): Srodowisko {
  const arkusze = new Map<string, AtrapaArkusza>()
  const log: string[] = []
  const zablokowane = { tak: false }
  const zwolnienia = { n: 0 }
  const wlasciwosci = new Map<string, string>()
  const logiKonsoli: string[] = []
  const claude: Srodowisko['claude'] = { zapytania: [], kod: 200, tresc: '{}', rzuc: false }
  const dzien = { dzis: '2026-12-01' }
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
    console: { log: (t: string) => void logiKonsoli.push(t) },
    Session: { getScriptTimeZone: () => 'Europe/Warsaw' },
    UrlFetchApp: {
      fetch: (adres: string, opcje: ZapytanieHttp['opcje']) => {
        claude.zapytania.push({ adres, opcje })
        if (claude.rzuc) throw new Error(`DNS error, x-api-key: ${opcje.headers['x-api-key']}`)
        return { getResponseCode: () => claude.kod, getContentText: () => claude.tresc }
      },
    },
    Utilities: {
      formatDate: () => dzien.dzis,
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
  vm.runInContext(`${KOD}\nthis.api = { doPost, przygotuj, sprawdzClaude }`, kontekst)
  const vmApi = (kontekst as { api: Srodowisko['vmApi'] }).api
  vmApi.przygotuj()
  // klucz utworzony przez przygotuj – potrzebny do zapytań
  const klucz = wlasciwosci.get('KLUCZ_API') as string
  ;(vmApi as unknown as { klucz: string }).klucz = klucz
  return { arkusze, log, zablokowane, zwolnienia, vmApi, wlasciwosci, logiKonsoli, claude, dzien }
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

describe('gry.zakonczono (krok 4i) – stare arkusze i stare wersje aplikacji', () => {
  const NAGLOWKI_STARE = ['id', 'grupaId', 'data', 'lokalizacjaId', 'status', 'utworzono', 'zmieniono', 'usunieto']
  const gra = (zmieniono: string, dodatkowe: Record<string, unknown> = {}) => ({
    id: 'ga_aaaaaaaaaa',
    grupaId: 'gr_aaaaaaaaaa',
    data: '2026-12-01',
    lokalizacjaId: null,
    status: 'zakonczona',
    utworzono: T0,
    zmieniono,
    usunieto: false,
    ...dodatkowe,
  })
  const arkuszGier = () => s.arkusze.get('gry') as AtrapaArkusza
  /** Arkusz „sprzed 4i”: zakładka gry bez kolumny zakonczono, z jedną grą zapisaną dawniej */
  function arkuszSprzed4i() {
    const a = arkuszGier()
    a.komorki.clear()
    NAGLOWKI_STARE.forEach((h, j) => a.komorki.set(`1,${j + 1}`, h))
    a.dopisz({ ...Object.fromEntries(Object.entries(gra('2026-12-01T12:00:00.000Z')).map(([k, v]) => [k, v === null ? '' : String(v)])), usunieto: 'FALSE' })
    return a
  }

  it('nowy arkusz ma kolumnę zakonczono w zakładce gry', () => {
    expect(arkuszGier().naglowki()).toEqual([
      'id', 'grupaId', 'data', 'lokalizacjaId', 'status', 'zakonczono', 'utworzono', 'zmieniono', 'usunieto',
    ])
  })

  it('przygotuj() dopisuje brakującą kolumnę na końcu starego arkusza i nie rusza istniejących danych', () => {
    const a = arkuszSprzed4i()
    const przed = a.wiersze()
    s.vmApi.przygotuj()
    expect(a.naglowki()).toEqual([...NAGLOWKI_STARE, 'zakonczono'])
    expect(a.wiersze()).toEqual(przed.map((w) => ({ ...w, zakonczono: '' })))
  })

  it('nawet bez ponownego wdrożenia skryptu: zapis z polem zakonczono sam dokłada kolumnę', () => {
    const a = arkuszSprzed4i()
    const o = wyslij([{ seq: 1, tabela: 'gry', rekord: gra('2026-12-02T12:00:00.000Z', { zakonczono: '2026-12-02T11:59:00.000Z' }) }])
    expect(o.wyniki).toEqual([{ seq: 1, wynik: 'przyjety' }])
    expect(a.naglowki().at(-1)).toBe('zakonczono')
    expect(a.wiersze()).toHaveLength(1)
    expect(a.wiersze()[0]).toMatchObject({ zakonczono: '2026-12-02T11:59:00.000Z', zmieniono: '2026-12-02T12:00:00.000Z' })
  })

  it('stary klient (rekord bez pola zakonczono) nie kasuje zakonczono zapisanego w arkuszu', () => {
    wyslij([{ seq: 1, tabela: 'gry', rekord: gra('2026-12-02T12:00:00.000Z', { zakonczono: '2026-12-02T11:59:00.000Z' }) }])
    wyslij([{ seq: 2, tabela: 'gry', rekord: gra('2026-12-03T12:00:00.000Z', { status: 'w_toku' }) }])
    expect(arkuszGier().wiersze()).toHaveLength(1)
    expect(arkuszGier().wiersze()[0]).toMatchObject({ status: 'w_toku', zakonczono: '2026-12-02T11:59:00.000Z' })
  })

  it('zakonczono: null czyści komórkę (świadomy zapis), a pobierz pomija pustą komórkę', () => {
    wyslij([{ seq: 1, tabela: 'gry', rekord: gra('2026-12-02T12:00:00.000Z', { zakonczono: '2026-12-02T11:59:00.000Z' }) }])
    wyslij([{ seq: 2, tabela: 'gry', rekord: gra('2026-12-03T12:00:00.000Z', { zakonczono: null }) }])
    const dane = (wyslij(null, 'pobierz').dane as NonNullable<Odp['dane']>).gry
    expect(dane).toHaveLength(1)
    expect('zakonczono' in dane[0]).toBe(false)
    expect(wierszNaRekord('gry', dane[0])).toMatchObject({ rekord: { zakonczono: null } })
  })

  it('pobierz zwraca zakonczono z arkusza, także dopisane kolumną po starym arkuszu', () => {
    arkuszSprzed4i()
    wyslij([{ seq: 1, tabela: 'gry', rekord: gra('2026-12-02T12:00:00.000Z', { zakonczono: '2026-12-02T11:59:00.000Z' }) }])
    const dane = (wyslij(null, 'pobierz').dane as NonNullable<Odp['dane']>).gry
    expect(dane[0].zakonczono).toBe('2026-12-02T11:59:00.000Z')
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

describe('karty (odczyt zdjęcia)', () => {
  const KLUCZ_CLAUDE = 'klucz-claude-fikcyjny'
  const ZDJECIE = '/9j/4AAQSkZJRgABAQAAAQABAADAbCd='

  interface OdpKart {
    ok: boolean
    blad?: string
    model?: string
    karty?: (Karta & { uwaga?: string })[]
    zuzycie?: { wejscie: number; wyjscie: number }
  }

  const wyslijZdjecie = (zdjecie: unknown = ZDJECIE) => wyslij({ zdjecie }, 'karty') as unknown as OdpKart
  const odpowiedzModelu = (tekst: string, stop_reason = 'end_turn') =>
    JSON.stringify({
      model: 'claude-sonnet-5-5',
      stop_reason,
      content: [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: tekst },
      ],
      usage: { input_tokens: 2900, output_tokens: 850 },
    })
  const KARTY = {
    karty: [
      { poz: 1, figura: 'JOKER', kolor: 'brak', pewna: true },
      { poz: 2, figura: '6', kolor: 'pik', pewna: false, uwaga: '6 albo 9' },
      { poz: 3, figura: 'K', kolor: 'kier', pewna: true },
    ],
    liczba_kart: 3,
  }

  beforeEach(() => {
    s.wlasciwosci.set('ANTHROPIC_API_KEY', KLUCZ_CLAUDE)
    s.claude.tresc = odpowiedzModelu(JSON.stringify(KARTY))
  })

  it('zwraca karty zgodne z modułem punktacji i zużycie tokenów', () => {
    const o = wyslijZdjecie()
    expect(o.ok).toBe(true)
    expect(o.karty).toEqual([
      { figura: 'JOKER', kolor: 'brak', niepewna: false },
      { figura: '6', kolor: 'pik', niepewna: true, uwaga: '6 albo 9' },
      { figura: 'K', kolor: 'kier', niepewna: false },
    ])
    expect(o.zuzycie).toEqual({ wejscie: 2900, wyjscie: 850 })
    expect(policzKarty(o.karty as Karta[]).suma).toBe(40)
  })

  it('wysyła do Claude właściwy model, effort, prompt i zdjęcie; bez modelu zapasowego', () => {
    wyslijZdjecie()
    expect(s.claude.zapytania).toHaveLength(1)
    const { adres, opcje } = s.claude.zapytania[0]
    expect(adres).toBe('https://api.anthropic.com/v1/messages')
    expect(opcje).toMatchObject({ method: 'post', muteHttpExceptions: true, timeoutSeconds: 60 })
    expect(opcje.headers).toEqual({ 'x-api-key': KLUCZ_CLAUDE, 'anthropic-version': '2026-10-21' })
    const cialo = JSON.parse(opcje.payload as string)
    expect(Object.keys(cialo).sort()).toEqual(['max_tokens', 'messages', 'model', 'output_config', 'system'])
    expect(cialo.model).toBe('claude-sonnet-5-5')
    expect(cialo.output_config.effort).toBe('medium')
    expect(cialo.output_config.format.type).toBe('json_schema')
    expect(cialo.system.startsWith('Na zdjęciu są karty z gry Remik ułożone w wachlarz.')).toBe(true)
    expect(cialo.system.endsWith('- Nie licz punktów.')).toBe(true)
    expect(cialo.messages[0].content).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: ZDJECIE } },
    ])
  })

  it('zdjęcia nie ma w arkuszu, dzienniku, konsoli ani właściwościach', () => {
    s.log.length = 0
    s.logiKonsoli.length = 0
    wyslijZdjecie()
    expect(s.log).toEqual([])
    expect(dziennik().wiersze()).toEqual([])
    expect(JSON.stringify([s.logiKonsoli, [...s.wlasciwosci.values()]])).not.toContain(ZDJECIE)
  })

  it('zły klucz aplikacji: nic nie idzie do Claude', () => {
    ;(s.vmApi as unknown as { klucz: string }).klucz = 'zly-klucz'
    expect(wyslijZdjecie()).toMatchObject({ ok: false, blad: expect.stringMatching(/klucz/i) })
    expect(s.claude.zapytania).toEqual([])
  })

  it('brak klucza Claude: czytelny błąd, bez zapytania i bez zużycia limitu', () => {
    s.wlasciwosci.delete('ANTHROPIC_API_KEY')
    expect(wyslijZdjecie().blad).toMatch(/ANTHROPIC_API_KEY/)
    expect(s.claude.zapytania).toEqual([])
    expect(s.wlasciwosci.has('LICZNIK_KART')).toBe(false)
  })

  it.each([
    ['brak zdjęcia', '', /Brak zdjęcia/],
    ['nie tekst', 123, /Brak zdjęcia/],
    ['nie JPEG', 'iVBORw0KGgo=', /JPEG/],
    ['nie base64', '/9j/<script>', /JPEG/],
    ['za duże', `/9j/${'A'.repeat(3_000_000)}`, /za duże/],
  ])('%s: błąd bez zapytania do Claude', (_, zdjecie, komunikat) => {
    expect(wyslijZdjecie(zdjecie).blad).toMatch(komunikat)
    expect(s.claude.zapytania).toEqual([])
    expect(s.wlasciwosci.has('LICZNIK_KART')).toBe(false)
  })

  it('limit 30 zdjęć dziennie, następnego dnia od nowa', () => {
    for (let i = 0; i < 30; i++) expect(wyslijZdjecie().ok).toBe(true)
    expect(wyslijZdjecie().blad).toMatch(/limit 30/)
    expect(s.claude.zapytania).toHaveLength(30)
    s.dzien.dzis = '2026-12-02'
    expect(wyslijZdjecie().ok).toBe(true)
    expect(s.wlasciwosci.get('LICZNIK_KART')).toBe('2026-12-02:1')
  })

  it('zajęta blokada: błąd bez zapytania', () => {
    s.zablokowane.tak = true
    expect(wyslijZdjecie().blad).toMatch(/zajęty/)
    expect(s.claude.zapytania).toEqual([])
  })

  it('błąd sieci: komunikat bez treści wyjątku (mogłaby zawierać klucz)', () => {
    s.claude.rzuc = true
    const o = wyslijZdjecie()
    expect(o.blad).toMatch(/połączyć z Claude/)
    expect(o.blad).not.toContain(KLUCZ_CLAUDE)
  })

  it.each([
    [400, /odrzucił zapytanie/],
    [401, /nieprawidłowy/],
    [402, /płatnością/],
    [429, /Za dużo zapytań/],
    [500, /po stronie Claude/],
    [529, /przeciążony/],
  ])('HTTP %i: komunikat po polsku z opisem od API', (kod, komunikat) => {
    s.claude.kod = kod
    s.claude.tresc = JSON.stringify({ type: 'error', error: { type: 'x', message: 'opis od API' } })
    const o = wyslijZdjecie()
    expect(o.ok).toBe(false)
    expect(o.blad).toMatch(komunikat)
    expect(o.blad).toContain('opis od API')
  })

  it('odpowiedź inna niż JSON', () => {
    s.claude.tresc = '<html>błąd</html>'
    expect(wyslijZdjecie().blad).toMatch(/nie jest poprawnym JSON/)
  })

  it.each([
    ['odmowa', odpowiedzModelu('', 'refusal'), /odmówił.*ręcznie/],
    ['ucięta', odpowiedzModelu('{"karty":[', 'max_tokens'), /ucięta/],
    ['inny powód końca', odpowiedzModelu('', 'pause_turn'), /nie dokończył/],
    ['tekst nie jest JSON-em', odpowiedzModelu('Oto karty:'), /nie jest poprawnym JSON/],
    ['brak listy', odpowiedzModelu('{"liczba_kart":0}'), /zły format/],
    ['nieznana figura', odpowiedzModelu('{"karty":[{"figura":"1","kolor":"pik","pewna":true}]}'), /zły format/],
    ['pusta lista', odpowiedzModelu('{"karty":[],"liczba_kart":0}'), /Nie znaleziono kart/],
  ])('%s: błąd, ale zużycie tokenów jest podane', (_, tresc, komunikat) => {
    s.claude.tresc = tresc
    const o = wyslijZdjecie()
    expect(o.ok).toBe(false)
    expect(o.blad).toMatch(komunikat)
    expect(o.zuzycie).toEqual({ wejscie: 2900, wyjscie: 850 })
  })

  it('sprawdzClaude pyta tylko o model; zgłasza brak klucza i zły klucz', () => {
    s.logiKonsoli.length = 0
    s.vmApi.sprawdzClaude()
    expect(s.claude.zapytania[0].adres).toBe('https://api.anthropic.com/v1/models/claude-sonnet-5-5')
    expect(s.claude.zapytania[0].opcje.payload).toBeUndefined()
    expect(s.logiKonsoli.join()).toMatch(/działa/)
    expect(s.logiKonsoli.join()).not.toContain(KLUCZ_CLAUDE)
    s.claude.kod = 401
    expect(() => s.vmApi.sprawdzClaude()).toThrow(/nieprawidłowy/)
    s.wlasciwosci.delete('ANTHROPIC_API_KEY')
    expect(() => s.vmApi.sprawdzClaude()).toThrow(/ANTHROPIC_API_KEY/)
  })
})

describe('zasady kodu', () => {
  it('skrypt nigdy nie czyści ani nie usuwa wierszy, kolumn i zakładek', () => {
    expect(KOD).not.toMatch(/\.(clear|clearContent|clearContents|clearFormat|deleteRows?|deleteColumns?|deleteSheet|removeRows?)\(/)
  })
})

describe('grupy.typ (etap 5, partyjka) – stare arkusze i stare wersje aplikacji', () => {
  const NAGLOWKI_STARE = ['id', 'nazwa', 'progi', 'utworzono', 'zmieniono', 'usunieto']
  const PROGI = { superWin: -100, win: -50, wyjscieOd: 2, wyjscieDo: 80, bezWyjsciaOd: 81, bezWyjsciaDo: 300 }
  const grupa = (id: string, zmieniono: string, dodatkowe: Record<string, unknown> = {}) => ({
    id, nazwa: 'Paczka A', progi: PROGI, utworzono: T0, zmieniono, usunieto: false, ...dodatkowe,
  })
  const arkuszGrup = () => s.arkusze.get('grupy') as AtrapaArkusza
  /** Arkusz „sprzed etapu 5”: zakładka grupy bez kolumny typ, z jedną grupą stałą */
  function arkuszSprzedEtapu5() {
    const a = arkuszGrup()
    a.komorki.clear()
    NAGLOWKI_STARE.forEach((h, j) => a.komorki.set(`1,${j + 1}`, h))
    a.dopisz({ id: 'gr_stala', nazwa: 'Paczka A', progi: JSON.stringify(PROGI), utworzono: T0, zmieniono: T0, usunieto: 'FALSE' })
    return a
  }

  it('nowy arkusz ma kolumnę typ w zakładce grupy', () => {
    expect(arkuszGrup().naglowki()).toEqual(['id', 'nazwa', 'progi', 'typ', 'utworzono', 'zmieniono', 'usunieto'])
  })

  it('przygotuj() dopisuje typ na końcu starego arkusza i nie rusza istniejących grup', () => {
    const a = arkuszSprzedEtapu5()
    const przed = a.wiersze()
    s.vmApi.przygotuj()
    expect(a.naglowki()).toEqual([...NAGLOWKI_STARE, 'typ'])
    expect(a.wiersze()).toEqual(przed.map((w) => ({ ...w, typ: '' })))
  })

  it('bez ponownego wdrożenia: zapis partyjki sam dokłada kolumnę, grupa stała zostaje bez typu', () => {
    const a = arkuszSprzedEtapu5()
    const o = wyslij([{ seq: 1, tabela: 'grupy', rekord: grupa('gr_partyjka', '2026-12-02T12:00:00.000Z', { typ: 'partyjka' }) }])
    expect(o.wyniki).toEqual([{ seq: 1, wynik: 'przyjety' }])
    expect(a.naglowki().at(-1)).toBe('typ')
    const wiersze = a.wiersze()
    expect(wiersze.find((w) => w.id === 'gr_stala')?.typ).toBe('')
    expect(wiersze.find((w) => w.id === 'gr_partyjka')?.typ).toBe('partyjka')
  })

  it('pobierz zwraca typ; wiersz bez typu odczytuje się jako grupa stała', () => {
    arkuszSprzedEtapu5()
    wyslij([{ seq: 1, tabela: 'grupy', rekord: grupa('gr_partyjka', '2026-12-02T12:00:00.000Z', { typ: 'partyjka' }) }])
    const dane = (wyslij(null, 'pobierz').dane as NonNullable<Odp['dane']>).grupy
    const odczytane = Object.fromEntries(dane.map((w) => [w.id, wierszNaRekord('grupy', w)]))
    expect(odczytane.gr_partyjka).toMatchObject({ rekord: { typ: 'partyjka' } })
    expect('rekord' in odczytane.gr_stala && 'typ' in odczytane.gr_stala.rekord).toBe(false)
  })

  it('stary klient (rekord grupy bez pola typ) nie kasuje typu zapisanego w arkuszu', () => {
    wyslij([{ seq: 1, tabela: 'grupy', rekord: grupa('gr_partyjka', '2026-12-02T12:00:00.000Z', { typ: 'partyjka' }) }])
    wyslij([{ seq: 2, tabela: 'grupy', rekord: grupa('gr_partyjka', '2026-12-03T12:00:00.000Z', { nazwa: 'Wakacje' }) }])
    expect(arkuszGrup().wiersze()).toHaveLength(1)
    expect(arkuszGrup().wiersze()[0]).toMatchObject({ nazwa: 'Wakacje', typ: 'partyjka' })
  })
})

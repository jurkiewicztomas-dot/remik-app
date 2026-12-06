// Test kodu kopii zapasowych (remik-kopie.gs) na atrapie Dysku Google w pamięci – bez Google.
// Atrapa odtwarza tylko to, czego używa skrypt. Nie ma w niej trwałego usuwania plików –
// wywołanie takiej metody w skrypcie = TypeError = test na czerwono.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'

const KOD = readFileSync(new URL('./remik-kopie.gs', import.meta.url), 'utf8')
const ARKUSZ = 'application/vnd.google-apps.spreadsheet'
const PDF = 'application/pdf'
const STREFA = 'Europe/Warsaw'
const ID_ARKUSZA = 'Ark_Testowy-123'

class AtrapaPliku {
  id: string
  nazwa: string
  mime: string
  wKoszu = false
  utworzono: Date
  folder: string | null
  constructor(id: string, nazwa: string, mime: string, utworzono: Date, folder: string | null) {
    this.id = id
    this.nazwa = nazwa
    this.mime = mime
    this.utworzono = utworzono
    this.folder = folder
  }
}

interface Wyzwalacz {
  funkcja: string
  coDni?: number
  godzina?: number
}

interface Srodowisko {
  pliki: Map<string, AtrapaPliku>
  foldery: Map<string, AtrapaPliku>
  wlasciwosci: Map<string, string>
  wyzwalacze: Wyzwalacz[]
  teraz: { t: number }
  log: string[]
  api: { kopiaZapasowa: () => void; wlaczKopie: () => void; wylaczKopie: () => void }
}

function nowe(): Srodowisko {
  const pliki = new Map<string, AtrapaPliku>()
  const foldery = new Map<string, AtrapaPliku>()
  const wlasciwosci = new Map<string, string>()
  const wyzwalacze: Wyzwalacz[] = []
  const teraz = { t: Date.parse('2026-12-06T23:30:00Z') } // w Warszawie to już 7 grudnia
  const log: string[] = []
  let licznik = 0

  // Obiekty widziane przez skrypt (metody jak w DriveApp)
  const plikDlaSkryptu = (p: AtrapaPliku) => ({
    getId: () => p.id,
    getName: () => p.nazwa,
    getMimeType: () => p.mime,
    isTrashed: () => p.wKoszu,
    getDateCreated: () => new Date(p.utworzono.getTime()),
    setTrashed: (w: boolean) => {
      log.push(`kosz:${p.nazwa}`)
      p.wKoszu = w
    },
    makeCopy: (nazwa: string, folder: { getId: () => string }) => {
      const id = `kopia_${++licznik}`
      log.push(`kopia:${nazwa}`)
      pliki.set(id, new AtrapaPliku(id, nazwa, p.mime, new Date(teraz.t), folder.getId()))
    },
  })
  const iterator = <T,>(lista: T[]) => {
    let i = 0
    return { hasNext: () => i < lista.length, next: () => lista[i++] }
  }
  const folderDlaSkryptu = (f: AtrapaPliku) => ({
    getId: () => f.id,
    getName: () => f.nazwa,
    isTrashed: () => f.wKoszu,
    getFiles: () => iterator([...pliki.values()].filter((p) => p.folder === f.id).map(plikDlaSkryptu)),
  })

  class DataAtrapa extends Date {
    constructor(...a: []) {
      if (a.length === 0) super(teraz.t)
      else super(...(a as unknown as [number]))
    }
  }

  const kontekst = vm.createContext({
    console: { log: (t: string) => void log.push(`log:${t}`) },
    Date: DataAtrapa,
    Session: { getScriptTimeZone: () => STREFA },
    Utilities: {
      formatDate: (d: Date, strefa: string, format: string) => {
        if (format !== 'yyyy-MM-dd') throw new Error(`Nieoczekiwany format: ${format}`)
        return new Intl.DateTimeFormat('en-CA', { timeZone: strefa }).format(d.getTime())
      },
    },
    MimeType: { GOOGLE_SHEETS: ARKUSZ },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => wlasciwosci.get(k) ?? null,
        setProperty: (k: string, v: string) => void wlasciwosci.set(k, v),
      }),
    },
    DriveApp: {
      getFileById: (id: string) => {
        const p = pliki.get(id)
        if (!p) throw new Error('Brak pliku')
        return plikDlaSkryptu(p)
      },
      getFolderById: (id: string) => {
        const f = foldery.get(id)
        if (!f) throw new Error('Brak folderu')
        return folderDlaSkryptu(f)
      },
      getFoldersByName: (nazwa: string) =>
        iterator([...foldery.values()].filter((f) => f.nazwa === nazwa).map(folderDlaSkryptu)),
      createFolder: (nazwa: string) => {
        const id = `folder_${++licznik}`
        log.push(`folder:${nazwa}`)
        const f = new AtrapaPliku(id, nazwa, 'folder', new Date(teraz.t), null)
        foldery.set(id, f)
        return folderDlaSkryptu(f)
      },
    },
    ScriptApp: {
      getProjectTriggers: () => wyzwalacze.map((w) => ({ getHandlerFunction: () => w.funkcja, _w: w })),
      deleteTrigger: (t: { _w: Wyzwalacz }) => {
        const i = wyzwalacze.indexOf(t._w)
        if (i === -1) throw new Error('Nieznany wyzwalacz')
        wyzwalacze.splice(i, 1)
      },
      newTrigger: (funkcja: string) => {
        const w: Wyzwalacz = { funkcja }
        const budowa = {
          timeBased: () => budowa,
          everyDays: (n: number) => ((w.coDni = n), budowa),
          atHour: (g: number) => ((w.godzina = g), budowa),
          create: () => void wyzwalacze.push(w),
        }
        return budowa
      },
    },
  })
  vm.runInContext(`${KOD}\nthis.api = { kopiaZapasowa, wlaczKopie, wylaczKopie }`, kontekst)
  const api = (kontekst as { api: Srodowisko['api'] }).api

  // Arkusz źródłowy w „Mój dysk”
  pliki.set(ID_ARKUSZA, new AtrapaPliku(ID_ARKUSZA, 'Remik', ARKUSZ, new Date('2026-01-01T10:00:00Z'), null))
  return { pliki, foldery, wlasciwosci, wyzwalacze, teraz, log, api }
}

let s: Srodowisko
beforeEach(() => {
  s = nowe()
})

const folderId = () => s.wlasciwosci.get('ID_FOLDERU') as string
const wFolderze = () => [...s.pliki.values()].filter((p) => p.folder === folderId())
const nazwyKopii = () =>
  wFolderze()
    .filter((p) => !p.wKoszu)
    .map((p) => p.nazwa)
    .sort()

/** Dzień RRRR-MM-DD przesunięty o `ile` dni wstecz od 2026-12-07 */
function dzien(ile: number) {
  const d = new Date(Date.UTC(2026, 11, 7 - ile))
  return d.toISOString().slice(0, 10)
}

function dodajStareKopie(ile: number, odDnia = 1) {
  s.api.kopiaZapasowa() // tworzy folder (i dzisiejszą kopię)
  for (let i = odDnia; i < odDnia + ile; i++) {
    const id = `stara_${i}`
    s.pliki.set(
      id,
      new AtrapaPliku(id, `Remik kopia ${dzien(i)}`, ARKUSZ, new Date(`${dzien(i)}T02:00:00Z`), folderId()),
    )
  }
}

describe('kopiaZapasowa', () => {
  it('bez ID_ARKUSZA – jasny błąd i nic nie powstaje', () => {
    expect(() => s.api.kopiaZapasowa()).toThrow(/Brak właściwości ID_ARKUSZA/)
    expect(s.foldery.size).toBe(0)
    expect(s.pliki.size).toBe(1)
  })

  it('błędne ID, plik nie-arkusz i arkusz w koszu – błąd, bez kopii', () => {
    s.wlasciwosci.set('ID_ARKUSZA', 'nie-ma-takiego')
    expect(() => s.api.kopiaZapasowa()).toThrow(/Nie znaleziono arkusza/)
    s.pliki.set('pdf1', new AtrapaPliku('pdf1', 'Remik', PDF, new Date(), null))
    s.wlasciwosci.set('ID_ARKUSZA', 'pdf1')
    expect(() => s.api.kopiaZapasowa()).toThrow(/nie wskazuje arkusza/)
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    ;(s.pliki.get(ID_ARKUSZA) as AtrapaPliku).wKoszu = true
    expect(() => s.api.kopiaZapasowa()).toThrow(/w koszu/)
    expect(s.log.filter((l) => l.startsWith('kopia:'))).toEqual([])
  })

  it('ID_ARKUSZA może być całym adresem arkusza', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ` https://docs.google.com/spreadsheets/d/${ID_ARKUSZA}/edit#gid=0 `)
    s.api.kopiaZapasowa()
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-07'])
  })

  it('pierwsza kopia: tworzy folder, zapamiętuje jego ID, nazwa z datą w strefie projektu', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    s.api.kopiaZapasowa()
    expect(s.log).toContain('folder:Remik – kopie zapasowe')
    expect(s.foldery.has(folderId())).toBe(true)
    // 23:30 UTC 6 grudnia = 00:30 7 grudnia w Warszawie
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-07'])
    expect(wFolderze()[0].mime).toBe(ARKUSZ)
    expect((s.pliki.get(ID_ARKUSZA) as AtrapaPliku).wKoszu).toBe(false)
  })

  it('drugie uruchomienie tego samego dnia nie robi drugiej kopii; następnego dnia – tak', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    s.api.kopiaZapasowa()
    s.api.kopiaZapasowa()
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-07'])
    s.teraz.t += 24 * 3600 * 1000
    s.api.kopiaZapasowa()
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-07', 'Remik kopia 2026-12-08'])
    expect(s.log.filter((l) => l.startsWith('folder:'))).toHaveLength(1) // ten sam folder
  })

  it('zostaje 30 najnowszych kopii, starsze idą do kosza (nie są usuwane na stałe)', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    dodajStareKopie(32) // dziś + 32 starsze = 33
    s.teraz.t += 1000
    s.api.kopiaZapasowa()
    const zostaly = nazwyKopii()
    expect(zostaly).toHaveLength(30)
    expect(zostaly.at(-1)).toBe('Remik kopia 2026-12-07')
    expect(zostaly[0]).toBe(`Remik kopia ${dzien(29)}`)
    const wKoszu = wFolderze().filter((p) => p.wKoszu).map((p) => p.nazwa).sort()
    expect(wKoszu).toEqual([`Remik kopia ${dzien(32)}`, `Remik kopia ${dzien(31)}`, `Remik kopia ${dzien(30)}`])
    expect(s.pliki.size).toBe(1 + 33) // nic nie zniknęło z Dysku
  })

  it('obce pliki w folderze są nietknięte, nawet gdy stare', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    dodajStareKopie(31)
    const f = folderId()
    const obce = [
      new AtrapaPliku('o1', 'Remik kopia 2001-01-01', PDF, new Date('2001-01-01'), f), // inny typ
      new AtrapaPliku('o2', 'Notatki', ARKUSZ, new Date('2001-01-01'), f), // inna nazwa
      new AtrapaPliku('o3', 'Remik kopia 2001-01-01 (moja)', ARKUSZ, new Date('2001-01-01'), f),
    ]
    obce.forEach((p) => s.pliki.set(p.id, p))
    s.api.kopiaZapasowa()
    expect(obce.every((p) => !p.wKoszu)).toBe(true)
    const kopie = wFolderze().filter((p) => !p.wKoszu && p.mime === ARKUSZ && /^Remik kopia \d{4}-\d{2}-\d{2}$/.test(p.nazwa))
    expect(kopie).toHaveLength(30)
  })

  it('kopie już w koszu się nie liczą i nie są ruszane', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    dodajStareKopie(29)
    const wKoszu = new AtrapaPliku('k1', `Remik kopia ${dzien(40)}`, ARKUSZ, new Date(), folderId())
    wKoszu.wKoszu = true
    s.pliki.set('k1', wKoszu)
    s.log.length = 0
    s.api.kopiaZapasowa()
    expect(nazwyKopii()).toHaveLength(30)
    expect(s.log.filter((l) => l.startsWith('kosz:'))).toEqual([])
  })

  it('folder kopii w koszu albo usunięty – używa folderu o tej nazwie albo tworzy nowy', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    s.api.kopiaZapasowa()
    const pierwszy = folderId()
    ;(s.foldery.get(pierwszy) as AtrapaPliku).wKoszu = true
    s.teraz.t += 24 * 3600 * 1000
    s.api.kopiaZapasowa()
    const drugi = folderId()
    expect(drugi).not.toBe(pierwszy)
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-08'])

    s.foldery.delete(drugi) // usunięty na stałe; ID_FOLDERU wskazuje nieistniejący
    const reczny = new AtrapaPliku('reczny', 'Remik – kopie zapasowe', 'folder', new Date(), null)
    s.foldery.set('reczny', reczny)
    s.teraz.t += 24 * 3600 * 1000
    s.api.kopiaZapasowa()
    expect(folderId()).toBe('reczny')
  })
})

describe('wlaczKopie / wylaczKopie', () => {
  it('jeden codzienny wyzwalacz o 3:00 i od razu pierwsza kopia; ponowne włączenie nie dubluje', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    s.wyzwalacze.push({ funkcja: 'innaFunkcja' })
    s.api.wlaczKopie()
    s.api.wlaczKopie()
    expect(s.wyzwalacze).toEqual([
      { funkcja: 'innaFunkcja' },
      { funkcja: 'kopiaZapasowa', coDni: 1, godzina: 3 },
    ])
    expect(nazwyKopii()).toEqual(['Remik kopia 2026-12-07'])
  })

  it('bez ID_ARKUSZA nie zakłada wyzwalacza', () => {
    expect(() => s.api.wlaczKopie()).toThrow(/ID_ARKUSZA/)
    expect(s.wyzwalacze).toEqual([])
  })

  it('wyłączenie usuwa tylko wyzwalacz kopii, kopie zostają', () => {
    s.wlasciwosci.set('ID_ARKUSZA', ID_ARKUSZA)
    s.wyzwalacze.push({ funkcja: 'innaFunkcja' })
    s.api.wlaczKopie()
    s.api.wylaczKopie()
    expect(s.wyzwalacze).toEqual([{ funkcja: 'innaFunkcja' }])
    expect(nazwyKopii()).toHaveLength(1)
  })
})

describe('kod', () => {
  it('nie usuwa plików na stałe i nie zawiera ID ani adresów', () => {
    expect(KOD).not.toMatch(/removeFile|removeFolder|emptyTrash|Drive\.Files\.(remove|delete)|\.delete\(/)
    expect(KOD).not.toMatch(/https?:\/\/|spreadsheets\/d\/[A-Za-z0-9_-]{10,}|folders\/[A-Za-z0-9_-]{10,}/)
  })
})

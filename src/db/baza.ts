// Baza IndexedDB na telefonie (docs/model-danych.md, rozdział 7).
// Biblioteka `idb` zamienia zdarzenia IndexedDB na Promise i pilnuje typów.
import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import { losoweId } from '../model/id.ts'
import { czyNadpisac, czyNowszy } from '../model/scalanie.ts'
import type { Ustawienia } from '../sync/api.ts'
import type { MagazynKolejki, WpisKolejki } from '../sync/wysylka.ts'
import type {
  DaneRemika,
  Gra,
  GraGracz,
  Gracz,
  Grupa,
  GrupaGracz,
  Lokalizacja,
  PlikImportu,
  Rekord,
  RundaWynik,
} from '../model/typy.ts'

export type { WpisKolejki }

export interface WczytanyImport {
  wygenerowano: string
  wczytano: string
  zrodla: PlikImportu['zrodla']
}

interface RemikDB extends DBSchema {
  grupy: { key: string; value: Grupa }
  gracze: { key: string; value: Gracz }
  grupa_gracze: { key: string; value: GrupaGracz; indexes: { grupaId: string } }
  lokalizacje: { key: string; value: Lokalizacja }
  gry: { key: string; value: Gra; indexes: { grupaId: string; data: string; status: string } }
  gra_gracze: { key: string; value: GraGracz; indexes: { graId: string; graczId: string } }
  rundy_wyniki: { key: string; value: RundaWynik; indexes: { graId: string } }
  kolejka: { key: number; value: WpisKolejki }
  meta: { key: string; value: unknown }
}

/** Nazwy tabel w pliku importu → nazwy magazynów w IndexedDB */
const MAGAZYNY = {
  grupy: 'grupy',
  gracze: 'gracze',
  grupaGracze: 'grupa_gracze',
  lokalizacje: 'lokalizacje',
  gry: 'gry',
  graGracze: 'gra_gracze',
  rundyWyniki: 'rundy_wyniki',
} as const satisfies Record<keyof DaneRemika, string>

let polaczenie: Promise<IDBPDatabase<RemikDB>> | null = null

export function baza(): Promise<IDBPDatabase<RemikDB>> {
  polaczenie ??= openDB<RemikDB>('remik', 1, {
    upgrade(db, staraWersja) {
      // Wersja 1 – pierwsze utworzenie bazy. Kolejne wersje: nowe `if (staraWersja < 2)` itd.
      if (staraWersja < 1) {
        db.createObjectStore('grupy', { keyPath: 'id' })
        db.createObjectStore('gracze', { keyPath: 'id' })
        db.createObjectStore('grupa_gracze', { keyPath: 'id' }).createIndex('grupaId', 'grupaId')
        db.createObjectStore('lokalizacje', { keyPath: 'id' })
        const gry = db.createObjectStore('gry', { keyPath: 'id' })
        gry.createIndex('grupaId', 'grupaId')
        gry.createIndex('data', 'data')
        gry.createIndex('status', 'status')
        const graGracze = db.createObjectStore('gra_gracze', { keyPath: 'id' })
        graGracze.createIndex('graId', 'graId')
        graGracze.createIndex('graczId', 'graczId')
        db.createObjectStore('rundy_wyniki', { keyPath: 'id' }).createIndex('graId', 'graId')
        db.createObjectStore('kolejka', { keyPath: 'seq', autoIncrement: true })
        db.createObjectStore('meta')
      }
    },
  })
  return polaczenie
}

export interface WynikWczytania {
  dodane: number
  nadpisane: number
  pominiete: number // lokalny rekord był nowszy
}

/**
 * Wczytuje plik importu: „wstaw albo nadpisz po id”, ale rekord z pliku
 * zastępuje lokalny tylko, gdy jego `zmieniono` nie jest starsze (czyNadpisac).
 * Wszystko w jednej transakcji – albo wczyta się całość, albo nic.
 */
export async function wczytajImport(plik: PlikImportu): Promise<WynikWczytania> {
  const db = await baza()
  const nazwy = Object.values(MAGAZYNY)
  const tx = db.transaction([...nazwy, 'kolejka' as const, 'meta' as const], 'readwrite')
  const wynik: WynikWczytania = { dodane: 0, nadpisane: 0, pominiete: 0 }
  const kolejka = tx.objectStore('kolejka')
  const dodano = new Date().toISOString()

  for (const [tabela, magazyn] of Object.entries(MAGAZYNY) as [keyof DaneRemika, (typeof nazwy)[number]][]) {
    const store = tx.objectStore(magazyn)
    for (const rekord of plik.dane[tabela]) {
      const lokalny = await store.get(rekord.id)
      if (!czyNadpisac(lokalny, rekord)) {
        wynik.pominiete++
        continue
      }
      if (lokalny) wynik.nadpisane++
      else wynik.dodane++
      // Typ rekordu zgadza się z magazynem dzięki mapie MAGAZYNY
      await store.put(rekord as never)
      // Każdy zapis idzie też do kolejki (w tej samej transakcji) – trafi do arkusza
      await kolejka.add(nowyWpisKolejki(magazyn, rekord, dodano))
    }
  }

  const meta = tx.objectStore('meta')
  const importy = ((await meta.get('importy')) as WczytanyImport[] | undefined) ?? []
  importy.push({ wygenerowano: plik.wygenerowano, wczytano: new Date().toISOString(), zrodla: plik.zrodla })
  await meta.put(importy, 'importy')

  await tx.done
  powiadomODanych()
  powiadomOKolejce()
  return wynik
}

/** Wszystkie nieusunięte rekordy (cała historia to kilka tysięcy wierszy – wystarczy pamięć) */
export async function pobierzDane(): Promise<DaneRemika> {
  const db = await baza()
  const aktywne = <T extends Rekord>(lista: T[]) => lista.filter((r) => !r.usunieto)
  const [grupy, gracze, grupaGracze, lokalizacje, gry, graGracze, rundyWyniki] = await Promise.all([
    db.getAll('grupy'),
    db.getAll('gracze'),
    db.getAll('grupa_gracze'),
    db.getAll('lokalizacje'),
    db.getAll('gry'),
    db.getAll('gra_gracze'),
    db.getAll('rundy_wyniki'),
  ])
  return {
    grupy: aktywne(grupy),
    gracze: aktywne(gracze),
    grupaGracze: aktywne(grupaGracze),
    lokalizacje: aktywne(lokalizacje),
    gry: aktywne(gry),
    graGracze: aktywne(graGracze),
    // Rundy zapisane przed wersją 0.8.0 nie mają pola `joker` – to samo co null (nieznane)
    rundyWyniki: aktywne(rundyWyniki).map((w) => (w.joker === undefined ? { ...w, joker: null } : w)),
  }
}

// --- meta: ustawienia synchronizacji (docs/synchronizacja.md, rozdział 4) ---

/** Adres API i klucz – tylko w telefonie, nigdy w repo */
export async function pobierzUstawienia(): Promise<Ustawienia> {
  const u = (await (await baza()).get('meta', 'ustawienia')) as Ustawienia | undefined
  return u ?? { adresApi: '', klucz: '' }
}

export async function zapiszUstawienia(ustawienia: Ustawienia): Promise<void> {
  await (await baza()).put('meta', ustawienia, 'ustawienia')
}

/**
 * Losowe ID tego telefonu (`ur_…`), nadawane raz – przy pierwszym wywołaniu.
 * Odczyt i zapis w jednej transakcji, więc dwa równoczesne wywołania nie dadzą dwóch ID.
 */
export async function idUrzadzenia(): Promise<string> {
  const tx = (await baza()).transaction('meta', 'readwrite')
  let id = (await tx.store.get('urzadzenie')) as string | undefined
  if (!id) {
    id = losoweId('ur_')
    await tx.store.put(id, 'urzadzenie')
  }
  await tx.done
  return id
}

/** Ostatnie udane połączenie z API */
export interface OstatniPing {
  arkusz: string
  czas: string // ISO UTC, zegar telefonu
}

export async function pobierzOstatniPing(): Promise<OstatniPing | null> {
  return ((await (await baza()).get('meta', 'ostatniPing')) as OstatniPing | undefined) ?? null
}

export async function zapiszOstatniPing(ping: OstatniPing): Promise<void> {
  await (await baza()).put('meta', ping, 'ostatniPing')
}

/**
 * Prośba o pamięć trwałą – system nie usunie wtedy IndexedDB przy braku miejsca.
 * true/false = odpowiedź przeglądarki, null = przeglądarka tego nie obsługuje.
 */
export async function poprosOPamiecTrwala(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return null
  }
}

// --- kolejka zmian do wysłania (docs/synchronizacja.md, rozdział 1) ---

/** Magazyny z danymi gry (bez `kolejka` i `meta`) */
export type NazwaMagazynuDanych = (typeof MAGAZYNY)[keyof typeof MAGAZYNY]

export interface Zmiana {
  tabela: NazwaMagazynuDanych
  rekord: Rekord
}

/** `seq` nadaje IndexedDB (autoIncrement) – dlatego rzutowanie na pełny typ wpisu */
function nowyWpisKolejki(tabela: string, rekord: Rekord, dodano: string): WpisKolejki {
  return { tabela, rekordId: rekord.id, rekord, dodano } as WpisKolejki
}

const sluchaczeKolejki = new Set<() => void>()
const sluchaczeDanych = new Set<() => void>()

/** Wywoływane po każdej zmianie danych gry w bazie (zapis, import, pobranie, czyszczenie) */
export function naZmianieDanych(sluchacz: () => void): () => void {
  sluchaczeDanych.add(sluchacz)
  return () => void sluchaczeDanych.delete(sluchacz)
}

function powiadomODanych() {
  sluchaczeDanych.forEach((s) => s())
}

/** Wywoływane po każdym zapisie, który dodał wpisy do kolejki (uruchamia wysyłanie) */
export function naZmianieKolejki(sluchacz: () => void): () => void {
  sluchaczeKolejki.add(sluchacz)
  return () => void sluchaczeKolejki.delete(sluchacz)
}

function powiadomOKolejce() {
  sluchaczeKolejki.forEach((s) => s())
}

/**
 * Jedyny sposób zapisu zmian z aplikacji: rekordy + wpisy w kolejce w JEDNEJ transakcji.
 * Albo zapisze się wszystko, albo nic – nie ma zmiany, której nie ma w kolejce.
 * Wywołujący sam ustawia `zmieniono` (i `utworzono` dla nowych rekordów).
 */
export async function zapiszRekordy(zmiany: Zmiana[]): Promise<void> {
  if (zmiany.length === 0) return
  const db = await baza()
  const magazyny = [...new Set(zmiany.map((z) => z.tabela))]
  const tx = db.transaction([...magazyny, 'kolejka' as const], 'readwrite')
  const dodano = new Date().toISOString()
  const operacje: Promise<unknown>[] = []
  for (const { tabela, rekord } of zmiany) {
    operacje.push(tx.objectStore(tabela).put(rekord as never))
    operacje.push(tx.objectStore('kolejka').add(nowyWpisKolejki(tabela, rekord, dodano)))
  }
  await Promise.all([...operacje, tx.done])
  powiadomODanych()
  powiadomOKolejce()
}

/** Magazyn kolejki dla logiki wysyłania (src/sync/wysylka.ts) */
export const magazynKolejki: MagazynKolejki = {
  async pobierz() {
    return (await baza()).getAll('kolejka') // klucze rosnąco = rosnące seq
  },
  async usun(seqi) {
    const tx = (await baza()).transaction('kolejka', 'readwrite')
    for (const seq of seqi) void tx.store.delete(seq) // wyłącznie po seq
    await tx.done
  },
  async oznaczBledy(bledy) {
    const tx = (await baza()).transaction('kolejka', 'readwrite')
    for (const [seq, blad] of bledy) {
      const wpis = await tx.store.get(seq)
      if (wpis) await tx.store.put({ ...wpis, blad })
    }
    await tx.done
  },
}

export interface StatystykaKolejki {
  czeka: number // wpisy do wysłania (bez błędu)
  bledow: number // wpisy odrzucone przez serwer
  najstarsza: string | null // `dodano` najstarszego wpisu (z błędem też)
  bledne: WpisKolejki[] // do 5 pierwszych błędnych – do podglądu w Ustawieniach
}

export async function statystykaKolejki(): Promise<StatystykaKolejki> {
  const wpisy = await (await baza()).getAll('kolejka')
  const bledne = wpisy.filter((w) => w.blad)
  return {
    czeka: wpisy.length - bledne.length,
    bledow: bledne.length,
    najstarsza: wpisy.reduce<string | null>((n, w) => (n === null || w.dodano < n ? w.dodano : n), null),
    bledne: bledne.slice(0, 5),
  }
}

/** „Ponów błędne”: zdejmuje oznaczenie błędu, wpisy znów będą wysyłane. Zwraca ich liczbę. */
export async function wyczyscBledyKolejki(): Promise<number> {
  const tx = (await baza()).transaction('kolejka', 'readwrite')
  let n = 0
  for (const wpis of await tx.store.getAll()) {
    if (!wpis.blad) continue
    const { blad: _, ...bezBledu } = wpis
    await tx.store.put(bezBledu)
    n++
  }
  await tx.done
  if (n > 0) powiadomOKolejce()
  return n
}

// --- pobieranie z arkusza i czyszczenie (docs/synchronizacja.md, rozdziały 2 i 5) ---

export interface WynikPobrania {
  nowe: number // rekordów, których telefon nie miał
  zaktualizowane: number // rekordów, które w arkuszu są nowsze niż w telefonie
  bezZmian: number // identyczne albo lokalnie nowsze (zostają)
}

/**
 * Scala rekordy pobrane z arkusza z lokalnymi, w jednej transakcji (wszystko albo nic).
 * Rekord z arkusza wchodzi, gdy lokalnego nie ma albo jest ściśle nowszy (czyNowszy).
 * Pobrane rekordy NIE trafiają do kolejki – to byłoby odsyłanie arkuszowi jego własnych danych.
 */
export async function zastosujPobranie(
  rekordy: Record<NazwaMagazynuDanych, Rekord[]>,
  czasSerwera: string,
): Promise<WynikPobrania> {
  const db = await baza()
  const magazyny = Object.values(MAGAZYNY)
  const tx = db.transaction([...magazyny, 'meta' as const], 'readwrite')
  const wynik: WynikPobrania = { nowe: 0, zaktualizowane: 0, bezZmian: 0 }

  for (const magazyn of magazyny) {
    const store = tx.objectStore(magazyn)
    const lokalne = new Map(((await store.getAll()) as Rekord[]).map((r) => [r.id, r]))
    for (const rekord of rekordy[magazyn]) {
      const lokalny = lokalne.get(rekord.id)
      if (!czyNowszy(lokalny, rekord)) {
        wynik.bezZmian++
        continue
      }
      if (lokalny) wynik.zaktualizowane++
      else wynik.nowe++
      await store.put(rekord as never)
      lokalne.set(rekord.id, rekord)
    }
  }
  await tx.objectStore('meta').put({ czas: new Date().toISOString(), czasSerwera, ...wynik }, 'pobranie')
  await tx.done
  powiadomODanych()
  return wynik
}

export interface ZapisanePobranie extends WynikPobrania {
  czas: string // zegar telefonu
  czasSerwera: string
}

export async function pobierzZapisanePobranie(): Promise<ZapisanePobranie | null> {
  return ((await (await baza()).get('meta', 'pobranie')) as ZapisanePobranie | undefined) ?? null
}

/** Telefon „jak nowy”: żadnych danych, pustej kolejki i żadnego pobrania w historii */
export async function czyTelefonPusty(): Promise<boolean> {
  const db = await baza()
  const [liczby, pobranie] = await Promise.all([
    Promise.all([...Object.values(MAGAZYNY).map((m) => db.count(m)), db.count('kolejka')]),
    db.get('meta', 'pobranie'),
  ])
  return pobranie === undefined && liczby.every((n) => n === 0)
}

const KLUCZE_META_DO_USUNIECIA = ['ustawienia', 'ostatniPing', 'importy', 'pobranie']

/**
 * „Wyczyść dane”: kasuje dane gry, kolejkę, adres API i klucz (zostaje tylko ID urządzenia).
 * Stan kolejki jest sprawdzany WEWNĄTRZ transakcji czyszczącej, więc zmiana zapisana
 * w ostatniej chwili nie przepadnie po cichu: bez `mimoKolejki` niepusta kolejka = błąd, nic nie jest kasowane.
 */
export async function wyczyscWszystko(opcje: { mimoKolejki: boolean }): Promise<void> {
  const db = await baza()
  const magazyny = Object.values(MAGAZYNY)
  const tx = db.transaction([...magazyny, 'kolejka' as const, 'meta' as const], 'readwrite')
  const wKolejce = await tx.objectStore('kolejka').count()
  if (wKolejce > 0 && !opcje.mimoKolejki) {
    throw new Error(`W kolejce jest ${wKolejce} niewysłanych zmian – nic nie wyczyszczono.`)
  }
  for (const magazyn of magazyny) await tx.objectStore(magazyn).clear()
  await tx.objectStore('kolejka').clear()
  for (const klucz of KLUCZE_META_DO_USUNIECIA) await tx.objectStore('meta').delete(klucz)
  await tx.done
  powiadomODanych()
  powiadomOKolejce()
}

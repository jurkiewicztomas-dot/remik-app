// Komunikacja z API w Apps Script (docs/synchronizacja.md, rozdział 2).
// Ocena odpowiedzi jest w osobnych, czystych funkcjach – dzięki temu da się ją
// przetestować bez sieci. Zasada: sukces TYLKO przy poprawnym JSON-ie z ok: true.

import { FIGURY } from '../model/punktyKart.ts'
import type { Figura, Karta, Kolor } from '../model/punktyKart.ts'

export const WERSJA_API = 1
export const LIMIT_CZASU_MS = 20_000
/** Powyżej tej różnicy zegarów telefon/serwer pokazujemy ostrzeżenie */
export const PROG_OSTRZEZENIA_ZEGARA_MS = 2 * 60 * 1000

export interface Ustawienia {
  adresApi: string
  klucz: string
}

export type Akcja = 'ping' | 'zapisz' | 'pobierz' | 'karty'

/** Błąd komunikacji z serwerem – komunikat nadaje się do pokazania użytkownikowi */
export class BladApi extends Error {
  constructor(komunikat: string) {
    super(komunikat)
    this.name = 'BladApi'
  }
}

export type OdpowiedzOk = { ok: true } & Record<string, unknown>

/**
 * Zamienia tekst odpowiedzi na obiekt albo rzuca BladApi.
 * Strona HTML (logowanie Google, błąd wdrożenia, limit), zły JSON i ok !== true = błąd.
 */
export function odczytajOdpowiedz(tekst: string): OdpowiedzOk {
  const t = tekst.trim()
  if (t.startsWith('<')) {
    throw new BladApi(
      'Serwer zwrócił stronę HTML zamiast danych. Sprawdź adres API i czy wdrożenie ma dostęp „Każdy”.',
    )
  }
  let dane: unknown
  try {
    dane = JSON.parse(t)
  } catch {
    throw new BladApi('Odpowiedź serwera nie jest poprawnym JSON-em.')
  }
  if (typeof dane !== 'object' || dane === null || Array.isArray(dane)) {
    throw new BladApi('Odpowiedź serwera ma zły format.')
  }
  const obiekt = dane as Record<string, unknown>
  if (obiekt.ok !== true) {
    const opis = typeof obiekt.blad === 'string' && obiekt.blad ? obiekt.blad : 'błąd bez opisu'
    throw new BladApi(`Serwer: ${opis}`)
  }
  return obiekt as OdpowiedzOk
}

export interface OpcjeZapytania {
  /** Podmiana fetch w testach */
  fetchFn?: (adres: string, init: RequestInit) => Promise<Response>
  limitMs?: number
}

/**
 * Wysyła zapytanie {wersja, klucz, urzadzenie, akcja, dane}.
 * Content-Type text/plain = „proste zapytanie” CORS (Apps Script nie obsługuje OPTIONS).
 * Klucz jedzie w treści, nigdy w adresie.
 */
export async function wyslijZapytanie(
  ustawienia: Ustawienia,
  urzadzenie: string,
  akcja: Akcja,
  dane: unknown,
  opcje: OpcjeZapytania = {},
): Promise<OdpowiedzOk> {
  if (!ustawienia.adresApi || !ustawienia.klucz) {
    throw new BladApi('Wpisz adres API i klucz w Ustawieniach.')
  }
  const fetchFn = opcje.fetchFn ?? ((adres, init) => fetch(adres, init))
  const limitMs = opcje.limitMs ?? LIMIT_CZASU_MS
  const przerwij = new AbortController()
  const zegar = setTimeout(() => przerwij.abort(), limitMs)
  try {
    const odp = await fetchFn(ustawienia.adresApi, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ wersja: WERSJA_API, klucz: ustawienia.klucz, urzadzenie, akcja, dane }),
      redirect: 'follow', // Apps Script odpowiada przekierowaniem na googleusercontent.com
      cache: 'no-store',
      signal: przerwij.signal,
    })
    if (!odp.ok) throw new BladApi(`Serwer odpowiedział kodem HTTP ${odp.status}.`)
    return odczytajOdpowiedz(await odp.text())
  } catch (blad) {
    if (blad instanceof BladApi) throw blad
    if (przerwij.signal.aborted) {
      throw new BladApi(`Serwer nie odpowiedział w ciągu ${Math.round(limitMs / 1000)} s.`)
    }
    // Przeglądarka nie podaje szczegółów (CORS); najczęstsze przyczyny:
    throw new BladApi(
      'Brak połączenia z serwerem (brak internetu, zły adres albo wdrożenie bez dostępu „Każdy”).',
    )
  } finally {
    clearTimeout(zegar)
  }
}

// --- ping ---------------------------------------------------------------

export interface WynikPing {
  arkusz: string
  czasSerwera: string
  /** czas serwera − czas telefonu; dodatnia = zegar telefonu się spóźnia */
  roznicaZegarowMs: number
}

/**
 * Różnica zegarów liczona względem środka zapytania – serwer odczytał swój zegar
 * mniej więcej w połowie drogi między wysłaniem a odebraniem.
 */
export function roznicaZegarow(czasSerwera: number, wyslano: number, odebrano: number): number {
  return czasSerwera - (wyslano + odebrano) / 2
}

export const czyOstrzecOZegarze = (roznicaMs: number) =>
  Math.abs(roznicaMs) > PROG_OSTRZEZENIA_ZEGARA_MS

export function sprawdzPing(odp: OdpowiedzOk, wyslano: number, odebrano: number): WynikPing {
  if (typeof odp.arkusz !== 'string' || !odp.arkusz) {
    throw new BladApi('Odpowiedź serwera nie zawiera nazwy arkusza.')
  }
  const czasSerwera = typeof odp.czasSerwera === 'string' ? odp.czasSerwera : ''
  const czas = Date.parse(czasSerwera)
  if (Number.isNaN(czas)) throw new BladApi('Odpowiedź serwera nie zawiera poprawnego czasu.')
  return { arkusz: odp.arkusz, czasSerwera, roznicaZegarowMs: roznicaZegarow(czas, wyslano, odebrano) }
}

export async function ping(
  ustawienia: Ustawienia,
  urzadzenie: string,
  opcje?: OpcjeZapytania,
): Promise<WynikPing> {
  const wyslano = Date.now()
  const odp = await wyslijZapytanie(ustawienia, urzadzenie, 'ping', null, opcje)
  return sprawdzPing(odp, wyslano, Date.now())
}

// --- odczyt kart ze zdjęcia (etap 4K) -------------------------------------

/** Serwer czeka na Claude do 60 s; do tego wysłanie zdjęcia i zimny start Apps Script */
export const LIMIT_ODCZYTU_KART_MS = 90_000

const KOLORY: readonly string[] = ['pik', 'kier', 'karo', 'trefl', 'brak']

/** Karty z odpowiedzi `karty`; cokolwiek innego niż oczekiwany kształt = błąd (nie zgadujemy punktów) */
export function sprawdzKarty(odp: OdpowiedzOk): Karta[] {
  const zle = () => new BladApi('Odpowiedź serwera nie zawiera poprawnej listy kart.')
  if (!Array.isArray(odp.karty) || odp.karty.length === 0) throw zle()
  return odp.karty.map((surowa: unknown) => {
    const k = (surowa ?? {}) as Record<string, unknown>
    if (!(FIGURY as readonly unknown[]).includes(k.figura) || typeof k.niepewna !== 'boolean') throw zle()
    const karta: Karta = {
      figura: k.figura as Figura,
      kolor: KOLORY.includes(k.kolor as string) ? (k.kolor as Kolor) : 'brak',
      niepewna: k.niepewna,
    }
    if (karta.niepewna && typeof k.uwaga === 'string' && k.uwaga) karta.uwaga = k.uwaga
    return karta
  })
}

/** Wysyła zdjęcie (JPEG w base64) i zwraca odczytane karty. Niczego nie zapisuje. */
export async function odczytajKarty(
  ustawienia: Ustawienia,
  urzadzenie: string,
  zdjecie: string,
  opcje: OpcjeZapytania = {},
): Promise<Karta[]> {
  const limitMs = opcje.limitMs ?? LIMIT_ODCZYTU_KART_MS
  return sprawdzKarty(await wyslijZapytanie(ustawienia, urzadzenie, 'karty', { zdjecie }, { ...opcje, limitMs }))
}

// --- pola ustawień --------------------------------------------------------

const WZOR_ADRESU = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/

/** Ostrzeżenie, gdy adres nie wygląda na adres wdrożenia Apps Script (null = w porządku) */
export function uwagaDoAdresu(adres: string): string | null {
  if (!adres) return null
  if (/\/dev$/.test(adres)) {
    return 'To adres testowy (/dev) – działa tylko po zalogowaniu. Użyj adresu kończącego się na /exec.'
  }
  if (!WZOR_ADRESU.test(adres)) {
    return 'Adres nie wygląda na adres aplikacji internetowej Apps Script (https://script.google.com/macros/s/…/exec).'
  }
  return null
}

/** Klucz z serwera to małe litery, cyfry i myślniki – usuwamy spacje i wielkie litery z przepisywania */
export const oczyscKlucz = (klucz: string) => klucz.replace(/\s+/g, '').toLowerCase()

// Wysyłanie kolejki do arkusza (docs/synchronizacja.md, rozdział 2: „Jak aplikacja ocenia odpowiedź”).
// Logika jest oddzielona od IndexedDB i od sieci – dostaje „magazyn” i funkcję wysyłającą,
// dzięki czemu testy sprawdzają ją bez przeglądarki.
//
// Zasady, które tu pilnujemy (każda chroni przed utratą danych):
//  - wpis znika z kolejki tylko, gdy serwer potwierdził go wynikiem dla JEGO seq,
//  - usuwamy zawsze po seq – nigdy po rekordId i nigdy całą kolejkę,
//  - dowolny błąd (sieć, HTML, ok:false, brak wyniku) = kolejka bez zmian,
//  - odrzucony wpis zostaje, dostaje opis błędu i nie blokuje pozostałych.
import type { Rekord } from '../model/typy.ts'
import { BladApi } from './api.ts'
import type { OdpowiedzOk } from './api.ts'

export const ROZMIAR_PACZKI = 500

/** Wpis w magazynie `kolejka` (docs/model-danych.md, rozdział 7) */
export interface WpisKolejki {
  seq: number // nadawany automatycznie przez IndexedDB, rośnie
  tabela: string // nazwa magazynu = nazwa zakładki w arkuszu
  rekordId: string // tylko do podglądu błędów – nigdy do usuwania wpisów
  rekord: Rekord
  dodano: string // ISO UTC
  blad?: string // powód odrzucenia przez serwer; wpis z błędem nie jest wysyłany automatycznie
}

/** To, co jedzie do serwera */
export interface WpisDoWyslania {
  seq: number
  tabela: string
  rekord: Rekord
}

export interface MagazynKolejki {
  /** Wszystkie wpisy, rosnąco po seq */
  pobierz(): Promise<WpisKolejki[]>
  /** Usuwa wpisy o podanych seq (i tylko je) */
  usun(seqi: number[]): Promise<void>
  /** Zapisuje powód odrzucenia przy wpisach o podanych seq */
  oznaczBledy(bledy: Map<number, string>): Promise<void>
}

export type WynikWpisu = 'przyjety' | 'starszy' | 'odrzucony'
export interface WynikSerwera {
  wynik: WynikWpisu
  powod?: string
}

const WYNIKI: readonly string[] = ['przyjety', 'starszy', 'odrzucony']

/**
 * Wyciąga wyniki per seq z odpowiedzi `zapisz`. Wpis bez poprawnego wyniku po prostu
 * nie trafia do mapy – wywołujący traktuje go jak „brak wyniku” (wpis zostaje w kolejce).
 * Odpowiedź bez listy `wyniki` to błąd całego zapytania.
 */
export function odczytajWyniki(odp: OdpowiedzOk): Map<number, WynikSerwera> {
  if (!Array.isArray(odp.wyniki)) throw new BladApi('Odpowiedź serwera nie zawiera listy wyników.')
  const wyniki = new Map<number, WynikSerwera>()
  for (const element of odp.wyniki as unknown[]) {
    if (typeof element !== 'object' || element === null) continue
    const { seq, wynik, powod } = element as Record<string, unknown>
    if (typeof seq !== 'number' || !Number.isInteger(seq)) continue
    if (typeof wynik !== 'string' || !WYNIKI.includes(wynik)) continue
    wyniki.set(seq, { wynik: wynik as WynikWpisu, powod: typeof powod === 'string' ? powod : undefined })
  }
  return wyniki
}

export interface Podsumowanie {
  wyslano: number // ile wpisów poszło do serwera
  usunieto: number // przyjęte lub starsze – zniknęły z kolejki
  odrzucono: number // zostały w kolejce z błędem
  blad: string | null // przerwanie wysyłania; kolejka (poza już potwierdzonymi) bez zmian
}

export interface OpcjeWysylki {
  rozmiarPaczki?: number
  /** Wywoływane po każdej obsłużonej paczce (odświeżenie paska stanu) */
  poPaczce?: () => void
}

const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * Wysyła kolejkę paczkami. Pobiera migawkę kolejki na początku – wpisy dodane w trakcie
 * wysyłania (np. edycja tego samego rekordu) mają nowe seq i nie są ani usuwane, ani gubione.
 * Przy pierwszym błędzie przerywa; kolejne paczki pójdą przy następnej wysyłce.
 */
export async function wyslijKolejke(
  magazyn: MagazynKolejki,
  wyslij: (paczka: WpisDoWyslania[]) => Promise<OdpowiedzOk>,
  opcje: OpcjeWysylki = {},
): Promise<Podsumowanie> {
  const rozmiar = opcje.rozmiarPaczki ?? ROZMIAR_PACZKI
  const wynik: Podsumowanie = { wyslano: 0, usunieto: 0, odrzucono: 0, blad: null }
  try {
    const doWyslania = (await magazyn.pobierz()).filter((w) => !w.blad)
    for (let od = 0; od < doWyslania.length; od += rozmiar) {
      const paczka = doWyslania.slice(od, od + rozmiar)
      const odpowiedz = await wyslij(paczka.map(({ seq, tabela, rekord }) => ({ seq, tabela, rekord })))
      const wyniki = odczytajWyniki(odpowiedz)
      wynik.wyslano += paczka.length

      const doUsuniecia: number[] = []
      const bledy = new Map<number, string>()
      let bezWyniku = 0
      for (const wpis of paczka) {
        const w = wyniki.get(wpis.seq)
        if (!w) bezWyniku++
        else if (w.wynik === 'odrzucony') bledy.set(wpis.seq, w.powod ?? 'Serwer odrzucił wpis bez podania powodu.')
        else doUsuniecia.push(wpis.seq) // przyjety albo starszy
      }
      if (doUsuniecia.length > 0) await magazyn.usun(doUsuniecia)
      if (bledy.size > 0) await magazyn.oznaczBledy(bledy)
      wynik.usunieto += doUsuniecia.length
      wynik.odrzucono += bledy.size
      opcje.poPaczce?.()

      if (bezWyniku > 0) {
        wynik.blad = `Serwer nie zwrócił wyniku dla ${bezWyniku} wpisów – zostają w kolejce.`
        return wynik
      }
    }
  } catch (blad) {
    wynik.blad = opisBledu(blad)
  }
  return wynik
}

// --- stan do pokazania w pasku ---------------------------------------------

/** "przed chwilą", "5 min", "3 godz.", "2 dni" – wiek najstarszej niewysłanej zmiany */
export function wiekOpis(odISO: string, teraz: number): string {
  const min = Math.floor((teraz - Date.parse(odISO)) / 60_000)
  if (!(min >= 1)) return 'przed chwilą'
  if (min < 60) return `${min} min`
  if (min < 24 * 60) return `${Math.floor(min / 60)} godz.`
  return `${Math.floor(min / (24 * 60))} dni`
}

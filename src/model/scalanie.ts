// Wczytywanie pliku importu (docs/model-danych.md, rozdział 8).
import { FORMAT_IMPORTU, WERSJA_IMPORTU } from './typy.ts'
import type { PlikImportu, Rekord } from './typy.ts'

/**
 * Czy rekord z pliku ma zastąpić lokalny?
 * Tak, gdy lokalnego nie ma albo gdy `zmieniono` z pliku NIE jest starsze
 * (równe też wygrywa – ponowny import tego samego pliku nic nie psuje).
 * Dzięki temu import nie cofa zmian zrobionych później w aplikacji.
 */
export function czyNadpisac(lokalny: Pick<Rekord, 'zmieniono'> | undefined, zPliku: Pick<Rekord, 'zmieniono'>): boolean {
  if (!lokalny) return true
  return Date.parse(zPliku.zmieniono) >= Date.parse(lokalny.zmieniono)
}

/**
 * Czy rekord pobrany z arkusza ma zastąpić lokalny?
 * Tak, gdy lokalnego nie ma albo gdy `zmieniono` z arkusza jest ŚCIŚLE nowsze.
 * Przy równym czasie to ten sam rekord (nie ma po co zapisywać), a lokalna zmiana,
 * która jeszcze nie dotarła do arkusza, ma nowszy `zmieniono` i nigdy nie zostanie nadpisana.
 */
export function czyNowszy(lokalny: Pick<Rekord, 'zmieniono'> | undefined, zArkusza: Pick<Rekord, 'zmieniono'>): boolean {
  if (!lokalny) return true
  return Date.parse(zArkusza.zmieniono) > Date.parse(lokalny.zmieniono)
}

const TABELE_IMPORTU = [
  'grupy',
  'gracze',
  'grupaGracze',
  'lokalizacje',
  'gry',
  'graGracze',
  'rundyWyniki',
] as const

/** Sprawdza nagłówek i strukturę pliku; rzuca błąd z czytelnym opisem. */
export function sprawdzPlikImportu(json: unknown): PlikImportu {
  const p = json as Partial<PlikImportu> | null
  if (!p || typeof p !== 'object' || p.format !== FORMAT_IMPORTU) {
    throw new Error('To nie jest plik importu remika (brak "format": "remik-import").')
  }
  if (p.wersja !== WERSJA_IMPORTU) {
    throw new Error(`Nieznana wersja pliku importu: ${String(p.wersja)} (obsługiwana: ${WERSJA_IMPORTU}).`)
  }
  const dane = p.dane as Record<string, unknown> | undefined
  for (const tabela of TABELE_IMPORTU) {
    if (!dane || !Array.isArray(dane[tabela])) throw new Error(`Plik importu: brak tabeli "${tabela}".`)
  }
  return p as PlikImportu
}

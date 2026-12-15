// Przycisk WRÓĆ DO GRY na ekranie głównym (docs/etap-4w.md, rozdz. 3).
import type { DaneRemika } from './typy.ts'
import { widokGry } from './wpisRundy.ts'

/**
 * ID gry, którą otwiera WRÓĆ DO GRY, albo null, gdy żadna gra nie trwa (wtedy przycisk to NOWA GRA).
 * Spośród gier `w_toku` wygrywa ta z najnowszym `gra.zmieniono`, czyli ostatnio założona lub wznowiona
 * (wpisy rund nie zmieniają rekordu gry). Pomijamy gry, których ekranu nie da się otworzyć
 * (np. niepełne dane) – inaczej taka gra na zawsze zasłoniłaby przycisk NOWA GRA.
 */
export function graDoPowrotu(dane: DaneRemika): string | null {
  const wToku = dane.gry
    .filter((g) => g.status === 'w_toku' && !g.usunieto)
    .sort((a, b) => b.zmieniono.localeCompare(a.zmieniono))
  return wToku.find((g) => !('blad' in widokGry(dane, g.id)))?.id ?? null
}

/** Widoki bez paska WRÓĆ DO GRY: ekran startowy ma własny przycisk, a w grze pasek byłby zbędny. Każdy inny (też nowy) pasek ma. */
const WIDOKI_BEZ_PASKA: readonly string[] = ['start', 'gra']

/** ID gry dla paska WRÓĆ DO GRY na danym widoku albo null, gdy paska nie ma (ekran bez paska lub brak gry w toku) */
export function graDlaPaska(dane: DaneRemika | null, widok: string): string | null {
  if (!dane || WIDOKI_BEZ_PASKA.includes(widok)) return null
  return graDoPowrotu(dane)
}

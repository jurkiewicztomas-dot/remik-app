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

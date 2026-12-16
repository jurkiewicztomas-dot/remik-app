// Czas gry i czas rundy (etap 4i; definicje: CLAUDE.md, rozdział „Czas gry i czas rundy”).
// Czysta logika – czasy nigdy nie są zapisywane w bazie, tylko liczone z `utworzono` i `zakonczono`.

export const MINUTA_MS = 60_000

/** Zapis rundy: wiersz wyniku (wystarczą numer rundy i `utworzono`) */
export interface ZapisRundy {
  nrRundy: number
  utworzono: string
}

export interface WejscieCzasow {
  /** `gry.utworzono` */
  utworzono: string
  /** `gry.zakonczono` (brak pola = null) */
  zakonczono?: string | null
  /** Czas gry liczymy tylko dla gry zakończonej; czasy rund także dla gry w toku */
  zakonczona: boolean
  /** Czy znamy kolejność przy stole; bez niej (gra z importu) nie ma żadnych czasów */
  kolejnoscZnana: boolean
  /** Wiersze wyników nieusuniętych rund (może być kilka wierszy na rundę) */
  zapisy: ZapisRundy[]
}

export interface CzasyGry {
  /** Zakończenie − utworzenie gry; null = brak danych */
  gra: number | null
  /** nr rundy → czas rundy w ms; null = brak danych */
  rundy: Map<number, number | null>
}

const czas = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN)

/** Zapis rundy = najwcześniejsze `utworzono` z jej wierszy (nr → ms). Niepoprawne daty są pomijane. */
export function zapisyRund(zapisy: ZapisRundy[]): Map<number, number> {
  const wynik = new Map<number, number>()
  for (const z of zapisy) {
    const t = czas(z.utworzono)
    if (Number.isNaN(t)) continue
    const dotychczas = wynik.get(z.nrRundy)
    if (dotychczas === undefined || t < dotychczas) wynik.set(z.nrRundy, t)
  }
  return wynik
}

/** Różnica; brak któregoś z czasów albo wynik ujemny = null (zero jest poprawne: „< 1 min”) */
function roznica(od: number | undefined, doo: number | undefined): number | null {
  if (od === undefined || doo === undefined || Number.isNaN(od) || Number.isNaN(doo)) return null
  return doo - od >= 0 ? doo - od : null
}

/**
 * Czas gry i czasy rund.
 * - czas gry = zakonczono − utworzono (tylko gra zakończona);
 * - runda 1 = zapis rundy 1 − utworzono gry; runda n ≥ 2 = zapis rundy n − zapis rundy n−1
 *   (brak zapisu poprzedniej rundy = brak czasu);
 * - gra bez znanej kolejności przy stole (import): wszystko null;
 * - czas ujemny albo zakończenie wcześniejsze niż zapis którejkolwiek rundy (np. stary klient zostawił
 *   stare `zakonczono`) = null, bez błędu.
 */
export function czasyGry(w: WejscieCzasow): CzasyGry {
  const zapisy = zapisyRund(w.zapisy)
  const rundy = new Map<number, number | null>()
  if (!w.kolejnoscZnana) {
    for (const nr of zapisy.keys()) rundy.set(nr, null)
    return { gra: null, rundy }
  }
  const start = czas(w.utworzono)
  for (const [nr, t] of [...zapisy].sort(([a], [b]) => a - b)) {
    rundy.set(nr, nr === 1 ? roznica(start, t) : roznica(zapisy.get(nr - 1), t))
  }
  const koniec = czas(w.zakonczono)
  const ostatniZapis = Math.max(-Infinity, ...zapisy.values())
  const gra = w.zakonczona && !(koniec < ostatniZapis) ? roznica(start, koniec) : null
  return { gra, rundy }
}

/**
 * „1 h 24 min”, „2 h”, „7 min”, „< 1 min”; brak danych (null, NaN, ujemny) = „—”.
 * Minuty zaokrąglamy w dół do pełnych, więc „< 1 min” oznacza poniżej 60 s.
 */
export function formatCzasu(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—'
  const minuty = Math.floor(ms / MINUTA_MS)
  if (minuty < 1) return '< 1 min'
  if (minuty < 60) return `${minuty} min`
  const godziny = Math.floor(minuty / 60)
  const reszta = minuty % 60
  return reszta === 0 ? `${godziny} h` : `${godziny} h ${reszta} min`
}

// Stopka ekranu głównego: wersja i krótki stan synchronizacji (docs/etap-4w.md, rozdz. 3).
// Pełne informacje i przyciski synchronizacji są w Ustawieniach.
import type { StanSynchronizacji } from './synchronizacja.ts'

export interface StanStopki {
  tekst: string
  /** true = wymaga uwagi: jasnoczerwony napis w pigułce z białą ramką */
  alarm: boolean
}

type Potrzebne = Pick<
  StanSynchronizacji,
  'pobieranie' | 'skonfigurowano' | 'bledow' | 'czeka' | 'ostatniBlad' | 'bladPobierania'
>

/** 1 błąd, 2 błędy, 5 błędów, 12 błędów, 22 błędy */
function liczbaBledow(n: number): string {
  if (n === 1) return '1 błąd'
  const kilka = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
  return `${n} ${kilka ? 'błędy' : 'błędów'}`
}

/** Kolejność warunków = pierwszeństwo: pokazujemy tylko jeden stan, najważniejszy */
export function stanStopki(s: Potrzebne): StanStopki {
  if (s.pobieranie) return { tekst: 'pobieram…', alarm: false }
  if (!s.skonfigurowano) return { tekst: 'nie połączono', alarm: true }
  if (s.bledow > 0) return { tekst: liczbaBledow(s.bledow), alarm: true }
  if (s.czeka > 0) return { tekst: `${s.czeka} w kolejce`, alarm: true }
  if (s.ostatniBlad !== null || s.bladPobierania !== null) return { tekst: 'błąd synchronizacji', alarm: true }
  return { tekst: 'zsynchronizowano', alarm: false }
}

/** „v0.10.2 · 07.12.2026” – wersja z package.json i data builda (lokalna) */
export function opisWersji(wersja: string, dataBuilda: string): string {
  const data = new Date(dataBuilda).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `v${wersja} · ${data}`
}

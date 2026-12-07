// Forma z ostatnich N gier zbioru (docs/statystyki.md, rozdz. 3). Okno jest wspólne dla wszystkich graczy:
// to N ostatnich gier zbioru, a nie N ostatnich gier każdego gracza.
import { porownajChronologicznie, pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk, LokataWGrze } from './zbiorGier.ts'

export const OKNO_FORMY = 3
/** Trend porównuje tyle ostatnich gier gracza ze wszystkimi jego grami */
export const OKNO_TRENDU = 5
/** Poniżej tylu gier trendu nie ma: poza oknem muszą zostać co najmniej 3 gry */
export const MIN_GIER_TRENDU = OKNO_TRENDU + 3

/** Średnia pozycja ma sens od tylu gier z pozycją */
const MIN_GIER_DO_SREDNIEJ = 2

export interface FormaGracza {
  graczId: string
  /** Po jednej na grę okna, od najstarszej; null = bez rund w tej grze */
  pozycje: (LokataWGrze | null)[]
  /** Rundy wygrane (super win + win) w oknie */
  wygraneRundy: number
  /** Rozbicie wygranych: superWin + win = wygraneRundy */
  superWin: number
  win: number
  /** Suma punktów w oknie */
  suma: number
  /** Gry okna, w których ma pozycję */
  gier: number
  /** null, gdy ma mniej niż 2 gry z pozycją */
  sredniaPozycja: number | null
}

export interface Forma {
  /** Gry okna od najstarszej (gdy zbiór ma mniej niż N gier – wszystkie) */
  gry: { graId: string; data: string }[]
  /** Każdy gracz zbioru, także nieobecny w oknie */
  gracze: Map<string, FormaGracza>
}

export interface Trend {
  /** Średnia pozycja z ostatnich `OKNO_TRENDU` gier gracza */
  ostatnie: number
  /** Średnia pozycja ze wszystkich jego gier (także tych ostatnich) */
  ogolem: number
  /** Mniejsza pozycja = lepiej */
  kierunek: 'lepiej' | 'gorzej' | 'bez_zmian'
}

const sredniaZ = (liczby: number[]) => liczby.reduce((s, x) => s + x, 0) / liczby.length

/** `pozycje`: lokaty gracza w grach, w których ma rundy, chronologicznie; null przy zbyt małej liczbie gier */
export function policzTrend(pozycje: number[]): Trend | null {
  if (pozycje.length < MIN_GIER_TRENDU) return null
  const ostatnie = sredniaZ(pozycje.slice(-OKNO_TRENDU))
  const ogolem = sredniaZ(pozycje)
  const kierunek = ostatnie < ogolem ? 'lepiej' : ostatnie > ogolem ? 'gorzej' : 'bez_zmian'
  return { ostatnie, ogolem, kierunek }
}

export function policzForme(gry: GraDoStatystyk[], n: number = OKNO_FORMY): Forma {
  const chronologicznie = [...gry].sort(porownajChronologicznie)
  const okno = chronologicznie.slice(Math.max(0, chronologicznie.length - n))

  const forma = (graczId: string): FormaGracza => {
    const pozycje = okno.map((g) => pozycjaWGrze(g, graczId))
    const zajete = pozycje.flatMap((p) => (p ? [p.pozycja] : []))
    let superWin = 0
    let win = 0
    let suma = 0
    for (const gra of okno) {
      for (const runda of gra.rundy) {
        const w = runda.wyniki.get(graczId)
        if (!w) continue
        suma += w.punkty
        if (w.status === 'super_win') superWin++
        if (w.status === 'win') win++
      }
    }
    return {
      graczId,
      pozycje,
      wygraneRundy: superWin + win,
      superWin,
      win,
      suma,
      gier: zajete.length,
      sredniaPozycja:
        zajete.length >= MIN_GIER_DO_SREDNIEJ ? zajete.reduce((s, p) => s + p, 0) / zajete.length : null,
    }
  }

  const wszyscy = new Set(chronologicznie.flatMap((g) => g.gracze))
  return {
    gry: okno.map((g) => ({ graId: g.id, data: g.data })),
    gracze: new Map([...wszyscy].map((id) => [id, forma(id)])),
  }
}

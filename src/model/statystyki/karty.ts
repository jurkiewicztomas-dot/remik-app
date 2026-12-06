// Karty graczy na ekranie „Statystyki” (docs/statystyki.md, rozdział 4): wynik silnika → gotowe teksty.
// Silnik liczy (jak formuły w Excelu), ten plik formatuje (jak format komórek), ekran tylko wyświetla.
import type { DaneRemika, StatusRundy } from '../typy.ts'
import { STATUSY } from './silnik.ts'
import type { NajwyzszyWynik, Statystyki, StatystykiGracza } from './silnik.ts'

/** Pokazywane zamiast wartości, której nie ma z czego policzyć */
export const BRAK = '—'

const NAZWY: Record<StatusRundy, string> = {
  super_win: 'Super win',
  win: 'Win',
  wyjscie: 'Wyjście',
  bez_wyjscia: 'Bez wyjścia',
}

/** Liczba całkowita z minusem „−” */
export const liczbaPL = (n: number): string => (n < 0 ? `−${-n}` : String(n))

/** Średnia z jednym miejscem po przecinku; null → „—” */
export function sredniaPL(n: number | null): string {
  if (n === null) return BRAK
  const dziesiate = Math.round(Math.abs(n) * 10)
  const znak = n < 0 && dziesiate > 0 ? '−' : ''
  return `${znak}${Math.floor(dziesiate / 10)},${dziesiate % 10}`
}

/** 333 (dziesiąte procenta) → „33,3%” */
const procentPL = (dziesiate: number | null): string =>
  dziesiate === null ? BRAK : `${Math.floor(dziesiate / 10)},${dziesiate % 10}%`

/**
 * Udziały w dziesiątych procenta, które razem dają dokładnie 1000 (czyli 100,0%).
 * Metoda największych reszt: każdy udział w dół, a brakujące dziesiąte dostają te z największą resztą.
 * Zwykłe zaokrąglanie dałoby np. 33,3 + 33,3 + 33,3 = 99,9. Gdy suma liczb to 0 → same null.
 */
export function dziesiateProcenta(liczby: number[]): (number | null)[] {
  const razem = liczby.reduce((s, n) => s + n, 0)
  if (razem === 0) return liczby.map(() => null)
  const wynik = liczby.map((n) => Math.floor((n * 1000) / razem))
  const brakuje = 1000 - wynik.reduce((s, n) => s + n, 0)
  // Reszty z dzielenia na liczbach całkowitych (bez błędów ułamków); remis → wcześniejsza pozycja
  liczby
    .map((n, i) => ({ i, reszta: (n * 1000) % razem }))
    .sort((a, b) => b.reszta - a.reszta || a.i - b.i)
    .slice(0, brakuje)
    .forEach(({ i }) => wynik[i]++)
  return wynik
}

export interface Rekordowy {
  punkty: string
  /** „01.03.2024 · Miejsce X”; null, gdy gracz nie ma takiego wyniku */
  kiedyGdzie: string | null
}

export interface KartaGracza {
  graczId: string
  imie: string
  miejsce: number
  suma: string
  gier: number
  rund: number
  sredniaNaRunde: string
  maxRunda: Rekordowy
  maxGra: Rekordowy
  sposoby: { status: StatusRundy; nazwa: string; liczba: number; procent: string }[]
  wygrana: { liczba: number; procent: string }
  sredniaWyjscie: string
  sredniaBezWyjscia: string
  /** `razy` = „losował / wylosował”; obie wartości „—”, gdy brak rund z informacją o Jokerze */
  joker: { razy: string; procent: string }
}

/** Karty w kolejności rankingu; przy remisie miejsc – alfabetycznie po imieniu */
export function kartyGraczy(
  statystyki: Statystyki,
  slowniki: Pick<DaneRemika, 'gracze' | 'lokalizacje'>,
): KartaGracza[] {
  const imiona = new Map(slowniki.gracze.map((g) => [g.id, g.imie]))
  const miejscaGier = new Map(slowniki.lokalizacje.map((l) => [l.id, l.nazwa]))

  const rekordowy = (w: NajwyzszyWynik | null): Rekordowy => {
    if (!w) return { punkty: BRAK, kiedyGdzie: null }
    const data = w.data.split('-').reverse().join('.')
    const gdzie = (w.lokalizacjaId && miejscaGier.get(w.lokalizacjaId)) || BRAK
    return { punkty: liczbaPL(w.punkty), kiedyGdzie: `${data} · ${gdzie}` }
  }

  const karta = (g: StatystykiGracza): KartaGracza => {
    const procenty = dziesiateProcenta(STATUSY.map((st) => g.sposoby[st].liczba))
    const procent = (st: StatusRundy) => procenty[STATUSY.indexOf(st)]
    // Wygrana = suma pokazanych procentów super win i win, żeby liczby na karcie się zgadzały
    const wygrana = g.rund > 0 ? procent('super_win')! + procent('win')! : null
    const { losowal, wylosowal } = g.joker
    return {
      graczId: g.graczId,
      imie: imiona.get(g.graczId) ?? '?',
      miejsce: g.miejsce,
      suma: liczbaPL(g.suma),
      gier: g.gier,
      rund: g.rund,
      sredniaNaRunde: sredniaPL(g.sredniaNaRunde),
      maxRunda: rekordowy(g.maxRunda),
      maxGra: rekordowy(g.maxGra),
      sposoby: STATUSY.map((st) => ({
        status: st,
        nazwa: NAZWY[st],
        liczba: g.sposoby[st].liczba,
        procent: procentPL(procent(st)),
      })),
      wygrana: { liczba: g.wygrana.liczba, procent: procentPL(wygrana) },
      sredniaWyjscie: sredniaPL(g.srednia.wyjscie),
      sredniaBezWyjscia: sredniaPL(g.srednia.bezWyjscia),
      joker:
        losowal === 0
          ? { razy: BRAK, procent: BRAK }
          : { razy: `${losowal} / ${wylosowal}`, procent: procentPL(Math.round((wylosowal * 1000) / losowal)) },
    }
  }

  return statystyki.gracze.map(karta).sort((a, b) => a.miejsce - b.miejsce || a.imie.localeCompare(b.imie, 'pl'))
}

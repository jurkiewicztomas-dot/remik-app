// Karty graczy na ekranie „Wyniki” (docs/statystyki.md, rozdział 4): wynik silnika → gotowe teksty.
// Z tych samych tekstów korzysta tabela porównawcza (tabela.ts), więc liczby w obu miejscach są identyczne.
// Silnik liczy (jak formuły w Excelu), ten plik formatuje (jak format komórek), ekran tylko wyświetla.
import type { DaneRemika, StatusRundy } from '../typy.ts'
import { PASSY, porownajWRankingu, POZYCJE, STATUSY } from './silnik.ts'
import type {
  NajwyzszyWynik,
  Passa,
  PozycjaWGrach,
  RekordGry,
  RodzajPassy,
  RodzajPozycji,
  Statystyki,
  StatystykiGracza,
} from './silnik.ts'

/** Pokazywane zamiast wartości, której nie ma z czego policzyć */
export const BRAK = '—'

const NAZWY: Record<StatusRundy, string> = {
  super_win: 'Super win',
  win: 'Win',
  wyjscie: 'Wyjście',
  bez_wyjscia: 'Bez wyjścia',
}

/** „2024-03-01” → „01.03.2024” */
export const dataPL = (data: string): string => data.split('-').reverse().join('.')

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
export const procentPL = (dziesiate: number | null): string =>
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
  /** „01.03.2024”; null, gdy gracz nie ma takiego wyniku */
  data: string | null
  /** Nazwa miejsca rozgrywek albo „—”; null, gdy gracz nie ma takiego wyniku */
  miejsce: string | null
  /** Liczba rund gry – tylko w rekordzie gry */
  rundGry: number | null
}

export interface PozycjaNaKarcie {
  liczba: number
  /** Udział w grach gracza; „—”, gdy gracz nie ma rund */
  procent: string
  /** Gry na tej pozycji, od najnowszej */
  gry: { graId: string; data: string; miejsce: string; pozycja: number }[]
}

export interface PassaNaKarcie {
  dlugosc: string
  /** „01.03.2024”; `od` i `do` równe, gdy passa zmieściła się w jednym dniu */
  od: string
  do: string
  /** „01.03.2024 – 05.04.2024” albo jedna data */
  okres: string
}

export interface KartaGracza {
  graczId: string
  imie: string
  /** Pozycja w rankingu; null poniżej progu */
  pozycja: number | null
  porownywalny: boolean
  suma: string
  gier: number
  rund: number
  sredniaNaRunde: string
  maxRunda: Rekordowy
  maxGra: Rekordowy
  minGra: Rekordowy
  sposoby: { status: StatusRundy; nazwa: string; liczba: number; procent: string }[]
  wygrana: { liczba: number; procent: string }
  sredniaWyjscie: string
  sredniaBezWyjscia: string
  pozycje: Record<RodzajPozycji, PozycjaNaKarcie>
  /** null, gdy gracz nie miał ani jednej takiej rundy / gry */
  passy: Record<RodzajPassy, PassaNaKarcie | null>
  /** `razy` = „losował / wylosował”; wszystko „—”, gdy brak rund z informacją o Jokerze */
  joker: { razy: string; losowal: string; wylosowal: string; procent: string }
}

/** „1. Gracz A”; poniżej progu „— Gracz A” */
export const nazwaZPozycja = (k: KartaGracza): string => `${k.pozycja === null ? BRAK : `${k.pozycja}.`} ${k.imie}`

/** Karty w kolejności rankingu (poniżej progu na końcu); przy remisie – alfabetycznie po imieniu */
export function kartyGraczy(
  statystyki: Statystyki,
  slowniki: Pick<DaneRemika, 'gracze' | 'lokalizacje'>,
): KartaGracza[] {
  const imiona = new Map(slowniki.gracze.map((g) => [g.id, g.imie]))
  const nazwyMiejsc = new Map(slowniki.lokalizacje.map((l) => [l.id, l.nazwa]))

  const miejsceGry = (lokalizacjaId: string | null) => (lokalizacjaId && nazwyMiejsc.get(lokalizacjaId)) || BRAK
  const naPozycji = (p: PozycjaWGrach): PozycjaNaKarcie => ({
    liczba: p.liczba,
    procent: procentPL(p.udzial === null ? null : Math.round(p.udzial * 1000)),
    gry: p.gry.map((g) => ({
      graId: g.graId,
      data: dataPL(g.data),
      miejsce: miejsceGry(g.lokalizacjaId),
      pozycja: g.pozycja,
    })),
  })

  const passa = (p: Passa | null): PassaNaKarcie | null => {
    if (!p) return null
    const [od, koniec] = [dataPL(p.od), dataPL(p.do)]
    return { dlugosc: String(p.dlugosc), od, do: koniec, okres: od === koniec ? od : `${od} – ${koniec}` }
  }

  const rekordowy = (w: NajwyzszyWynik | RekordGry | null): Rekordowy => {
    if (!w) return { punkty: BRAK, data: null, miejsce: null, rundGry: null }
    return {
      punkty: liczbaPL(w.punkty),
      data: dataPL(w.data),
      miejsce: miejsceGry(w.lokalizacjaId),
      rundGry: 'rundGry' in w ? w.rundGry : null,
    }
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
      pozycja: g.pozycja,
      porownywalny: g.porownywalny,
      suma: liczbaPL(g.suma),
      gier: g.gier,
      rund: g.rund,
      sredniaNaRunde: sredniaPL(g.sredniaNaRunde),
      maxRunda: rekordowy(g.maxRunda),
      maxGra: rekordowy(g.maxGra),
      minGra: rekordowy(g.minGra),
      sposoby: STATUSY.map((st) => ({
        status: st,
        nazwa: NAZWY[st],
        liczba: g.sposoby[st].liczba,
        procent: procentPL(procent(st)),
      })),
      wygrana: { liczba: g.wygrana.liczba, procent: procentPL(wygrana) },
      sredniaWyjscie: sredniaPL(g.srednia.wyjscie),
      sredniaBezWyjscia: sredniaPL(g.srednia.bezWyjscia),
      pozycje: Object.fromEntries(POZYCJE.map((p) => [p, naPozycji(g.pozycje[p])])) as Record<
        RodzajPozycji,
        PozycjaNaKarcie
      >,
      passy: Object.fromEntries(PASSY.map((p) => [p, passa(g.passy[p])])) as Record<
        RodzajPassy,
        PassaNaKarcie | null
      >,
      joker:
        losowal === 0
          ? { razy: BRAK, losowal: BRAK, wylosowal: BRAK, procent: BRAK }
          : {
              razy: `${losowal} / ${wylosowal}`,
              losowal: String(losowal),
              wylosowal: String(wylosowal),
              procent: procentPL(Math.round((wylosowal * 1000) / losowal)),
            },
    }
  }

  const imie = (g: StatystykiGracza) => imiona.get(g.graczId) ?? '?'
  return [...statystyki.gracze]
    .sort((a, b) => porownajWRankingu(a, b) || imie(a).localeCompare(imie(b), 'pl'))
    .map(karta)
}

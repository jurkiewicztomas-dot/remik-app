// Zakładka OGÓLNE (docs/wyniki.md, rozdz. 5): rekordy oraz „najwięcej / najmniej”. Nic nie liczy od nowa –
// wartości bierze z silnika, teksty z kart (karty.ts), a to, kto się porównuje, z opisów (opisy.ts).
import type { DaneRemika } from '../typy.ts'
import { kartyGraczy } from './karty.ts'
import type { KartaGracza } from './karty.ts'
import { OPISY, porownywane } from './opisy.ts'
import type { KluczStatystyki, Wyroznienie } from './opisy.ts'
import type { RodzajPassy, Statystyki, StatystykiGracza } from './silnik.ts'

/** Tyle imion pokazujemy przy remisie; reszta to „+N” */
const LIMIT = 3

/** Lista skrócona do `LIMIT` pozycji i liczba tych, które się nie zmieściły */
export interface Skrocona<T> {
  lista: T[]
  reszta: number
}

const skroc = <T>(wszystkie: T[]): Skrocona<T> => ({
  lista: wszystkie.slice(0, LIMIT),
  reszta: Math.max(0, wszystkie.length - LIMIT),
})

export interface PosiadaczRekordu {
  graczId: string
  imie: string
  data: string
  miejsce: string
  /** Liczba rund gry – tylko w rekordach gry */
  rundGry: number | null
}

export interface RekordOgolny {
  klucz: 'max_runda' | 'max_gra' | 'min_gra'
  tytul: string
  /** „—”, gdy w zbiorze nie ma żadnej rundy */
  punkty: string
  /** Każdy gracz raz (ze swoim najnowszym takim wynikiem), od najnowszego */
  posiadacze: Skrocona<PosiadaczRekordu>
}

export interface PozycjaSkrajna {
  graczId: string
  imie: string
  /** Procent albo średnia */
  tekst: string
  /** Mała liczba obok: rundy danym sposobem, w Jokerze „wylosował / losował” */
  liczba?: string
}

export interface Strona extends Skrocona<PozycjaSkrajna> {
  /** Kolor wynikający z kierunku statystyki; brak przy neutralnych i gdy nie ma różnicy */
  wyroznienie?: Wyroznienie
}

export interface WierszSkrajnosci {
  klucz: KluczStatystyki
  etykieta: string
  /** null, gdy żaden porównywalny gracz nie ma danych */
  najwiecej: Strona | null
  najmniej: Strona | null
}

export interface PosiadaczPassy {
  graczId: string
  imie: string
  /** „01.03.2024 – 05.04.2024” albo jedna data */
  okres: string
}

export interface RekordPassy {
  klucz: RodzajPassy
  tytul: string
  /** „—”, gdy nikt nie miał takiej passy */
  dlugosc: string
  /** Wszyscy z tą długością, każdy raz (ze swoją najnowszą passą), od najnowszej */
  posiadacze: Skrocona<PosiadaczPassy>
}

export interface Ogolne {
  rekordy: RekordOgolny[]
  passy: RekordPassy[]
  skrajnosci: WierszSkrajnosci[]
}

const REKORDY = [
  { klucz: 'max_runda', pole: 'maxRunda', tytul: 'Najwięcej punktów w jednej rundzie', najlepszy: Math.max },
  { klucz: 'max_gra', pole: 'maxGra', tytul: 'Najwięcej punktów w jednej grze', najlepszy: Math.max },
  { klucz: 'min_gra', pole: 'minGra', tytul: 'Najmniej punktów w jednej grze', najlepszy: Math.min },
] as const

const TYTULY_PASS: [RodzajPassy, string][] = [
  ['wygrane', 'Wygrane rundy'],
  ['wyjscie', 'Rundy z wyjściem'],
  ['bez_wyjscia', 'Rundy bez wyjścia'],
  ['pierwsza', 'Gry na 1. pozycji'],
  ['druga', 'Gry na 2. pozycji'],
  ['trzecia', 'Gry na 3. pozycji'],
  ['ostatnia', 'Gry na ostatniej pozycji'],
]

/** Wiersze „najwięcej / najmniej” w kolejności wyświetlania */
const SKRAJNOSCI: KluczStatystyki[] = [
  'wygrane',
  'super_win',
  'win',
  'bez_wyjscia',
  'srednia_bez_wyjscia',
  'wyjscie',
  'srednia_wyjscie',
  'joker_procent',
]

function tresc(k: KartaGracza, s: StatystykiGracza, klucz: KluczStatystyki): Pick<PozycjaSkrajna, 'tekst' | 'liczba'> {
  if (klucz === 'wygrane') return { tekst: k.wygrana.procent, liczba: String(k.wygrana.liczba) }
  if (klucz === 'srednia_wyjscie') return { tekst: k.sredniaWyjscie }
  if (klucz === 'srednia_bez_wyjscia') return { tekst: k.sredniaBezWyjscia }
  if (klucz === 'joker_procent') return { tekst: k.joker.procent, liczba: `${s.joker.wylosowal} / ${s.joker.losowal}` }
  const sposob = k.sposoby.find((x) => x.status === klucz)!
  return { tekst: sposob.procent, liczba: String(sposob.liczba) }
}

export function zestawienieOgolne(
  statystyki: Statystyki,
  slowniki: Pick<DaneRemika, 'gracze' | 'lokalizacje'>,
): Ogolne {
  const karty = new Map(kartyGraczy(statystyki, slowniki).map((k) => [k.graczId, k]))
  const gracze = new Map(statystyki.gracze.map((g) => [g.graczId, g]))
  const poImieniu = (a: { imie: string }, b: { imie: string }) => a.imie.localeCompare(b.imie, 'pl')

  // Rekordy bez progu porównań: liczy się każdy, kto ma choć jedną rundę
  const rekordy = REKORDY.map(({ klucz, pole, tytul, najlepszy }): RekordOgolny => {
    const wyniki = statystyki.gracze.flatMap((g) => {
      const w = g[pole]
      return w ? [{ graczId: g.graczId, punkty: w.punkty, dzien: w.data }] : []
    })
    const rekord = najlepszy(...wyniki.map((w) => w.punkty))
    const posiadacze = wyniki
      .filter((w) => w.punkty === rekord)
      .sort((a, b) => b.dzien.localeCompare(a.dzien) || poImieniu(karty.get(a.graczId)!, karty.get(b.graczId)!))
      .map(({ graczId }): PosiadaczRekordu => {
        const k = karty.get(graczId)!
        const r = k[pole]
        return { graczId, imie: k.imie, data: r.data!, miejsce: r.miejsce!, rundGry: r.rundGry }
      })
    return {
      klucz,
      tytul,
      punkty: posiadacze.length ? karty.get(posiadacze[0].graczId)![pole].punkty : '—',
      posiadacze: skroc(posiadacze),
    }
  })

  // Passy, tak jak rekordy, bez progu porównań
  const passy = TYTULY_PASS.map(([klucz, tytul]): RekordPassy => {
    const wyniki = statystyki.gracze.flatMap((g) => {
      const p = g.passy[klucz]
      return p ? [{ graczId: g.graczId, ...p }] : []
    })
    const najdluzsza = Math.max(...wyniki.map((w) => w.dlugosc))
    const posiadacze = wyniki
      .filter((w) => w.dlugosc === najdluzsza)
      .sort((a, b) => b.do.localeCompare(a.do) || poImieniu(karty.get(a.graczId)!, karty.get(b.graczId)!))
      .map(({ graczId }): PosiadaczPassy => {
        const k = karty.get(graczId)!
        return { graczId, imie: k.imie, okres: k.passy[klucz]!.okres }
      })
    return { klucz, tytul, dlugosc: posiadacze.length ? String(najdluzsza) : '—', posiadacze: skroc(posiadacze) }
  })

  const skrajnosci = SKRAJNOSCI.map((klucz): WierszSkrajnosci => {
    const opis = OPISY.find((o) => o.klucz === klucz)!
    const wartosci = porownywane(statystyki.gracze, opis)
    const etykieta = klucz === 'joker_procent' ? 'Joker (% wylosowań)' : opis.etykieta
    if (wartosci.length === 0) return { klucz, etykieta, najwiecej: null, najmniej: null }

    const liczby = wartosci.map((w) => w.wartosc)
    const max = Math.max(...liczby)
    const min = Math.min(...liczby)
    // Jak w tabeli: kolor tylko, gdy jest co porównać (różne wartości) i statystyka ma kierunek
    const kolor = min !== max && opis.kierunek !== 'neutralny'
    const strona = (skrajna: number, lepsza: boolean): Strona => ({
      ...skroc(
        wartosci
          .filter((w) => w.wartosc === skrajna)
          .map((w) => {
            const k = karty.get(w.graczId)!
            return { graczId: w.graczId, imie: k.imie, ...tresc(k, gracze.get(w.graczId)!, klucz) }
          })
          .sort(poImieniu),
      ),
      ...(kolor && { wyroznienie: lepsza ? 'najlepszy' : 'najgorszy' }),
    })
    const wiecejLepiej = opis.kierunek === 'wiecej_lepiej'
    return { klucz, etykieta, najwiecej: strona(max, wiecejLepiej), najmniej: strona(min, !wiecejLepiej) }
  })

  return { rekordy, passy, skrajnosci }
}

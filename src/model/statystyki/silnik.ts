// Silnik statystyk (docs/statystyki.md, rozdział 3): jedna czysta funkcja, która dostaje zbiór gier
// (już po filtrze – zbiorGier.ts) i zwraca komplet statystyk graczy. Widoki „Globalne”, „GRACZ”
// i „MIEJSCE” różnią się TYLKO zbiorem gier, który tu trafia.
import { miejsca } from '../obliczenia.ts'
import { czyWygrana } from '../reguly.ts'
import type { StatusRundy } from '../typy.ts'
import { losujacyRundy } from '../wpisRundy.ts'
import { comebacki } from './comeback.ts'
import type { Comeback } from './comeback.ts'
import { policzForme, policzTrend } from './forma.ts'
import type { FormaGracza, Trend } from './forma.ts'
import { pojedynki } from './pojedynki.ts'
import type { Bilans } from './pojedynki.ts'
import { rekordyGier } from './rekordyGier.ts'
import type { RekordyGier } from './rekordyGier.ts'
import { gdyRozdawal, nieRozdawal } from './rozdawanie.ts'
import type { GdyRozdawal } from './rozdawanie.ts'
import { porownajChronologicznie, pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

export const STATUSY: StatusRundy[] = ['super_win', 'win', 'wyjscie', 'bez_wyjscia']

/** Liczba i udział (0–1) w rundach gracza; udział null, gdy gracz nie ma rund */
export interface Udzial {
  liczba: number
  udzial: number | null
}

/** Najwyższy wynik z miejscem w czasie: gdzie i kiedy padł */
export interface NajwyzszyWynik {
  punkty: number
  graId: string
  data: string
  lokalizacjaId: string | null
}

export interface RekordGry extends NajwyzszyWynik {
  /** Liczba rund tej gry */
  rundGry: number
}

export const POZYCJE = ['pierwsza', 'druga', 'trzecia', 'ostatnia'] as const
export type RodzajPozycji = (typeof POZYCJE)[number]

/** Gra, w której gracz zajął daną pozycję */
export interface GraNaPozycji {
  graId: string
  data: string
  lokalizacjaId: string | null
  /** Lokata w tej grze (w „ostatniej” różna zależnie od liczby graczy) */
  pozycja: number
}

/** Gry na danej pozycji (od najnowszej) i ich udział w grach gracza; udział null, gdy gracz nie ma rund */
export interface PozycjaWGrach extends Udzial {
  gry: GraNaPozycji[]
}

/** Passy rund (wg sposobu zakończenia) i passy gier (wg pozycji) – ciekawostki 1–7 */
export const PASSY = ['wygrane', 'wyjscie', 'bez_wyjscia', ...POZYCJE] as const
export type RodzajPassy = (typeof PASSY)[number]

export interface Passa {
  /** Liczba rund albo gier z rzędu */
  dlugosc: number
  /** Data gry, w której passa się zaczęła */
  od: string
  /** Data gry, w której passa się skończyła (albo trwa) */
  do: string
}

export interface StatystykiGracza {
  graczId: string
  /** Rozegrane gry: gry zbioru, w których gracz jest w składzie */
  gier: number
  /** Rozegrane rundy: jego wyniki rund */
  rund: number
  /** Suma punktów ze wszystkich jego rund */
  suma: number
  /** Pozycja w rankingu: średnia na rundę rosnąco, remis „1, 1, 3, 4”; null poniżej progu */
  pozycja: number | null
  /** Ma co najmniej 20% rund najaktywniejszego gracza zbioru (i choć jedną) */
  porownywalny: boolean
  /** To samo dla Jokera, liczone od liczby losowań */
  porownywalnyJoker: boolean
  /** suma / rund; null bez rund */
  sredniaNaRunde: number | null
  /** Sposoby zakończenia rundy – cztery udziały sumują się do 100% */
  sposoby: Record<StatusRundy, Udzial>
  /** Wygrana runda = super win + win (poza sumą 100%) */
  wygrana: Udzial
  /** Średnia punktów w rundach o danym statusie; null, gdy takich rund nie było */
  srednia: { wyjscie: number | null; bezWyjscia: number | null }
  /** Najwyższy wynik w jednej rundzie (remis: najnowszy) */
  maxRunda: NajwyzszyWynik | null
  /** Najwyższa suma w jednej grze, tylko gry, w których gracz ma rundy (remis: najnowsza) */
  maxGra: RekordGry | null
  /** Najniższa suma w jednej grze, na tych samych zasadach co `maxGra` */
  minGra: RekordGry | null
  /**
   * Pozycje w grach: 1., 2., 3. i ostatnia (docs/statystyki.md, rozdz. 3). Ta sama gra może być
   * jednocześnie 2. albo 3. i ostatnią. Udział liczony od `gier`.
   */
  pozycje: Record<RodzajPozycji, PozycjaWGrach>
  /**
   * Najdłuższe passy (docs/statystyki.md, rozdz. 5): kolejne rundy albo gry GRACZA, także przez granice gier.
   * Gra bez niego passy nie przerywa. Remis długości → najnowsza. null, gdy nie było ani razu.
   */
  passy: Record<RodzajPassy, Passa | null>
  /**
   * Joker przed rozdaniem: ile razy gracz losował (był przed rozdającym w rundzie ze znanym `joker`)
   * i ile razy wylosował Jokera; udział = wylosował / losował
   */
  joker: { losowal: number; wylosowal: number; udzial: number | null }
  /** Średnia lokata w grach, w których ma rundy; null bez takich gier */
  sredniaPozycja: number | null
  /** Forma z ostatnich 3 gier zbioru (forma.ts) – okno wspólne dla wszystkich */
  forma: FormaGracza
  /** Ostatnie 5 gier wobec wszystkich; null poniżej 8 gier (forma.ts) */
  trend: Trend | null
  /** Odchylenie standardowe punktów w rundzie (mniej = równiejsza gra); null poniżej 2 rund */
  regularnosc: number | null
  /** Ile gier wygrał, będąc ostatnim po połowie (comeback.ts) */
  comebacki: number
  /** Kto wygrywał i kto miał najwięcej punktów, gdy ten gracz rozdawał (rozdawanie.ts) */
  gdyRozdawal: GdyRozdawal
  /** Bilans z każdym, z kim miał wspólną grę (pojedynki.ts) */
  rywale: Bilans[]
}

export interface Statystyki {
  /** Liczba gier w zbiorze */
  gier: number
  /** Liczba rund w zbiorze (suma rund wszystkich gier) */
  rund: number
  /** Gracze wg `porownajWRankingu` (remis: wg ID – kolejność wyświetlania ustala ekran) */
  gracze: StatystykiGracza[]
  /** Rekordy jednej gry (rekordyGier.ts) */
  rekordyGier: RekordyGier
  /** Wszystkie comebacki, od najnowszej gry (comeback.ts) */
  comebacki: Comeback[]
}

/** Licznik jednego gracza w trakcie przechodzenia przez gry */
interface Licznik {
  gier: number
  rund: number
  suma: number
  /** Suma kwadratów punktów – do odchylenia standardowego */
  sumaKwadratow: number
  /** Lokaty w grach, chronologicznie */
  lokaty: number[]
  statusy: Record<StatusRundy, number>
  punktyWyjscie: number
  punktyBezWyjscia: number
  maxRunda: NajwyzszyWynik | null
  maxGra: RekordGry | null
  minGra: RekordGry | null
  losowal: number
  wylosowal: number
  pozycje: Record<RodzajPozycji, { gra: GraDoStatystyk; pozycja: number }[]>
  passy: Record<RodzajPassy, StanPassy>
}

const nowyLicznik = (): Licznik => ({
  gier: 0,
  rund: 0,
  suma: 0,
  sumaKwadratow: 0,
  lokaty: [],
  statusy: { super_win: 0, win: 0, wyjscie: 0, bez_wyjscia: 0 },
  punktyWyjscie: 0,
  punktyBezWyjscia: 0,
  maxRunda: null,
  maxGra: null,
  minGra: null,
  losowal: 0,
  wylosowal: 0,
  pozycje: { pierwsza: [], druga: [], trzecia: [], ostatnia: [] },
  passy: Object.fromEntries(PASSY.map((p) => [p, { biezaca: null, najdluzsza: null }])) as Licznik['passy'],
})

/** Stan liczenia jednej passy: trwająca seria i najdłuższa dotąd */
export interface StanPassy {
  biezaca: Passa | null
  najdluzsza: Passa | null
}

/**
 * Kolejna runda albo gra gracza: wydłuża passę albo ją przerywa. Wywoływane chronologicznie. Wspólne dla silnika
 * i kreatora (definicje.ts) – ta sama reguła remisu długości (najnowsza passa).
 */
export function liczPasse(stan: StanPassy, trwa: boolean, data: string) {
  if (!trwa) {
    stan.biezaca = null
    return
  }
  stan.biezaca = { dlugosc: (stan.biezaca?.dlugosc ?? 0) + 1, od: stan.biezaca?.od ?? data, do: data }
  // >= : przy tej samej długości zostaje nowsza passa
  if (!stan.najdluzsza || stan.biezaca.dlugosc >= stan.najdluzsza.dlugosc) stan.najdluzsza = stan.biezaca
}

/**
 * Odchylenie standardowe całej populacji (dzielimy przez n, jak ODCH.STANDARD.POPUL w Excelu), bo liczymy
 * wszystkie rundy gracza, a nie próbkę. Pod pierwiastkiem same liczby całkowite, więc bez błędów zaokrągleń.
 */
const odchylenie = (n: number, suma: number, sumaKwadratow: number): number | null =>
  n >= 2 ? Math.sqrt(n * sumaKwadratow - suma * suma) / n : null

const udzial = (liczba: number, z: number): Udzial => ({ liczba, udzial: z > 0 ? liczba / z : null })
const srednia = (suma: number, liczba: number): number | null => (liczba > 0 ? suma / liczba : null)

/**
 * Próg porównań: 20% liczby u gracza, który ma jej najwięcej, w górę i co najmniej 1.
 * Dzielimy przez 5, bo mnożenie przez 0.2 gubi dokładność (15 * 0.2 = 3.0000000000000004 → próg 4).
 */
export const progPorownan = (najwiecej: number): number => Math.max(1, Math.ceil(najwiecej / 5))

/** Porównywalni przed resztą, potem średnia na rundę rosnąco (bez średniej na końcu); 0 = remis */
export function porownajWRankingu(
  a: Pick<StatystykiGracza, 'porownywalny' | 'sredniaNaRunde'>,
  b: Pick<StatystykiGracza, 'porownywalny' | 'sredniaNaRunde'>,
): number {
  if (a.porownywalny !== b.porownywalny) return a.porownywalny ? -1 : 1
  if (a.sredniaNaRunde === b.sredniaNaRunde) return 0
  if (a.sredniaNaRunde === null) return 1
  if (b.sredniaNaRunde === null) return -1
  return a.sredniaNaRunde - b.sredniaNaRunde
}

/**
 * Komplet statystyk graczy dla zbioru gier. Gry mogą przyjść w dowolnej kolejności –
 * „najnowszy” przy remisach rozstrzyga data, potem `utworzono`, potem numer rundy.
 */
export function policzStatystyki(gry: GraDoStatystyk[]): Statystyki {
  const liczniki = new Map<string, Licznik>()
  const licznik = (graczId: string) => {
    let l = liczniki.get(graczId)
    if (!l) liczniki.set(graczId, (l = nowyLicznik()))
    return l
  }
  // „Nowszy” = późniejsza gra (data, utworzono), a w tej samej grze – późniejsza runda
  const nowszy = (a: GraDoStatystyk, b: { graId: string }) => {
    const gb = gry.find((g) => g.id === b.graId)!
    return a.data > gb.data || (a.data === gb.data && a.utworzono >= gb.utworzono)
  }

  let rund = 0
  // Chronologicznie, bo od kolejności zależą passy
  for (const gra of [...gry].sort(porownajChronologicznie)) {
    rund += gra.rundy.length
    for (const graczId of gra.gracze) licznik(graczId).gier++

    for (const runda of gra.rundy) {
      for (const [graczId, w] of runda.wyniki) {
        const l = licznik(graczId)
        l.rund++
        l.suma += w.punkty
        l.sumaKwadratow += w.punkty * w.punkty
        l.statusy[w.status]++
        liczPasse(l.passy.wygrane, czyWygrana(w.status), gra.data)
        liczPasse(l.passy.wyjscie, w.status === 'wyjscie', gra.data)
        liczPasse(l.passy.bez_wyjscia, w.status === 'bez_wyjscia', gra.data)
        if (w.status === 'wyjscie') l.punktyWyjscie += w.punkty
        if (w.status === 'bez_wyjscia') l.punktyBezWyjscia += w.punkty
        // >= i „nowszy”: przy remisie wygrywa najnowszy wynik (rundy w grze idą rosnąco)
        if (!l.maxRunda || w.punkty > l.maxRunda.punkty || (w.punkty === l.maxRunda.punkty && nowszy(gra, l.maxRunda))) {
          l.maxRunda = { punkty: w.punkty, graId: gra.id, data: gra.data, lokalizacjaId: gra.lokalizacjaId }
        }
      }
      // Joker: losuje gracz przed rozdającym; liczymy tylko rundy z zapisaną informacją (nie null)
      if (gra.przyStole) {
        const losujacy = losujacyRundy(gra.przyStole, runda.nr)
        const joker = runda.wyniki.get(losujacy)?.joker ?? null
        if (joker !== null) {
          const l = licznik(losujacy)
          l.losowal++
          if (joker) l.wylosowal++
        }
      }
    }

    // Pozycje w grze liczy ta sama funkcja co Podsumowanie ekranu gry (`miejsca`, wynik w `gra.miejsca`)
    for (const graczId of gra.gracze) {
      // Gracz bez rund w tej grze (i gra bez rund): gra liczy się w `gier`, ale bez pozycji i rekordów
      const lokata = pozycjaWGrze(gra, graczId)
      if (!lokata) continue
      const l = licznik(graczId)
      const { pozycja } = lokata
      l.lokaty.push(pozycja)
      const zajete: Record<RodzajPozycji, boolean> = {
        pierwsza: pozycja === 1,
        druga: pozycja === 2,
        trzecia: pozycja === 3,
        ostatnia: lokata.ostatnia,
      }
      for (const p of POZYCJE) {
        if (zajete[p]) l.pozycje[p].push({ gra, pozycja })
        liczPasse(l.passy[p], zajete[p], gra.data)
      }
      const suma = gra.sumy.get(graczId)!
      const wynikGry: RekordGry = {
        punkty: suma,
        graId: gra.id,
        data: gra.data,
        lokalizacjaId: gra.lokalizacjaId,
        rundGry: gra.rundy.length,
      }
      if (!l.maxGra || suma > l.maxGra.punkty || (suma === l.maxGra.punkty && nowszy(gra, l.maxGra))) l.maxGra = wynikGry
      if (!l.minGra || suma < l.minGra.punkty || (suma === l.minGra.punkty && nowszy(gra, l.minGra))) l.minGra = wynikGry
    }
  }

  const progRund = progPorownan(Math.max(0, ...[...liczniki.values()].map((l) => l.rund)))
  const progJokera = progPorownan(Math.max(0, ...[...liczniki.values()].map((l) => l.losowal)))
  // Pozycje tylko wśród porównywalnych; `miejsca` to ten sam ranking „1, 1, 3” co w grze, tu dla średnich
  const ranking = miejsca(
    new Map([...liczniki].filter(([, l]) => l.rund >= progRund).map(([id, l]) => [id, l.suma / l.rund])),
  )
  const powroty = comebacki(gry)
  const forma = policzForme(gry)
  const rozdania = gdyRozdawal(gry)
  const bilanse = pojedynki(gry)
  const gracze = [...liczniki].map(([graczId, l]): StatystykiGracza => {
    const wygrane = STATUSY.filter(czyWygrana).reduce((s, st) => s + l.statusy[st], 0)
    return {
      graczId,
      gier: l.gier,
      rund: l.rund,
      suma: l.suma,
      pozycja: ranking.get(graczId) ?? null,
      porownywalny: l.rund >= progRund,
      porownywalnyJoker: l.losowal >= progJokera,
      sredniaNaRunde: srednia(l.suma, l.rund),
      sposoby: Object.fromEntries(STATUSY.map((st) => [st, udzial(l.statusy[st], l.rund)])) as Record<
        StatusRundy,
        Udzial
      >,
      wygrana: udzial(wygrane, l.rund),
      srednia: {
        wyjscie: srednia(l.punktyWyjscie, l.statusy.wyjscie),
        bezWyjscia: srednia(l.punktyBezWyjscia, l.statusy.bez_wyjscia),
      },
      maxRunda: l.maxRunda,
      maxGra: l.maxGra,
      minGra: l.minGra,
      pozycje: Object.fromEntries(
        POZYCJE.map((p): [RodzajPozycji, PozycjaWGrach] => [
          p,
          {
            liczba: l.pozycje[p].length,
            udzial: l.rund > 0 ? l.pozycje[p].length / l.gier : null,
            gry: [...l.pozycje[p]]
              .sort((a, b) => porownajChronologicznie(b.gra, a.gra))
              .map(({ gra, pozycja }) => ({ graId: gra.id, data: gra.data, lokalizacjaId: gra.lokalizacjaId, pozycja })),
          },
        ]),
      ) as Record<RodzajPozycji, PozycjaWGrach>,
      passy: Object.fromEntries(PASSY.map((p) => [p, l.passy[p].najdluzsza])) as Record<RodzajPassy, Passa | null>,
      joker: { losowal: l.losowal, wylosowal: l.wylosowal, udzial: l.losowal > 0 ? l.wylosowal / l.losowal : null },
      sredniaPozycja: srednia(l.lokaty.reduce((s, p) => s + p, 0), l.lokaty.length),
      forma: forma.gracze.get(graczId)!,
      trend: policzTrend(l.lokaty),
      regularnosc: odchylenie(l.rund, l.suma, l.sumaKwadratow),
      comebacki: powroty.filter((c) => c.graczId === graczId).length,
      gdyRozdawal: rozdania.get(graczId) ?? nieRozdawal(),
      rywale: bilanse.get(graczId) ?? [],
    }
  })
  gracze.sort((a, b) => porownajWRankingu(a, b) || a.graczId.localeCompare(b.graczId))

  return { gier: gry.length, rund, gracze, rekordyGier: rekordyGier(gry), comebacki: powroty }
}

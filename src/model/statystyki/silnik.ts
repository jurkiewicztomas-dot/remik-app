// Silnik statystyk (docs/statystyki.md, rozdział 3): jedna czysta funkcja, która dostaje zbiór gier
// (już po filtrze – zbiorGier.ts) i zwraca komplet statystyk graczy. Widoki „Globalne”, „Gracze”
// i „Miejsca” różnią się TYLKO zbiorem gier, który tu trafia.
import { miejsca } from '../obliczenia.ts'
import { czyWygrana } from '../reguly.ts'
import type { StatusRundy } from '../typy.ts'
import { losujacyRundy } from '../wpisRundy.ts'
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

export interface StatystykiGracza {
  graczId: string
  /** Rozegrane gry: gry zbioru, w których gracz jest w składzie */
  gier: number
  /** Rozegrane rundy: jego wyniki rund */
  rund: number
  /** Suma punktów ze wszystkich jego rund */
  suma: number
  /** Miejsce w rankingu sum zbioru: suma rosnąco, remis „1, 1, 3, 4” */
  miejsce: number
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
  maxGra: NajwyzszyWynik | null
  /**
   * Joker przed rozdaniem: ile razy gracz losował (był przed rozdającym w rundzie ze znanym `joker`)
   * i ile razy wylosował Jokera; udział = wylosował / losował
   */
  joker: { losowal: number; wylosowal: number; udzial: number | null }
}

export interface Statystyki {
  /** Liczba gier w zbiorze */
  gier: number
  /** Liczba rund w zbiorze (suma rund wszystkich gier) */
  rund: number
  /** Gracze wg miejsca w rankingu (remis: wg ID – kolejność wyświetlania ustala ekran) */
  gracze: StatystykiGracza[]
}

/** Licznik jednego gracza w trakcie przechodzenia przez gry */
interface Licznik {
  gier: number
  rund: number
  suma: number
  statusy: Record<StatusRundy, number>
  punktyWyjscie: number
  punktyBezWyjscia: number
  maxRunda: NajwyzszyWynik | null
  maxGra: NajwyzszyWynik | null
  losowal: number
  wylosowal: number
}

const nowyLicznik = (): Licznik => ({
  gier: 0,
  rund: 0,
  suma: 0,
  statusy: { super_win: 0, win: 0, wyjscie: 0, bez_wyjscia: 0 },
  punktyWyjscie: 0,
  punktyBezWyjscia: 0,
  maxRunda: null,
  maxGra: null,
  losowal: 0,
  wylosowal: 0,
})

const udzial = (liczba: number, z: number): Udzial => ({ liczba, udzial: z > 0 ? liczba / z : null })
const srednia = (suma: number, liczba: number): number | null => (liczba > 0 ? suma / liczba : null)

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
  for (const gra of gry) {
    rund += gra.rundy.length
    for (const graczId of gra.gracze) licznik(graczId).gier++

    for (const runda of gra.rundy) {
      for (const [graczId, w] of runda.wyniki) {
        const l = licznik(graczId)
        l.rund++
        l.suma += w.punkty
        l.statusy[w.status]++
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

    for (const graczId of gra.gracze) {
      if (!gra.rundy.some((r) => r.wyniki.has(graczId))) continue
      const l = licznik(graczId)
      const suma = gra.sumy.get(graczId)!
      if (!l.maxGra || suma > l.maxGra.punkty || (suma === l.maxGra.punkty && nowszy(gra, l.maxGra))) {
        l.maxGra = { punkty: suma, graId: gra.id, data: gra.data, lokalizacjaId: gra.lokalizacjaId }
      }
    }
  }

  const ranking = miejsca(new Map([...liczniki].map(([id, l]) => [id, l.suma])))
  const gracze = [...liczniki].map(([graczId, l]): StatystykiGracza => {
    const wygrane = STATUSY.filter(czyWygrana).reduce((s, st) => s + l.statusy[st], 0)
    return {
      graczId,
      gier: l.gier,
      rund: l.rund,
      suma: l.suma,
      miejsce: ranking.get(graczId)!,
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
      joker: { losowal: l.losowal, wylosowal: l.wylosowal, udzial: l.losowal > 0 ? l.wylosowal / l.losowal : null },
    }
  })
  gracze.sort((a, b) => a.miejsce - b.miejsce || a.graczId.localeCompare(b.graczId))

  return { gier: gry.length, rund, gracze }
}

// Zbiór gier do statystyk (docs/statystyki.md, rozdział 2). Czysta logika – bez Reacta i bazy,
// żeby w etapie 6 zbudować na niej kreator statystyk.
//
// Jak w Excelu: `przygotujGry` to „tabela z danymi”, `filtrujGry` to wybór zakresu do formuły
// (wszystkie gry / jedna grupa / jedno miejsce), a `policzStatystyki` (silnik.ts) to formuły.
import { czasyGry } from '../czasGry.ts'
import type { ZapisRundy } from '../czasGry.ts'
import { miejsca } from '../obliczenia.ts'
import type { DaneRemika, StatusRundy } from '../typy.ts'

export interface WynikWRundzie {
  punkty: number
  status: StatusRundy
  rozdawal: boolean | null
  joker: boolean | null
}

export interface RundaDoStatystyk {
  nr: number
  /** Czas rundy w ms (docs: CLAUDE.md, „Czas gry i czas rundy”); null = brak danych */
  czas: number | null
  /** graczId → wynik */
  wyniki: Map<string, WynikWRundzie>
}

export interface GraDoStatystyk {
  id: string
  grupaId: string
  lokalizacjaId: string | null
  data: string // RRRR-MM-DD
  utworzono: string
  /** Czas gry w ms (zakończenie − utworzenie); null = brak danych (m.in. gry z importu) */
  czasGry: number | null
  /** Skład gry: wg miejsca przy stole, gdy znane; inaczej wg ID */
  gracze: string[]
  /** Kolejność przy stole (graczId wg miejsca 1, 2, …) albo null, gdy nieznana (historia) */
  przyStole: string[] | null
  /** Rundy rosnąco wg numeru */
  rundy: RundaDoStatystyk[]
  /** Suma punktów gracza w grze (gracz bez rund: 0) */
  sumy: Map<string, number>
  /** Miejsce w grze: mniej punktów = wyżej, remis „1, 1, 3, 4” */
  miejsca: Map<string, number>
}

/** Kolejność chronologiczna gier: data, potem `utworzono` (kilka gier jednego dnia), na końcu ID */
export function porownajChronologicznie(
  a: Pick<GraDoStatystyk, 'data' | 'utworzono' | 'id'>,
  b: Pick<GraDoStatystyk, 'data' | 'utworzono' | 'id'>,
): number {
  return a.data.localeCompare(b.data) || a.utworzono.localeCompare(b.utworzono) || a.id.localeCompare(b.id)
}

/**
 * Gry do statystyk: tylko **zakończone** i nieusunięte, z nieusuniętymi rundami i składem.
 * Wynik posortowany chronologicznie (od najstarszej). Skład = gracze z `gra_gracze`
 * oraz – na wypadek niespójnych danych – gracze, którzy mają wyniki rund w tej grze.
 */
export function przygotujGry(dane: DaneRemika): GraDoStatystyk[] {
  const sklady = new Map<string, { graczId: string; miejsce: number | null }[]>()
  for (const gg of dane.graGracze) {
    if (gg.usunieto) continue
    const lista = sklady.get(gg.graId) ?? []
    lista.push({ graczId: gg.graczId, miejsce: gg.miejscePrzyStole })
    sklady.set(gg.graId, lista)
  }
  const rundyGier = new Map<string, Map<number, Map<string, WynikWRundzie>>>()
  const zapisyGier = new Map<string, ZapisRundy[]>()
  for (const w of dane.rundyWyniki) {
    if (w.usunieto) continue
    const zapisy = zapisyGier.get(w.graId) ?? []
    zapisy.push({ nrRundy: w.nrRundy, utworzono: w.utworzono })
    zapisyGier.set(w.graId, zapisy)
    const rundy = rundyGier.get(w.graId) ?? new Map<number, Map<string, WynikWRundzie>>()
    const wyniki = rundy.get(w.nrRundy) ?? new Map<string, WynikWRundzie>()
    wyniki.set(w.graczId, { punkty: w.punkty, status: w.status, rozdawal: w.rozdawal, joker: w.joker ?? null })
    rundy.set(w.nrRundy, wyniki)
    rundyGier.set(w.graId, rundy)
  }

  return dane.gry
    .filter((g) => !g.usunieto && g.status === 'zakonczona')
    .map((g): GraDoStatystyk => {
      const sklad = sklady.get(g.id) ?? []
      const czasy = czasyGry({
        utworzono: g.utworzono,
        zakonczono: g.zakonczono,
        zakonczona: true,
        kolejnoscZnana: sklad.length > 0 && sklad.every((s) => s.miejsce !== null),
        zapisy: zapisyGier.get(g.id) ?? [],
      })
      const rundy = [...(rundyGier.get(g.id) ?? new Map<number, Map<string, WynikWRundzie>>())]
        .sort(([a], [b]) => a - b)
        .map(([nr, wyniki]) => ({ nr, czas: czasy.rundy.get(nr) ?? null, wyniki }))

      const znanaKolejnosc = sklad.length > 0 && sklad.every((s) => s.miejsce !== null)
      const przyStole = znanaKolejnosc
        ? [...sklad].sort((a, b) => a.miejsce! - b.miejsce!).map((s) => s.graczId)
        : null
      const gracze = przyStole ?? sklad.map((s) => s.graczId).sort()
      for (const r of rundy) for (const graczId of r.wyniki.keys()) if (!gracze.includes(graczId)) gracze.push(graczId)

      const sumy = new Map<string, number>(gracze.map((id) => [id, 0]))
      for (const r of rundy) for (const [graczId, w] of r.wyniki) sumy.set(graczId, sumy.get(graczId)! + w.punkty)

      return {
        id: g.id,
        grupaId: g.grupaId,
        lokalizacjaId: g.lokalizacjaId,
        data: g.data,
        utworzono: g.utworzono,
        czasGry: czasy.gra,
        gracze,
        przyStole,
        rundy,
        sumy,
        miejsca: miejsca(sumy),
      }
    })
    .sort(porownajChronologicznie)
}

export interface LokataWGrze {
  /** Pozycja jak w Podsumowaniu gry: suma rosnąco, remis „1, 1, 3, 4” */
  pozycja: number
  /** Najwyższa suma w grze, także ex aequo */
  ostatnia: boolean
}

/** Pozycja gracza w grze; null, gdy nie ma w niej ani jednej rundy. Wspólne dla silnika i formy. */
export function pozycjaWGrze(gra: GraDoStatystyk, graczId: string): LokataWGrze | null {
  if (!gra.rundy.some((r) => r.wyniki.has(graczId))) return null
  const pozycja = gra.miejsca.get(graczId)!
  return { pozycja, ostatnia: pozycja === Math.max(...gra.miejsca.values()) }
}

/**
 * Filtr zbioru gier – jak zakres w formule. Pole pominięte (undefined) = bez ograniczenia.
 * `grupaIds: []` = brak gier. `lokalizacjaId: null` = gry bez zapisanego miejsca rozgrywek.
 */
export interface FiltrGier {
  grupaIds?: string[]
  lokalizacjaId?: string | null
}

export function filtrujGry(gry: GraDoStatystyk[], filtr: FiltrGier): GraDoStatystyk[] {
  return gry.filter(
    (g) =>
      (filtr.grupaIds === undefined || filtr.grupaIds.includes(g.grupaId)) &&
      (filtr.lokalizacjaId === undefined || g.lokalizacjaId === filtr.lokalizacjaId),
  )
}

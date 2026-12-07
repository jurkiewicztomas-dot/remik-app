// Rekordy jednej gry (ciekawostki 8–10 i 19–21 oraz długość gry; docs/statystyki.md, rozdz. 5 i 6). Liczone z całej gry,
// nie z liczników gracza, dlatego osobno od silnik.ts (który je dołącza do swojego wyniku).
import { czyWygrana } from '../reguly.ts'
import type { StatusRundy } from '../typy.ts'
import { porownajChronologicznie } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

/** Rekordy udziału rund liczą się tylko w grach z co najmniej tyloma rundami */
export const MIN_RUND_W_GRZE = 5

export const UDZIALY_W_GRZE = ['wygrane', 'wyjscie', 'bez_wyjscia'] as const
export type RodzajUdzialu = (typeof UDZIALY_W_GRZE)[number]

export const ROZNICE = ['najwieksza', 'najmniejsza_para', 'najmniejsza_calej_gry'] as const
export type RodzajRoznicy = (typeof ROZNICE)[number]

interface WGrze {
  graId: string
  data: string
  lokalizacjaId: string | null
  rundGry: number
}

export interface RekordUdzialu extends WGrze {
  graczId: string
  /** 0–1: rundy danym sposobem / rundy gry */
  udzial: number
  /** Lokata gracza w tej grze */
  pozycja: number
}

export interface GraczWGrze {
  graczId: string
  suma: number
  pozycja: number
}

export interface RekordRoznicy extends WGrze {
  roznica: number
  /** Od najniższej sumy; w „między dwoma” dokładnie para, inaczej wszyscy z najniższą i najwyższą sumą */
  gracze: GraczWGrze[]
}

export interface RekordDlugosci extends WGrze {
  /** Gracze z rundami, od najniższej sumy */
  gracze: GraczWGrze[]
}

export interface RekordyGier {
  /** Wszyscy z rekordem, każdy gracz raz (z najnowszą taką grą), od najnowszej; pusto, gdy rekord to 0 */
  udzialy: Record<RodzajUdzialu, RekordUdzialu[]>
  /** Wszystkie gry z rekordem, od najnowszej */
  roznice: Record<RodzajRoznicy, RekordRoznicy[]>
  /** Najwięcej i najmniej rund (`rundGry`); wszystkie takie gry, od najnowszej */
  dlugosc: { najdluzsza: RekordDlugosci[]; najkrotsza: RekordDlugosci[] }
}

const pasuje: Record<RodzajUdzialu, (status: StatusRundy) => boolean> = {
  wygrane: czyWygrana,
  wyjscie: (s) => s === 'wyjscie',
  bez_wyjscia: (s) => s === 'bez_wyjscia',
}

const wGrze = (g: GraDoStatystyk): WGrze => ({
  graId: g.id,
  data: g.data,
  lokalizacjaId: g.lokalizacjaId,
  rundGry: g.rundy.length,
})

/** Gracze, którzy mają w grze choć jedną rundę – od najniższej sumy (remis: wg ID) */
function grajacy(g: GraDoStatystyk): GraczWGrze[] {
  return g.gracze
    .filter((id) => g.rundy.some((r) => r.wyniki.has(id)))
    .map((graczId) => ({ graczId, suma: g.sumy.get(graczId)!, pozycja: g.miejsca.get(graczId)! }))
    .sort((a, b) => a.suma - b.suma || a.graczId.localeCompare(b.graczId))
}

/** Para o najbliższych sumach; przy kilku takich – ta z lepszymi pozycjami (pierwsza od góry) */
function najblizszaPara(gracze: GraczWGrze[]): GraczWGrze[] {
  let para = gracze.slice(0, 2)
  for (let i = 2; i < gracze.length; i++) {
    if (gracze[i].suma - gracze[i - 1].suma < para[1].suma - para[0].suma) para = [gracze[i - 1], gracze[i]]
  }
  return para
}

export function rekordyGier(gry: GraDoStatystyk[]): RekordyGier {
  const odNajnowszej = [...gry].sort((a, b) => porownajChronologicznie(b, a))

  const udzialy = Object.fromEntries(
    UDZIALY_W_GRZE.map((rodzaj): [RodzajUdzialu, RekordUdzialu[]] => {
      let rekord = 0
      let posiadacze: RekordUdzialu[] = []
      for (const gra of odNajnowszej) {
        if (gra.rundy.length < MIN_RUND_W_GRZE) continue
        for (const { graczId, pozycja } of grajacy(gra)) {
          const ile = gra.rundy.filter((r) => {
            const w = r.wyniki.get(graczId)
            return w !== undefined && pasuje[rodzaj](w.status)
          }).length
          const udzial = ile / gra.rundy.length
          if (udzial === 0 || udzial < rekord) continue
          if (udzial > rekord) {
            rekord = udzial
            posiadacze = []
          }
          // Gry idą od najnowszej, więc pierwszy wpis gracza to jego najnowszy
          if (!posiadacze.some((p) => p.graczId === graczId)) {
            posiadacze.push({ ...wGrze(gra), graczId, udzial, pozycja })
          }
        }
      }
      return [rodzaj, posiadacze]
    }),
  ) as Record<RodzajUdzialu, RekordUdzialu[]>

  // Różnice wymagają co najmniej dwóch graczy z rundami
  const zSumami = odNajnowszej.map((gra) => ({ gra, gracze: grajacy(gra) })).filter((x) => x.gracze.length >= 2)

  const calaGra = zSumami.map(({ gra, gracze }): RekordRoznicy => {
    const [min, max] = [gracze[0].suma, gracze[gracze.length - 1].suma]
    return { ...wGrze(gra), roznica: max - min, gracze: gracze.filter((x) => x.suma === min || x.suma === max) }
  })
  const pary = zSumami.map(({ gra, gracze }): RekordRoznicy => {
    const para = najblizszaPara(gracze)
    return { ...wGrze(gra), roznica: para[1].suma - para[0].suma, gracze: para }
  })

  const skrajne = (wyniki: RekordRoznicy[], najlepsza: (...n: number[]) => number) => {
    const rekord = najlepsza(...wyniki.map((w) => w.roznica))
    return wyniki.filter((w) => w.roznica === rekord)
  }

  const wedlugRund = odNajnowszej
    .filter((gra) => gra.rundy.length > 0)
    .map((gra): RekordDlugosci => ({ ...wGrze(gra), gracze: grajacy(gra) }))
  const oRundach = (rekordowa: (...n: number[]) => number) => {
    const rekord = rekordowa(...wedlugRund.map((w) => w.rundGry))
    return wedlugRund.filter((w) => w.rundGry === rekord)
  }

  return {
    udzialy,
    dlugosc: { najdluzsza: oRundach(Math.max), najkrotsza: oRundach(Math.min) },
    roznice: {
      najwieksza: skrajne(calaGra, Math.max),
      najmniejsza_para: skrajne(pary, Math.min),
      najmniejsza_calej_gry: skrajne(calaGra, Math.min),
    },
  }
}

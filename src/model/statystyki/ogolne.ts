// Zakładka OGÓLNE (docs/wyniki.md, rozdz. 7; zasady: docs/statystyki.md, rozdz. 3): rekordy oraz „najwięcej / najmniej”. Nic nie liczy od nowa –
// wartości bierze z silnika, teksty z kart (karty.ts), a to, kto się porównuje, z opisów (opisy.ts).
import type { DaneRemika } from '../typy.ts'
import { formatCzasu } from '../czasGry.ts'
import { BRAK, dataPL, kartyGraczy, liczbaPL, procentPL } from './karty.ts'
import type { KartaGracza } from './karty.ts'
import { OPISY, porownywane } from './opisy.ts'
import type { KluczStatystyki, Wyroznienie } from './opisy.ts'
import type { CzasyZbioru } from './czasy.ts'
import { MIN_RUND_W_GRZE, ROZNICE, UDZIALY_W_GRZE } from './rekordyGier.ts'
import type { RekordRoznicy, RodzajRoznicy, RodzajUdzialu } from './rekordyGier.ts'
import type { RodzajPassy, Statystyki, StatystykiGracza } from './silnik.ts'
import { skroc } from './skrot.ts'
import type { Skrocona } from './skrot.ts'

export { skroc }
export type { Skrocona }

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

export interface WpisRekordu {
  id: string
  /** Gracz albo gracze z sumami */
  kto: string
  /** Data, miejsce, liczba rund… */
  opis: string
}

export type RodzajCzasu = 'czas_najdluzsza_gra' | 'czas_najkrotsza_gra' | 'czas_najdluzsza_runda' | 'czas_najkrotsza_runda'

export interface RekordJednejGry {
  klucz: RodzajUdzialu | RodzajRoznicy | 'najdluzsza' | 'najkrotsza' | RodzajCzasu
  tytul: string
  /** Procent albo różnica punktów; „—”, gdy nie ma z czego policzyć */
  wartosc: string
  wpisy: Skrocona<WpisRekordu>
}

export interface Ogolne {
  rekordy: RekordOgolny[]
  rekordyGry: RekordJednejGry[]
  /** Najdłuższa i najkrótsza gra; osobno, bo nie wchodzą do losowej ciekawostki */
  dlugosc: RekordJednejGry[]
  /** Najdłuższa i najkrótsza gra oraz runda w czasie (etap 4i-4); „—”, gdy żadna nie ma czasu */
  czasy: RekordJednejGry[]
  /** Wszystkie comebacki, od najnowszej gry */
  comebacki: WpisRekordu[]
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

const TYTULY_UDZIALOW: Record<RodzajUdzialu, string> = {
  wygrane: 'Największy % wygranych rund w grze',
  wyjscie: 'Największy % rund z wyjściem w grze',
  bez_wyjscia: 'Największy % rund bez wyjścia w grze',
}

const TYTULY_ROZNIC: Record<RodzajRoznicy, string> = {
  najwieksza: 'Największa różnica punktów w grze',
  najmniejsza_para: 'Najmniejsza różnica między dwoma graczami',
  najmniejsza_calej_gry: 'Najmniejsza różnica między pierwszym a ostatnim',
}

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

const BRAK_CZASOW = { najdluzszaGra: [], najkrotszaGra: [], najdluzszaRunda: [], najkrotszaRunda: [] }

export function zestawienieOgolne(
  statystyki: Statystyki,
  slowniki: Pick<DaneRemika, 'gracze' | 'lokalizacje'>,
  czasy: Pick<CzasyZbioru, 'najdluzszaGra' | 'najkrotszaGra' | 'najdluzszaRunda' | 'najkrotszaRunda'> = BRAK_CZASOW,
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

  const miejsca = new Map(slowniki.lokalizacje.map((l) => [l.id, l.nazwa]))
  const imie = (graczId: string) => karty.get(graczId)!.imie
  const nazwaMiejsca = (id: string | null) => (id && miejsca.get(id)) || BRAK
  const gdzie = (w: { data: string; lokalizacjaId: string | null; rundGry: number }) =>
    `${dataPL(w.data)} · ${nazwaMiejsca(w.lokalizacjaId)} · rund: ${w.rundGry}`

  const udzialy = UDZIALY_W_GRZE.map((klucz): RekordJednejGry => {
    const posiadacze = [...statystyki.rekordyGier.udzialy[klucz]].sort(
      (a, b) => b.data.localeCompare(a.data) || imie(a.graczId).localeCompare(imie(b.graczId), 'pl'),
    )
    return {
      klucz,
      tytul: `${TYTULY_UDZIALOW[klucz]} (od ${MIN_RUND_W_GRZE} rund)`,
      wartosc: procentPL(posiadacze.length ? Math.round(posiadacze[0].udzial * 1000) : null),
      wpisy: skroc(
        posiadacze.map((p) => ({ id: p.graczId, kto: imie(p.graczId), opis: `${gdzie(p)} · pozycja: ${p.pozycja}.` })),
      ),
    }
  })

  // „Gracz A (−60) · Gracz C (185)” – od najniższej sumy, przy równych sumach alfabetycznie
  const sumy = (r: Pick<RekordRoznicy, 'gracze'>) =>
    [...r.gracze]
      .sort((a, b) => a.suma - b.suma || imie(a.graczId).localeCompare(imie(b.graczId), 'pl'))
      .map((g) => `${imie(g.graczId)} (${liczbaPL(g.suma)})`)
      .join(' · ')
  const roznice = ROZNICE.map((klucz): RekordJednejGry => {
    const gry = statystyki.rekordyGier.roznice[klucz]
    return {
      klucz,
      tytul: TYTULY_ROZNIC[klucz],
      wartosc: gry.length ? liczbaPL(gry[0].roznica) : BRAK,
      wpisy: skroc(gry.map((r) => ({ id: r.graId, kto: sumy(r), opis: gdzie(r) }))),
    }
  })

  const dlugosc = (
    [
      ['najdluzsza', 'Najdłuższa gra (rundy)'],
      ['najkrotsza', 'Najkrótsza gra (rundy)'],
    ] as const
  ).map(([klucz, tytul]): RekordJednejGry => {
    const gry = statystyki.rekordyGier.dlugosc[klucz]
    return {
      klucz,
      tytul,
      wartosc: gry.length ? String(gry[0].rundGry) : BRAK,
      // Liczba rund to już wartość karty, więc w opisie zostają data i miejsce
      wpisy: skroc(
        gry.map((r) => ({ id: r.graId, kto: sumy(r), opis: `${dataPL(r.data)} · ${nazwaMiejsca(r.lokalizacjaId)}` })),
      ),
    }
  })

  // Czas gry i rundy (4i-4): wartość to najlepszy czas, wpis to data i miejsce (+ numer rundy); remis = wszystkie, do 3 i „+N”
  const czasRekord = (
    klucz: RodzajCzasu,
    tytul: string,
    lista: { graId: string; nrRundy?: number; data: string; lokalizacjaId: string | null; rundGry: number; czas: number }[],
  ): RekordJednejGry => ({
    klucz,
    tytul,
    wartosc: lista.length ? formatCzasu(lista[0].czas) : BRAK,
    wpisy: skroc(
      lista.map((r) => ({
        id: r.nrRundy === undefined ? r.graId : `${r.graId}:${r.nrRundy}`,
        kto: r.nrRundy === undefined ? dataPL(r.data) : `${dataPL(r.data)} · runda ${r.nrRundy}`,
        opis: `${nazwaMiejsca(r.lokalizacjaId)} · rund: ${r.rundGry}`,
      })),
    ),
  })
  const rekordyCzasu = [
    czasRekord('czas_najdluzsza_gra', 'Najdłuższa gra (czas)', czasy.najdluzszaGra),
    czasRekord('czas_najkrotsza_gra', 'Najkrótsza gra (czas)', czasy.najkrotszaGra),
    czasRekord('czas_najdluzsza_runda', 'Najdłuższa runda (czas)', czasy.najdluzszaRunda),
    czasRekord('czas_najkrotsza_runda', 'Najkrótsza runda (czas)', czasy.najkrotszaRunda),
  ]

  const powroty = statystyki.comebacki.map((c): WpisRekordu => ({
    id: `${c.graId}:${c.graczId}`,
    kto: imie(c.graczId),
    opis: `${gdzie(c)} · po ${c.poRundzie}. rundzie: ${liczbaPL(c.sumaWPolowie)}, na koniec: ${liczbaPL(c.suma)}`,
  }))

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

  return { rekordy, rekordyGry: [...udzialy, ...roznice], dlugosc, czasy: rekordyCzasu, comebacki: powroty, passy, skrajnosci }
}

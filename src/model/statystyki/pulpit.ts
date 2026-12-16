// Dane kafelków pulpitu (docs/wyniki.md, rozdz. 4). Nic nie liczy od nowa: pozycje bierze ze zbioru gier,
// okno z forma.ts, rekordy i passy z ogolne.ts. Skrót remisu („do 3 imion, potem +N”) jak w rekordach.
import { formatCzasu } from '../czasGry.ts'
import type { DaneRemika } from '../typy.ts'
import type { CzasyZbioru, Rozklad } from './czasy.ts'
import type { Forma } from './forma.ts'
import { BRAK, dataPL, liczbaPL, sredniaPL } from './karty.ts'
import { skroc } from './ogolne.ts'
import type { Ogolne, Skrocona } from './ogolne.ts'
import { ROZNICE } from './rekordyGier.ts'
import type { Statystyki } from './silnik.ts'
import { porownajChronologicznie, pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

type Slowniki = Pick<DaneRemika, 'gracze' | 'lokalizacje'>

export interface GraczKafelka {
  graczId: string
  imie: string
}

/** Remisujący alfabetycznie, skróceni do 3 */
function remisujacy(graczIds: string[], slowniki: Slowniki): Skrocona<GraczKafelka> {
  const imiona = new Map(slowniki.gracze.map((g) => [g.id, g.imie]))
  return skroc(
    graczIds
      .map((graczId) => ({ graczId, imie: imiona.get(graczId) ?? '?' }))
      .sort((a, b) => a.imie.localeCompare(b.imie, 'pl')),
  )
}

export interface OstatniaGra {
  graId: string
  /** „01.03.2024” */
  data: string
  /** Nazwa lokalu albo „—” */
  miejsce: string
  /** Wszyscy na 1. pozycji */
  zwyciezcy: Skrocona<GraczKafelka>
  /** Suma zwycięzcy (przy remisie wspólna); „—”, gdy gra nie ma rund */
  suma: string
}

/** Najnowsza gra zbioru (data, potem `utworzono`); null dla pustego zbioru */
export function ostatniaGra(gry: GraDoStatystyk[], slowniki: Slowniki): OstatniaGra | null {
  const gra = [...gry].sort(porownajChronologicznie).at(-1)
  if (!gra) return null
  const zwyciezcy = gra.gracze.filter((id) => pozycjaWGrze(gra, id)?.pozycja === 1)
  return {
    graId: gra.id,
    data: dataPL(gra.data),
    miejsce: slowniki.lokalizacje.find((l) => l.id === gra.lokalizacjaId)?.nazwa ?? BRAK,
    zwyciezcy: remisujacy(zwyciezcy, slowniki),
    suma: zwyciezcy.length ? liczbaPL(gra.sumy.get(zwyciezcy[0])!) : BRAK,
  }
}

export interface NajlepszaForma {
  gracze: Skrocona<GraczKafelka>
  /** „1,3” */
  sredniaPozycja: string
}

/**
 * Najniższa średnia pozycja w oknie wśród graczy porównywalnych (średnią mają tylko ci z co najmniej
 * 2 grami w oknie); null, gdy takich nie ma.
 */
export function najlepszaForma(statystyki: Statystyki, forma: Forma, slowniki: Slowniki): NajlepszaForma | null {
  const kandydaci = statystyki.gracze.flatMap((g) => {
    const srednia = forma.gracze.get(g.graczId)?.sredniaPozycja ?? null
    return g.porownywalny && srednia !== null ? [{ graczId: g.graczId, srednia }] : []
  })
  if (kandydaci.length === 0) return null
  const najlepsza = Math.min(...kandydaci.map((k) => k.srednia))
  return {
    gracze: remisujacy(kandydaci.filter((k) => k.srednia === najlepsza).map((k) => k.graczId), slowniki),
    sredniaPozycja: sredniaPL(najlepsza),
  }
}

export interface NajwiecejWygranych {
  gracze: Skrocona<GraczKafelka>
  wygrane: number
}

/** Najwięcej wygranych rund w oknie, bez progu porównań; null, gdy w oknie nie ma żadnej wygranej */
export function najwiecejWygranych(forma: Forma, slowniki: Slowniki): NajwiecejWygranych | null {
  const wszyscy = [...forma.gracze.values()]
  const wygrane = Math.max(0, ...wszyscy.map((g) => g.wygraneRundy))
  if (wygrane === 0) return null
  return {
    gracze: remisujacy(wszyscy.filter((g) => g.wygraneRundy === wygrane).map((g) => g.graczId), slowniki),
    wygrane,
  }
}

export interface Ciekawostka {
  /** Niepowtarzalny, np. „rekord:max_runda”, „passa:wygrane” */
  klucz: string
  zdanie: string
  /** Dokąd prowadzi dotknięcie */
  ekran: 'rekordy'
  /** Passy widok pomija przy filtrze lokalu */
  passa: boolean
}

const imionaZReszta = (imiona: string[], reszta: number) => imiona.join(', ') + (reszta ? ` +${reszta}` : '')

/**
 * Kandydaci do „losowej ciekawostki”: rekordy i passy, które mają wynik. Losuje widok, nie silnik.
 */
export function kandydaciCiekawostek(zestawienie: Ogolne): Ciekawostka[] {
  const ciekawostka = (klucz: string, tytul: string, wartosc: string, kto: string, passa = false): Ciekawostka[] =>
    wartosc === BRAK ? [] : [{ klucz, zdanie: `${tytul}: ${wartosc} – ${kto}`, ekran: 'rekordy', passa }]

  const rekordy = zestawienie.rekordy.flatMap((r) =>
    ciekawostka(
      `rekord:${r.klucz}`,
      r.tytul,
      r.punkty,
      imionaZReszta(r.posiadacze.lista.map((p) => p.imie), r.posiadacze.reszta),
    ),
  )
  const rekordyGry = zestawienie.rekordyGry.flatMap((r) => {
    const { lista, reszta } = r.wpisy
    // Rekordy różnic: jeden wpis to cała gra („Gracz A (−60) · Gracz C (185)”), więc pokazujemy najnowszą
    const kto = (ROZNICE as readonly string[]).includes(r.klucz)
      ? imionaZReszta(lista.slice(0, 1).map((w) => w.kto), lista.length - 1 + reszta)
      : imionaZReszta(lista.map((w) => w.kto), reszta)
    return ciekawostka(`gra:${r.klucz}`, r.tytul, r.wartosc, kto)
  })
  const passy = zestawienie.passy.flatMap((p) =>
    ciekawostka(
      `passa:${p.klucz}`,
      `Najdłuższa passa (${p.tytul[0].toLowerCase()}${p.tytul.slice(1)})`,
      p.dlugosc,
      imionaZReszta(p.posiadacze.lista.map((x) => x.imie), p.posiadacze.reszta),
      true,
    ),
  )
  return [...rekordy, ...rekordyGry, ...passy]
}

// --- Tempo gry (krok 4i-5) ---

export interface TempoWiersza {
  /** Średnia i mediana już sformatowane („1 h 24 min”); „—”, gdy nie ma czasów */
  srednia: string
  mediana: string
  /** „z 12 gier” / „z 1 rundy”; „brak czasów”, gdy żadna wartość nie ma czasu */
  podpis: string
}

export interface TempoGry {
  gra: TempoWiersza
  runda: TempoWiersza
}

/** „z N gier”: polska odmiana po „z” (1 gra → „z 1 gry”, reszta → dopełniacz liczby mnogiej) */
const zN = (n: number, jeden: string, wiele: string) => (n === 1 ? `z 1 ${jeden}` : `z ${n} ${wiele}`)

function wierszTempa(r: Rozklad, jeden: string, wiele: string): TempoWiersza {
  if (r.n === 0) return { srednia: BRAK, mediana: BRAK, podpis: 'brak czasów' }
  return { srednia: formatCzasu(r.srednia), mediana: formatCzasu(r.mediana), podpis: zN(r.n, jeden, wiele) }
}

/** Karta „Tempo gry”: średnia i mediana czasu gry i rundy dla zbioru po filtrach ekranu (z `czasyZbioru`) */
export function tempoGry(czasy: CzasyZbioru): TempoGry {
  return { gra: wierszTempa(czasy.gra, 'gry', 'gier'), runda: wierszTempa(czasy.runda, 'rundy', 'rund') }
}

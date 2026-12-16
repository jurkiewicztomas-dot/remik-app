// Liczenie własnej statystyki z kreatora (etap 6, docs/kreator.md, rozdz. 6–10). Czysta logika – bez Reacta i bazy.
// Stoi na tych samych klockach co WYNIKI: zbiór gier (`przygotujGry` → `filtrujGry` → `ostatnieGry`), pozycja w grze
// (`pozycjaWGrze`), chronologia, próg porównań (`progPorownan`), passy (`liczPasse`) oraz wyróżnienia i „k z n” (opisy.ts).
// Dzięki temu definicja „wygrane rundy z 3 ostatnich gier” daje te same liczby co kafelek pulpitu (test parytetu).
import { bledyDefinicji } from './definicja.ts'
import type { DefinicjaStatystyki, FiltrDefinicji, Wymiar } from './definicja.ts'
import { pozycjeWartosci, wyroznieniaWartosci } from './opisy.ts'
import type { PozycjaPrzyStatystyce, Wyroznienie } from './opisy.ts'
import { liczPasse, progPorownan } from './silnik.ts'
import type { Passa, StanPassy } from './silnik.ts'
import { filtrujGry, ostatnieGry, porownajChronologicznie, pozycjaWGrze } from './zbiorGier.ts'
import type { GraDoStatystyk } from './zbiorGier.ts'

/** Wartości wymiarów grupowania jednego wiersza; obecne są tylko wymiary z `grupuj` */
export interface KluczWiersza {
  graczId?: string
  /** null = gry bez zapisanego miejsca */
  lokalizacjaId?: string | null
  rok?: number
}

export interface WierszDefinicji {
  klucz: KluczWiersza
  /** Tekstowy identyfikator wiersza (np. „gracz=gc_a|rok=2024”) – do wyróżnień i list w widoku */
  id: string
  /** Wartość surowa (bez zaokrągleń); `procent` jako udział 0–1; null = brak danych („—”) */
  wartosc: number | null
  /** Tylko `procent`: jednostki spełniające warunek i wszystkie jednostki wiersza */
  licznik: number | null
  mianownik: number | null
  /** Tylko `passa`: najdłuższa seria z datami „od – do”; null, gdy nie było ani jednej */
  passa: Passa | null
  /** Wszystkie jednostki wiersza (przed warunkiem) – widok pokazuje je obok wartości, gdy nie ma progu */
  jednostek: number
  /** Tylko z graczem w grupowaniu: jego rundy w wycinku (do progu porównań); bez gracza null */
  rund: number | null
  /** Tylko z graczem w grupowaniu: próg 20% rund najaktywniejszego gracza wycinka; bez gracza null */
  porownywalny: boolean | null
  /** „k z n” według kierunku wśród porównywalnych z wartością; bez gracza i przy kierunku neutralnym null */
  pozycja: PozycjaPrzyStatystyce | null
  wyroznienie: Wyroznienie | null
}

export interface WynikDefinicji {
  /** Zbiór gier po wszystkich filtrach, chronologicznie (do linii „N gier · M rund · od–do”) */
  gry: GraDoStatystyk[]
  gier: number
  rund: number
  /** Wiersze uporządkowane: wycinkami drugiego wymiaru, w wycinku porównywalni według wartości i kierunku */
  wiersze: WierszDefinicji[]
}

/**
 * Zbiór gier definicji – kolejność filtrów z docs/kreator.md, rozdz. 6: (zakończone i nieusunięte – `przygotujGry`) →
 * grupy → miejsca → okres → ostatnie N gier całego zbioru. Wynik chronologicznie.
 */
export function zbiorGierDefinicji(gry: GraDoStatystyk[], filtr: FiltrDefinicji): GraDoStatystyk[] {
  const wycinek = filtrujGry(gry, { grupaIds: filtr.grupaIds, lokalizacjaIds: filtr.lokalizacjaIds, okres: filtr.okres })
  return filtr.ostatnieN === undefined ? [...wycinek].sort(porownajChronologicznie) : ostatnieGry(wycinek, filtr.ostatnieN)
}

/** Jednostka: wiersz gracza w rundzie albo gra ze składu gracza */
interface Jednostka {
  graczId: string
  gra: GraDoStatystyk
  /** Numer rundy (jednostka „runda”) albo null (jednostka „gra”) – do liczenia unikalnych rund */
  nr: number | null
  /** Spełnia warunek (brak warunku = zawsze) */
  spelnia: boolean
  /** Wartość do sumy / średniej / max / min; null = jednostka jej nie ma (gra bez rund gracza) */
  wartosc: number | null
  /** Gracz ma w tej jednostce wyniki (runda – zawsze; gra – gdy ma w niej rundy). Nieaktywna nie przerywa passy. */
  aktywna: boolean
}

function jednostki(gry: GraDoStatystyk[], d: DefinicjaStatystyki): Jednostka[] {
  const wynik: Jednostka[] = []
  const warunek = d.warunek
  for (const gra of gry) {
    if (d.jednostka === 'runda') {
      for (const runda of gra.rundy) {
        for (const [graczId, w] of runda.wyniki) {
          const spelnia = warunek?.rodzaj !== 'status' || warunek.statusy.includes(w.status)
          wynik.push({ graczId, gra, nr: runda.nr, spelnia, wartosc: w.punkty, aktywna: true })
        }
      }
    } else {
      for (const graczId of gra.gracze) {
        const lokata = pozycjaWGrze(gra, graczId)
        const spelnia =
          warunek?.rodzaj !== 'pozycja' ||
          (lokata !== null && warunek.pozycje.some((p) => (p === 'ostatnia' ? lokata.ostatnia : lokata.pozycja === p)))
        const wartosc = lokata === null ? null : d.wartosc === 'pozycja_gry' ? lokata.pozycja : gra.sumy.get(graczId)!
        wynik.push({ graczId, gra, nr: null, spelnia, wartosc, aktywna: lokata !== null })
      }
    }
  }
  return wynik
}

/** Wartość wymiaru dla gracza w grze */
function wartoscWymiaru(w: Wymiar, graczId: string, gra: GraDoStatystyk): string | number | null {
  if (w === 'gracz') return graczId
  if (w === 'lokalizacja') return gra.lokalizacjaId
  return Number(gra.data.slice(0, 4))
}

const kluczWiersza = (grupuj: Wymiar[], graczId: string, gra: GraDoStatystyk): KluczWiersza =>
  Object.fromEntries(
    grupuj.map((w) => [w === 'gracz' ? 'graczId' : w === 'lokalizacja' ? 'lokalizacjaId' : 'rok', wartoscWymiaru(w, graczId, gra)]),
  )

const idWiersza = (grupuj: Wymiar[], graczId: string, gra: GraDoStatystyk) =>
  grupuj.map((w) => `${w}=${String(wartoscWymiaru(w, graczId, gra))}`).join('|')

/** Wycinek = wartość wymiaru innego niż gracz (gracz × rok → rok); bez drugiego wymiaru jeden wycinek */
const idWycinka = (grupuj: Wymiar[], graczId: string, gra: GraDoStatystyk) =>
  grupuj.includes('gracz') ? grupuj.filter((w) => w !== 'gracz').map((w) => `${w}=${String(wartoscWymiaru(w, graczId, gra))}`).join('|') : ''

interface Metryka {
  wartosc: number | null
  licznik: number | null
  mianownik: number | null
  passa: Passa | null
}

function policzMetryke(d: DefinicjaStatystyki, wJednostki: Jednostka[], zGraczem: boolean): Metryka {
  const brak: Metryka = { wartosc: null, licznik: null, mianownik: null, passa: null }
  const spelniajace = wJednostki.filter((j) => j.spelnia)
  const wartosci = spelniajace.flatMap((j) => (j.wartosc === null ? [] : [j.wartosc]))
  const maWyniki = wJednostki.some((j) => j.aktywna)
  switch (d.metryka) {
    case 'liczba':
      // Bez gracza i bez warunku: unikalne gry / rundy („liczba gier w lokalu”), nie suma składów (docs/kreator.md, rozdz. 9)
      if (!zGraczem && !d.warunek) {
        return { ...brak, wartosc: new Set(spelniajace.map((j) => `${j.gra.id}:${j.nr ?? ''}`)).size }
      }
      return { ...brak, wartosc: spelniajace.length }
    case 'suma':
      return { ...brak, wartosc: wartosci.reduce((s, x) => s + x, 0) }
    case 'srednia':
      return { ...brak, wartosc: wartosci.length ? wartosci.reduce((s, x) => s + x, 0) / wartosci.length : null }
    case 'max':
      return { ...brak, wartosc: wartosci.length ? Math.max(...wartosci) : null }
    case 'min':
      return { ...brak, wartosc: wartosci.length ? Math.min(...wartosci) : null }
    case 'procent': {
      // Mianownik: wszystkie jednostki (gra bez rund gracza też, jak `pozycje.udzial` w silniku); bez żadnych wyników „—”
      const mianownik = wJednostki.length
      if (mianownik === 0 || !maWyniki) return brak
      return { wartosc: spelniajace.length / mianownik, licznik: spelniajace.length, mianownik, passa: null }
    }
    case 'passa': {
      const stan: StanPassy = { biezaca: null, najdluzsza: null }
      // Jednostki są chronologicznie (gra, numer rundy); nieaktywna gra (bez rund gracza) passy nie przerywa
      for (const j of wJednostki) if (j.aktywna) liczPasse(stan, j.spelnia, j.gra.data)
      return { ...brak, wartosc: stan.najdluzsza?.dlugosc ?? (maWyniki ? 0 : null), passa: stan.najdluzsza }
    }
  }
}

/** Porównanie wartości według kierunku; null na końcu. Neutralny: malejąco. */
function porownajWartosci(a: number | null, b: number | null, d: DefinicjaStatystyki): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return d.kierunek === 'mniej_lepiej' ? a - b : b - a
}

/** Kolejność wartości wymiaru: lata rosnąco, miejsca po ID, „bez miejsca” na końcu */
function porownajKlucze(a: KluczWiersza, b: KluczWiersza, grupuj: Wymiar[]): number {
  for (const w of grupuj) {
    if (w === 'gracz') continue
    const [x, y] = w === 'rok' ? [a.rok!, b.rok!] : [a.lokalizacjaId ?? null, b.lokalizacjaId ?? null]
    if (x === y) continue
    if (x === null) return 1
    if (y === null) return -1
    return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
  }
  return 0
}

/**
 * Wynik własnej statystyki. `gry` = `przygotujGry(dane)` (gry zakończone i nieusunięte). Definicja musi być poprawna
 * (`bledyDefinicji` pusta) – formularz sprawdza ją wcześniej; niepoprawna to błąd programu.
 */
export function policzDefinicje(gry: GraDoStatystyk[], d: DefinicjaStatystyki): WynikDefinicji {
  const bledy = bledyDefinicji(d)
  if (bledy.length > 0) throw new Error(`Niepoprawna definicja: ${bledy.map((b) => b.komunikat).join(' ')}`)

  const zbior = zbiorGierDefinicji(gry, d.filtr)
  const zGraczem = d.grupuj.includes('gracz')
  const wybrani = d.filtr.graczIds ? new Set(d.filtr.graczIds) : null
  // Bez gracza w grupowaniu filtr graczy zawęża jednostki (docs/kreator.md, rozdz. 9); z graczem – tylko wiersze (na końcu)
  const liczySie = (graczId: string) => zGraczem || wybrani === null || wybrani.has(graczId)

  // Wiersze: każda para (gracz ze składu, gra) daje wiersz swojego klucza – także gracz bez jednostek spełniających warunek
  const wiersze = new Map<string, { klucz: KluczWiersza; wycinek: string; graczId: string; jednostki: Jednostka[] }>()
  for (const gra of zbior) {
    for (const graczId of gra.gracze) {
      if (!liczySie(graczId)) continue
      const id = idWiersza(d.grupuj, graczId, gra)
      if (!wiersze.has(id)) {
        wiersze.set(id, { klucz: kluczWiersza(d.grupuj, graczId, gra), wycinek: idWycinka(d.grupuj, graczId, gra), graczId, jednostki: [] })
      }
    }
  }
  for (const j of jednostki(zbior, d)) {
    if (liczySie(j.graczId)) wiersze.get(idWiersza(d.grupuj, j.graczId, j.gra))?.jednostki.push(j)
  }

  // Próg porównań: rundy gracza w wycinku (wszystkie, bez względu na warunek i jednostkę – jak w tabeli Porównania)
  const rundyWWycinku = new Map<string, number>()
  if (zGraczem) {
    for (const gra of zbior) {
      for (const runda of gra.rundy) {
        for (const graczId of runda.wyniki.keys()) {
          const id = idWiersza(d.grupuj, graczId, gra)
          rundyWWycinku.set(id, (rundyWWycinku.get(id) ?? 0) + 1)
        }
      }
    }
  }

  const policzone = [...wiersze].map(([id, w]) => ({ id, w, m: policzMetryke(d, w.jednostki, zGraczem), rund: rundyWWycinku.get(id) ?? 0 }))
  const wycinki = new Map<string, typeof policzone>()
  for (const p of policzone) wycinki.set(p.w.wycinek, [...(wycinki.get(p.w.wycinek) ?? []), p])

  const wynik: WierszDefinicji[] = []
  for (const czlonkowie of wycinki.values()) {
    const prog = progPorownan(Math.max(0, ...czlonkowie.map((p) => p.rund)))
    const porownywalny = (p: (typeof policzone)[number]) => !zGraczem || p.rund >= prog
    const doPorownania = czlonkowie.flatMap((p) => (porownywalny(p) && p.m.wartosc !== null ? [{ klucz: p.id, wartosc: p.m.wartosc }] : []))
    const wyroznione = wyroznieniaWartosci(doPorownania, d.kierunek)
    const pozycje = zGraczem ? pozycjeWartosci(doPorownania, d.kierunek) : new Map<string, PozycjaPrzyStatystyce>()
    const posortowani = [...czlonkowie].sort((a, b) =>
      zGraczem
        ? Number(porownywalny(b)) - Number(porownywalny(a)) || porownajWartosci(a.m.wartosc, b.m.wartosc, d) || a.id.localeCompare(b.id)
        : porownajKlucze(a.w.klucz, b.w.klucz, d.grupuj),
    )
    for (const p of posortowani) {
      if (zGraczem && wybrani !== null && !wybrani.has(p.w.graczId)) continue
      wynik.push({
        klucz: p.w.klucz,
        id: p.id,
        ...p.m,
        jednostek: p.w.jednostki.length,
        rund: zGraczem ? p.rund : null,
        porownywalny: zGraczem ? porownywalny(p) : null,
        pozycja: pozycje.get(p.id) ?? null,
        wyroznienie: wyroznione.get(p.id) ?? null,
      })
    }
  }
  // Wycinki w kolejności wartości wymiaru (lata rosnąco); w wycinku kolejność z sortowania wyżej
  const kolejnoscWycinkow = new Map(
    [...wycinki.values()]
      .map((c) => c[0])
      .sort((a, b) => porownajKlucze(a.w.klucz, b.w.klucz, d.grupuj))
      .map((p, i) => [p.w.wycinek, i]),
  )
  const wycinekWiersza = new Map(policzone.map((p) => [p.id, p.w.wycinek]))
  wynik.sort((a, b) => kolejnoscWycinkow.get(wycinekWiersza.get(a.id)!)! - kolejnoscWycinkow.get(wycinekWiersza.get(b.id)!)!)

  return { gry: zbior, gier: zbior.length, rund: zbior.reduce((s, g) => s + g.rundy.length, 0), wiersze: wynik }
}

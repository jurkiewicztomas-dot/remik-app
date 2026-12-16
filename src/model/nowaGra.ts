// Zakładanie gry (docs/model-danych.md, rozdział 5): walidacja, podpowiedzi i budowa rekordów.
// Czysta logika (bez bazy i Reacta) – ekran src/NowaGra.tsx tylko ją woła.
import { idGraGracz, losoweId } from './id.ts'
import { listaGier } from './listaGier.ts'
import type { PrzedrostekId } from './id.ts'
import type { DaneRemika, Gra, GraGracz, Gracz, Grupa, GrupaGracz, Lokalizacja } from './typy.ts'

export const MIN_GRACZY = 2
export const MAX_GRACZY = 8
export const MAX_DLUGOSC_NAZWY_MIEJSCA = 60

/** Co wybrano w polu „Miejsce” */
export type WyborMiejsca =
  | { rodzaj: 'brak' }
  | { rodzaj: 'istniejace'; id: string }
  | { rodzaj: 'nowe'; nazwa: string }

export interface WejscieNowejGry {
  grupaId: string | null
  data: string // RRRR-MM-DD
  miejsce: WyborMiejsca
  /** Gracze w kolejności przy stole, w kierunku rozdawania – pierwszy rozdaje w rundzie 1 */
  gracze: string[]
}

/** Zmiana gotowa dla `zapiszRekordy` (src/db/baza.ts) */
export interface ZmianaNowejGry {
  tabela: 'gry' | 'gra_gracze' | 'lokalizacje' | 'grupy' | 'gracze' | 'grupa_gracze'
  rekord: Gra | GraGracz | Lokalizacja | Grupa | Gracz | GrupaGracz
}

/** Data lokalna "RRRR-MM-DD" (nie UTC – wieczorem ma być jeszcze „dzisiaj”) */
export function dzisiaj(teraz: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${teraz.getFullYear()}-${p(teraz.getMonth() + 1)}-${p(teraz.getDate())}`
}

/** Poprawna data kalendarzowa w formacie RRRR-MM-DD (odrzuca np. 2024-02-30) */
export function czyPoprawnaData(tekst: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tekst)
  if (!m) return false
  const [r, mies, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const data = new Date(Date.UTC(r, mies - 1, d))
  return data.getUTCFullYear() === r && data.getUTCMonth() === mies - 1 && data.getUTCDate() === d && r >= 2000
}

/** Nazwa miejsca do porównań: bez nadmiarowych spacji i wielkości liter */
export const nazwaDoPorownania = (nazwa: string) => nazwa.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl-PL')

/** Istniejące miejsce o tej nazwie (bez względu na wielkość liter i nadmiarowe spacje) */
export function znajdzMiejsce(lokalizacje: Lokalizacja[], nazwa: string): Lokalizacja | undefined {
  const szukana = nazwaDoPorownania(nazwa)
  return szukana === '' ? undefined : lokalizacje.find((l) => nazwaDoPorownania(l.nazwa) === szukana)
}

export interface MiejscaDlaGrupy {
  /** Miejsca, w których grupa już grała: najczęstsze pierwsze, przy remisie – ostatnio używane */
  uzywane: Lokalizacja[]
  /** Pozostałe miejsca ze wspólnego słownika, alfabetycznie */
  pozostale: Lokalizacja[]
}

export function miejscaDlaGrupy(dane: DaneRemika, grupaId: string | null): MiejscaDlaGrupy {
  const statystyki = new Map<string, { ile: number; ostatnia: string }>()
  for (const gra of dane.gry) {
    if (gra.grupaId !== grupaId || !gra.lokalizacjaId) continue
    const s = statystyki.get(gra.lokalizacjaId) ?? { ile: 0, ostatnia: '' }
    s.ile++
    if (gra.data > s.ostatnia) s.ostatnia = gra.data
    statystyki.set(gra.lokalizacjaId, s)
  }
  const alfabetycznie = (a: Lokalizacja, b: Lokalizacja) => a.nazwa.localeCompare(b.nazwa, 'pl')
  const uzywane = dane.lokalizacje
    .filter((l) => statystyki.has(l.id))
    .sort((a, b) => {
      const [sa, sb] = [statystyki.get(a.id)!, statystyki.get(b.id)!]
      return sb.ile - sa.ile || sb.ostatnia.localeCompare(sa.ostatnia) || alfabetycznie(a, b)
    })
  const pozostale = dane.lokalizacje.filter((l) => !statystyki.has(l.id)).sort(alfabetycznie)
  return { uzywane, pozostale }
}

/** Członkowie grupy w kolejności z listy grupy (tylko istniejący gracze) */
export function graczeGrupy(dane: DaneRemika, grupaId: string | null): string[] {
  if (!grupaId) return []
  const istnieja = new Set(dane.gracze.map((g) => g.id))
  return dane.grupaGracze
    .filter((gg) => gg.grupaId === grupaId && istnieja.has(gg.graczId))
    .sort((a, b) => a.kolejnosc - b.kolejnosc)
    .map((gg) => gg.graczId)
}

/** Grupa ostatniej gry; bez gier – pierwsza alfabetycznie; bez grup – null */
export function domyslnaGrupa(dane: DaneRemika): string | null {
  const ostatnia = listaGier(dane, null)[0]
  if (ostatnia) return dane.gry.find((g) => g.id === ostatnia.graId)?.grupaId ?? null
  const grupy = [...dane.grupy].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
  return grupy[0]?.id ?? null
}

/** Lista problemów z formularzem (pusta = można utworzyć grę) */
export function sprawdzNowaGre(dane: DaneRemika, wejscie: WejscieNowejGry): string[] {
  const bledy: string[] = []
  if (!wejscie.grupaId || !dane.grupy.some((g) => g.id === wejscie.grupaId)) bledy.push('Wybierz grupę.')
  if (!czyPoprawnaData(wejscie.data)) bledy.push('Wpisz poprawną datę.')

  const { miejsce } = wejscie
  if (miejsce.rodzaj === 'istniejace' && !dane.lokalizacje.some((l) => l.id === miejsce.id)) {
    bledy.push('Wybrane miejsce nie istnieje.')
  }
  if (miejsce.rodzaj === 'nowe') {
    const nazwa = miejsce.nazwa.trim()
    if (nazwa === '') bledy.push('Wpisz nazwę nowego miejsca albo wybierz z listy.')
    else if (nazwa.length > MAX_DLUGOSC_NAZWY_MIEJSCA) {
      bledy.push(`Nazwa miejsca jest za długa (najwyżej ${MAX_DLUGOSC_NAZWY_MIEJSCA} znaków).`)
    }
  }

  const { gracze } = wejscie
  if (gracze.length < MIN_GRACZY) bledy.push(`Potrzeba co najmniej ${MIN_GRACZY} graczy.`)
  if (gracze.length > MAX_GRACZY) bledy.push(`Najwyżej ${MAX_GRACZY} graczy.`)
  if (new Set(gracze).size !== gracze.length) bledy.push('Ten sam gracz występuje dwa razy.')
  const znani = new Set(dane.gracze.map((g) => g.id))
  if (gracze.some((id) => !znani.has(id))) bledy.push('Wybrany gracz nie istnieje.')
  return bledy
}

export interface BudowaNowejGry {
  graId: string
  zmiany: ZmianaNowejGry[]
}

/**
 * Rekordy nowej gry: gra (w toku), skład z miejscami 1…n i – tylko gdy trzeba – nowe miejsce.
 * Rzuca błąd, gdy formularz jest niepoprawny. Nazwa nowego miejsca zgodna z istniejącym
 * (bez względu na wielkość liter) wybiera istniejące miejsce zamiast tworzyć duplikat.
 * ID i czas można podmienić w testach.
 */
export function zbudujNowaGre(
  dane: DaneRemika,
  wejscie: WejscieNowejGry,
  teraz: Date = new Date(),
  losowe: (przedrostek: PrzedrostekId) => string = losoweId,
): BudowaNowejGry {
  const bledy = sprawdzNowaGre(dane, wejscie)
  if (bledy.length > 0) throw new Error(bledy.join(' '))

  const czas = teraz.toISOString()
  const wspolne = { utworzono: czas, zmieniono: czas, usunieto: false }
  const zmiany: ZmianaNowejGry[] = []

  let lokalizacjaId: string | null = null
  if (wejscie.miejsce.rodzaj === 'istniejace') {
    lokalizacjaId = wejscie.miejsce.id
  } else if (wejscie.miejsce.rodzaj === 'nowe') {
    const istniejace = znajdzMiejsce(dane.lokalizacje, wejscie.miejsce.nazwa)
    if (istniejace) lokalizacjaId = istniejace.id
    else {
      lokalizacjaId = losowe('lk_')
      zmiany.push({
        tabela: 'lokalizacje',
        rekord: { id: lokalizacjaId, nazwa: wejscie.miejsce.nazwa.trim().replace(/\s+/g, ' '), ...wspolne },
      })
    }
  }

  const graId = losowe('ga_')
  zmiany.push({
    tabela: 'gry',
    rekord: { id: graId, grupaId: wejscie.grupaId!, data: wejscie.data, lokalizacjaId, status: 'w_toku', ...wspolne },
  })
  wejscie.gracze.forEach((graczId, i) => {
    zmiany.push({
      tabela: 'gra_gracze',
      rekord: { id: idGraGracz(graId, graczId), graId, graczId, miejscePrzyStole: i + 1, ...wspolne },
    })
  })
  return { graId, zmiany }
}

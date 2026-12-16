// Definicja własnej statystyki z kreatora (etap 6, docs/kreator.md, rozdz. 4). Czysta logika – bez Reacta i bazy:
// typy, walidator (co wolno połączyć i dlaczego), odczyt zapisanej tablicy z `meta`, podpowiedź kierunku i sprawdzenie
// odwołań do grup, miejsc i graczy. Liczenie: definicje.ts.
import { czyPartyjka } from '../partyjka.ts'
import type { DaneRemika, StatusRundy } from '../typy.ts'
import type { Kierunek } from './opisy.ts'
import { STATUSY } from './silnik.ts'
import type { Okres } from './zbiorGier.ts'

export type { Okres } from './zbiorGier.ts'

export const WERSJA_DEFINICJI = 1
/** Klucz w magazynie `meta`: tablica `DefinicjaStatystyki[]` */
export const KLUCZ_META_DEFINICJI = 'statystykiWlasne'

export type Jednostka = 'runda' | 'gra'
export type Metryka = 'liczba' | 'suma' | 'srednia' | 'procent' | 'max' | 'min' | 'passa'
/** Co sumujemy, uśredniamy, w czym szukamy max i min; wymagane przy suma, srednia, max, min */
export type Wartosc = 'punkty_rundy' | 'suma_gry' | 'pozycja_gry'
/** Pozycja w grze: numer (1, 2, 3, …) albo „ostatnia” (najwyższa suma, także ex aequo) */
export type PozycjaWarunku = number | 'ostatnia'

/** Warunek jednostki: lista = „którykolwiek z” (LUB), co najmniej jeden element */
export type Warunek =
  | { rodzaj: 'status'; statusy: StatusRundy[] }
  | { rodzaj: 'pozycja'; pozycje: PozycjaWarunku[] }

export interface FiltrDefinicji {
  /** Co najmniej jedna grupa; albo same grupy stałe, albo dokładnie jedna partyjka */
  grupaIds: string[]
  /** Brak pola = wszystkie miejsca; `null` w liście = gry bez zapisanego miejsca */
  lokalizacjaIds?: (string | null)[]
  okres?: Okres
  /** N najnowszych gier zbioru po filtrach wcześniejszych; liczba całkowita ≥ 1 */
  ostatnieN?: number
  /** Gdy grupowanie ma gracza: tylko wiersze wyniku. Bez gracza: zawęża jednostki do tych graczy (docs/kreator.md, rozdz. 9) */
  graczIds?: string[]
}

export type Wymiar = 'gracz' | 'lokalizacja' | 'rok'

export interface DefinicjaStatystyki {
  wersja: typeof WERSJA_DEFINICJI
  /** `sd_` + losowe znaki */
  id: string
  nazwa: string
  /** ISO UTC */
  utworzono: string
  zmieniono: string
  jednostka: Jednostka
  metryka: Metryka
  wartosc?: Wartosc
  /** Wymagany przy `procent` i `passa`; przy pozostałych brak = wszystkie jednostki */
  warunek?: Warunek
  filtr: FiltrDefinicji
  /** 1–2 wymiary bez powtórzeń; pierwszy = wiersze, drugi = kolumny */
  grupuj: Wymiar[]
  kierunek: Kierunek
}

/** Pole formularza, którego dotyczy błąd – formularz wyszarza je i pokazuje komunikat */
export type PoleDefinicji = 'wersja' | 'jednostka' | 'metryka' | 'wartosc' | 'warunek' | 'filtr' | 'grupuj' | 'kierunek'

export interface BladDefinicji {
  pole: PoleDefinicji
  komunikat: string
}

export const JEDNOSTKI: Jednostka[] = ['runda', 'gra']
export const METRYKI: Metryka[] = ['liczba', 'suma', 'srednia', 'procent', 'max', 'min', 'passa']
export const WARTOSCI: Wartosc[] = ['punkty_rundy', 'suma_gry', 'pozycja_gry']
export const WYMIARY: Wymiar[] = ['gracz', 'lokalizacja', 'rok']
const KIERUNKI: Kierunek[] = ['mniej_lepiej', 'wiecej_lepiej', 'neutralny']

/** Wartości, które ma dana jednostka */
export const WARTOSCI_JEDNOSTKI: Record<Jednostka, Wartosc[]> = { runda: ['punkty_rundy'], gra: ['suma_gry', 'pozycja_gry'] }
/** Rodzaj warunku, który ma dana jednostka */
export const WARUNEK_JEDNOSTKI: Record<Jednostka, Warunek['rodzaj']> = { runda: 'status', gra: 'pozycja' }

const METRYKI_Z_WARTOSCIA: Metryka[] = ['suma', 'srednia', 'max', 'min']
const METRYKI_Z_WARUNKIEM: Metryka[] = ['procent', 'passa']

const DATA = /^\d{4}-\d{2}-\d{2}$/
const calkowita = (x: unknown, od: number, doW = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= od && x <= doW
const bezPowtorzen = (lista: unknown[]) => new Set(lista).size === lista.length

function bledyOkresu(okres: Okres): string | null {
  switch (okres.rodzaj) {
    case 'rok':
      return calkowita(okres.rok, 1900, 9999) ? null : 'Rok musi być liczbą całkowitą (np. 2026).'
    case 'miesiac':
      if (!calkowita(okres.rok, 1900, 9999)) return 'Rok musi być liczbą całkowitą (np. 2026).'
      return calkowita(okres.miesiac, 1, 12) ? null : 'Miesiąc musi być liczbą od 1 do 12.'
    case 'zakres':
      if (okres.od === undefined && okres.do === undefined) return 'Podaj co najmniej jedną z dat: od albo do.'
      if ([okres.od, okres.do].some((d) => d !== undefined && !DATA.test(d))) return 'Data w formacie RRRR-MM-DD.'
      if (okres.od !== undefined && okres.do !== undefined && okres.od > okres.do) return 'Data „od” jest późniejsza niż „do”.'
      return null
    default:
      return 'Nieznany rodzaj okresu.'
  }
}

/**
 * Wszystkie powody, dla których definicji nie da się policzyć (docs/kreator.md, rozdz. 4 i 7–9). Pusta lista = poprawna.
 * Dotyczy tylko kształtu definicji; czy grupy i miejsca istnieją, sprawdza `sprawdzOdwolania`.
 */
export function bledyDefinicji(d: DefinicjaStatystyki): BladDefinicji[] {
  const bledy: BladDefinicji[] = []
  const blad = (pole: PoleDefinicji, komunikat: string) => bledy.push({ pole, komunikat })

  if (d.wersja !== WERSJA_DEFINICJI) blad('wersja', `Nieznana wersja definicji: ${String(d.wersja)}.`)
  if (!JEDNOSTKI.includes(d.jednostka)) blad('jednostka', 'Wybierz jednostkę: runda albo gra.')
  if (!METRYKI.includes(d.metryka)) blad('metryka', 'Wybierz metrykę.')
  if (!KIERUNKI.includes(d.kierunek)) blad('kierunek', 'Wybierz kierunek.')

  // Wartość
  if (METRYKI_Z_WARTOSCIA.includes(d.metryka)) {
    if (d.wartosc === undefined) blad('wartosc', 'Ta metryka potrzebuje wartości (punkty w rundzie, suma w grze albo pozycja).')
    else if (JEDNOSTKI.includes(d.jednostka) && !WARTOSCI_JEDNOSTKI[d.jednostka].includes(d.wartosc)) {
      blad('wartosc', d.jednostka === 'runda' ? 'Runda ma tylko punkty w rundzie.' : 'Gra ma sumę punktów w grze albo pozycję.')
    } else if (d.metryka === 'suma' && d.wartosc === 'pozycja_gry') blad('wartosc', 'Suma pozycji nic nie znaczy – wybierz średnią, max albo min.')
  } else if (d.wartosc !== undefined) blad('wartosc', 'Liczba, % i passa nie używają wartości – liczą jednostki.')

  // Warunek
  if (d.warunek === undefined) {
    if (METRYKI_Z_WARUNKIEM.includes(d.metryka)) blad('warunek', 'Procent i passa potrzebują warunku (status rundy albo pozycja w grze).')
  } else if (JEDNOSTKI.includes(d.jednostka) && d.warunek.rodzaj !== WARUNEK_JEDNOSTKI[d.jednostka]) {
    blad('warunek', d.jednostka === 'runda' ? 'Rundę warunkuje status rundy.' : 'Grę warunkuje pozycja w grze.')
  } else if (d.warunek.rodzaj === 'status') {
    const { statusy } = d.warunek
    if (statusy.length === 0) blad('warunek', 'Zaznacz co najmniej jeden status.')
    else if (!statusy.every((s) => STATUSY.includes(s)) || !bezPowtorzen(statusy)) blad('warunek', 'Niepoprawna lista statusów.')
  } else if (d.warunek.rodzaj === 'pozycja') {
    const { pozycje } = d.warunek
    if (pozycje.length === 0) blad('warunek', 'Zaznacz co najmniej jedną pozycję.')
    else if (!pozycje.every((p) => p === 'ostatnia' || calkowita(p, 1)) || !bezPowtorzen(pozycje)) blad('warunek', 'Niepoprawna lista pozycji.')
  } else blad('warunek', 'Nieznany rodzaj warunku.')

  // Filtr
  const f = d.filtr
  if (f.grupaIds.length === 0) blad('filtr', 'Zaznacz co najmniej jedną grupę.')
  else if (!bezPowtorzen(f.grupaIds)) blad('filtr', 'Grupa powtórzona na liście.')
  if (f.lokalizacjaIds !== undefined && (f.lokalizacjaIds.length === 0 || !bezPowtorzen(f.lokalizacjaIds))) {
    blad('filtr', 'Lista miejsc jest pusta albo ma powtórzenia (bez ograniczenia = brak listy).')
  }
  if (f.okres !== undefined) {
    const b = bledyOkresu(f.okres)
    if (b) blad('filtr', b)
  }
  if (f.ostatnieN !== undefined && !calkowita(f.ostatnieN, 1)) blad('filtr', 'Liczba ostatnich gier musi być całkowita, co najmniej 1.')
  if (f.graczIds !== undefined && (f.graczIds.length === 0 || !bezPowtorzen(f.graczIds))) {
    blad('filtr', 'Lista graczy jest pusta albo ma powtórzenia (wszyscy = brak listy).')
  }

  // Grupowanie
  const g = d.grupuj
  if (g.length < 1 || g.length > 2 || !g.every((w) => WYMIARY.includes(w)) || !bezPowtorzen(g)) {
    blad('grupuj', 'Grupowanie: jeden albo dwa różne wymiary (gracz, miejsce, rok).')
  }
  const zGraczem = g.includes('gracz')
  if (!zGraczem && (d.wartosc === 'pozycja_gry' || d.warunek?.rodzaj === 'pozycja')) {
    blad('grupuj', 'Pozycja ma sens tylko dla gracza (w każdej grze ktoś jest 1.) – dodaj gracza do grupowania.')
  }

  // Passa (K3 i rozdz. 7, 9)
  if (d.metryka === 'passa') {
    if (f.lokalizacjaIds !== undefined) blad('metryka', 'Passa niedostępna przy filtrze miejsca – wybór miejsc rozrywa ciągłość gier.')
    if (g.includes('lokalizacja')) blad('metryka', 'Passa niedostępna przy grupowaniu po miejscu – rozrywa ciągłość gier.')
    if (!zGraczem) blad('metryka', 'Passa jest cechą gracza – dodaj gracza do grupowania.')
  }
  return bledy
}

/**
 * Podpowiedź kierunku dla formularza (docs/kreator.md, rozdz. 4, „Podpowiedź kierunku”) – wzorowana na kierunkach
 * wbudowanych statystyk. Zapisany jest wybór użytkownika, nie podpowiedź.
 */
export function podpowiedzKierunku(d: Pick<DefinicjaStatystyki, 'metryka' | 'warunek'>): Kierunek {
  if (d.metryka === 'srednia' || d.metryka === 'max' || d.metryka === 'min') return 'mniej_lepiej'
  if (d.metryka === 'suma' || !d.warunek) return 'neutralny'
  if (d.warunek.rodzaj === 'status') {
    const s = d.warunek.statusy
    if (s.length > 0 && s.every((x) => x === 'super_win' || x === 'win')) return 'wiecej_lepiej'
    if (s.length === 1 && s[0] === 'bez_wyjscia') return 'mniej_lepiej'
    return 'neutralny'
  }
  const p = d.warunek.pozycje
  if (p.length === 1 && p[0] === 1) return 'wiecej_lepiej'
  if (p.length === 1 && p[0] === 'ostatnia') return 'mniej_lepiej'
  return 'neutralny'
}

export interface OdwolaniaDefinicji {
  /** true = nie liczymy (np. grupa nie istnieje) – pokazujemy ostrzeżenie zamiast wyniku */
  blokuje: boolean
  ostrzezenia: string[]
}

/**
 * Czy grupy, miejsca i gracze z definicji istnieją (nieusunięte) i czy partyjka jest wybrana sama (K4).
 * Brak grupy albo mieszanka partyjki z innymi grupami blokuje liczenie; brak miejsca lub gracza – tylko ostrzeżenie
 * (wynik dla nich jest po prostu pusty). Partyjka bez zakończonej gry nie jest błędem.
 */
export function sprawdzOdwolania(
  d: DefinicjaStatystyki,
  dane: Pick<DaneRemika, 'grupy' | 'lokalizacje' | 'gracze'>,
): OdwolaniaDefinicji {
  const ostrzezenia: string[] = []
  let blokuje = false
  const grupy = d.filtr.grupaIds.map((id) => dane.grupy.find((g) => g.id === id && !g.usunieto))
  if (grupy.some((g) => g === undefined)) {
    blokuje = true
    ostrzezenia.push('Jednej z wybranych grup nie ma już w danych – wybierz grupy od nowa.')
  }
  const wybrane = grupy.filter((g) => g !== undefined)
  if (wybrane.some(czyPartyjka) && d.filtr.grupaIds.length > 1) {
    blokuje = true
    ostrzezenia.push('Partyjkę wybiera się samą – bez innych grup.')
  }
  if (d.filtr.lokalizacjaIds?.some((id) => id !== null && !dane.lokalizacje.some((l) => l.id === id && !l.usunieto))) {
    ostrzezenia.push('Jednego z wybranych miejsc nie ma już w danych.')
  }
  if (d.filtr.graczIds?.some((id) => !dane.gracze.some((g) => g.id === id && !g.usunieto))) {
    ostrzezenia.push('Jednego z wybranych graczy nie ma już w danych.')
  }
  return { blokuje, ostrzezenia }
}

// --- Odczyt z `meta` (kształt JSON) ---

const obiekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const tekst = (x: unknown): x is string => typeof x === 'string'
const listaTekstow = (x: unknown): x is string[] => Array.isArray(x) && x.every(tekst)

function odczytajWarunek(x: unknown): Warunek | null | undefined {
  if (x === undefined) return undefined
  if (!obiekt(x)) return null
  if (x.rodzaj === 'status' && listaTekstow(x.statusy)) return { rodzaj: 'status', statusy: x.statusy as StatusRundy[] }
  if (x.rodzaj === 'pozycja' && Array.isArray(x.pozycje) && x.pozycje.every((p) => p === 'ostatnia' || typeof p === 'number')) {
    return { rodzaj: 'pozycja', pozycje: x.pozycje as PozycjaWarunku[] }
  }
  return null
}

function odczytajOkres(x: unknown): Okres | null | undefined {
  if (x === undefined) return undefined
  if (!obiekt(x)) return null
  if (x.rodzaj === 'rok' && typeof x.rok === 'number') return { rodzaj: 'rok', rok: x.rok }
  if (x.rodzaj === 'miesiac' && typeof x.rok === 'number' && typeof x.miesiac === 'number') {
    return { rodzaj: 'miesiac', rok: x.rok, miesiac: x.miesiac }
  }
  if (x.rodzaj === 'zakres' && (x.od === undefined || tekst(x.od)) && (x.do === undefined || tekst(x.do))) {
    return { rodzaj: 'zakres', ...(x.od !== undefined && { od: x.od as string }), ...(x.do !== undefined && { do: x.do as string }) }
  }
  return null
}

function odczytajFiltr(x: unknown): FiltrDefinicji | null {
  if (!obiekt(x) || !listaTekstow(x.grupaIds)) return null
  const okres = odczytajOkres(x.okres)
  if (okres === null) return null
  const lokalizacje = x.lokalizacjaIds
  if (lokalizacje !== undefined && !(Array.isArray(lokalizacje) && lokalizacje.every((l) => l === null || tekst(l)))) return null
  if (x.ostatnieN !== undefined && typeof x.ostatnieN !== 'number') return null
  if (x.graczIds !== undefined && !listaTekstow(x.graczIds)) return null
  return {
    grupaIds: x.grupaIds,
    ...(lokalizacje !== undefined && { lokalizacjaIds: lokalizacje as (string | null)[] }),
    ...(okres !== undefined && { okres }),
    ...(x.ostatnieN !== undefined && { ostatnieN: x.ostatnieN as number }),
    ...(x.graczIds !== undefined && { graczIds: x.graczIds as string[] }),
  }
}

/** Jedna definicja z JSON: kształt + `bledyDefinicji`. Zwraca definicję albo powód odrzucenia. */
export function odczytajDefinicje(x: unknown): { definicja: DefinicjaStatystyki } | { powod: string } {
  if (!obiekt(x)) return { powod: 'To nie jest obiekt.' }
  if (x.wersja !== WERSJA_DEFINICJI) return { powod: `Nieznana wersja definicji: ${String(x.wersja)}.` }
  if (!tekst(x.id) || !x.id.startsWith('sd_')) return { powod: 'Brak poprawnego ID (sd_…).' }
  if (!tekst(x.nazwa) || x.nazwa.trim() === '') return { powod: 'Brak nazwy.' }
  if (!tekst(x.utworzono) || !tekst(x.zmieniono)) return { powod: 'Brak dat utworzenia i zmiany.' }
  if (!tekst(x.jednostka) || !tekst(x.metryka) || !tekst(x.kierunek) || !listaTekstow(x.grupuj)) return { powod: 'Brak wymaganych pól.' }
  if (x.wartosc !== undefined && !tekst(x.wartosc)) return { powod: 'Niepoprawna wartość.' }
  const warunek = odczytajWarunek(x.warunek)
  if (warunek === null) return { powod: 'Niepoprawny warunek.' }
  const filtr = odczytajFiltr(x.filtr)
  if (filtr === null) return { powod: 'Niepoprawny filtr.' }
  const definicja: DefinicjaStatystyki = {
    wersja: WERSJA_DEFINICJI,
    id: x.id,
    nazwa: x.nazwa,
    utworzono: x.utworzono,
    zmieniono: x.zmieniono,
    jednostka: x.jednostka as Jednostka,
    metryka: x.metryka as Metryka,
    ...(x.wartosc !== undefined && { wartosc: x.wartosc as Wartosc }),
    ...(warunek !== undefined && { warunek }),
    filtr,
    grupuj: x.grupuj as Wymiar[],
    kierunek: x.kierunek as Kierunek,
  }
  const bledy = bledyDefinicji(definicja)
  return bledy.length > 0 ? { powod: bledy[0].komunikat } : { definicja }
}

export interface OdczytaneDefinicje {
  definicje: DefinicjaStatystyki[]
  /** Pominięte wpisy (np. nieznana wersja) – reszta działa; widok pokazuje ostrzeżenie */
  pominiete: { indeks: number; powod: string }[]
}

/** Tablica z `meta` (klucz `statystykiWlasne`); brak klucza = pusta lista. Powtórzone ID: zostaje pierwsze. */
export function odczytajDefinicjeZMeta(x: unknown): OdczytaneDefinicje {
  const wynik: OdczytaneDefinicje = { definicje: [], pominiete: [] }
  if (x === undefined || x === null) return wynik
  if (!Array.isArray(x)) return { definicje: [], pominiete: [{ indeks: -1, powod: 'Zapis nie jest listą definicji.' }] }
  x.forEach((wpis, indeks) => {
    const o = odczytajDefinicje(wpis)
    if ('powod' in o) wynik.pominiete.push({ indeks, powod: o.powod })
    else if (wynik.definicje.some((d) => d.id === o.definicja.id)) wynik.pominiete.push({ indeks, powod: 'Powtórzone ID.' })
    else wynik.definicje.push(o.definicja)
  })
  return wynik
}

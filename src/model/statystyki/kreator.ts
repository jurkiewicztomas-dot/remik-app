// Formularz kreatora statystyk (etap 6, krok 6-2; docs/kreator.md). Czysta logika – bez Reacta: szkic definicji,
// zmiana pola z dopasowaniem reszty (jednostka ↔ wartość i warunek), które opcje są niedostępne i dlaczego,
// teksty do podglądu. Ekran (Kreator.tsx) tylko trzyma szkic i wyświetla. Liczenie: definicje.ts.
import type { StatusRundy } from '../typy.ts'
import { bledyDefinicji, podpowiedzKierunku, WARTOSCI_JEDNOSTKI, WERSJA_DEFINICJI } from './definicja.ts'
import type { DefinicjaStatystyki, FiltrDefinicji, Jednostka, Metryka, PozycjaWarunku, Wartosc, Warunek } from './definicja.ts'
import type { WierszDefinicji } from './definicje.ts'
import { BRAK, dataPL, liczbaPL, procentPL, sredniaPL } from './karty.ts'
import type { Kierunek } from './opisy.ts'

/** Definicja w trakcie wypełniania: bez ID, nazwy i dat (zapis – krok 6-3). Grupowanie w 6-2 zawsze po graczu. */
export interface SzkicKreatora {
  jednostka: Jednostka
  metryka: Metryka
  wartosc?: Wartosc
  warunek?: Warunek
  filtr: FiltrDefinicji
  kierunek: Kierunek
  /** true = kierunek wybrał użytkownik; false = idzie za podpowiedzią przy każdej zmianie */
  kierunekReczny: boolean
}

export const NAZWY_JEDNOSTEK: Record<Jednostka, string> = { runda: 'Runda', gra: 'Gra' }
export const NAZWY_METRYK: Record<Metryka, string> = {
  liczba: 'Liczba',
  suma: 'Suma',
  srednia: 'Średnia',
  procent: '%',
  max: 'Max',
  min: 'Min',
  passa: 'Passa',
}
export const NAZWY_WARTOSCI: Record<Wartosc, string> = {
  punkty_rundy: 'Punkty w rundzie',
  suma_gry: 'Suma w grze',
  pozycja_gry: 'Pozycja w grze',
}
export const NAZWY_STATUSOW: Record<StatusRundy, string> = {
  super_win: 'Super win',
  win: 'Win',
  wyjscie: 'Wyjście',
  bez_wyjscia: 'Bez wyjścia',
}
export const NAZWY_KIERUNKOW: Record<Kierunek, string> = {
  mniej_lepiej: 'Mniej lepiej',
  wiecej_lepiej: 'Więcej lepiej',
  neutralny: 'Neutralny',
}
export const NAZWY_MIESIECY = [
  'styczeń',
  'luty',
  'marzec',
  'kwiecień',
  'maj',
  'czerwiec',
  'lipiec',
  'sierpień',
  'wrzesień',
  'październik',
  'listopad',
  'grudzień',
]

const METRYKI_Z_WARTOSCIA: Metryka[] = ['suma', 'srednia', 'max', 'min']
const METRYKI_Z_WARUNKIEM: Metryka[] = ['procent', 'passa']

/** Warunek, od którego zaczyna jednostka: rundy wygrane (super win + win) albo gry na 1. pozycji */
const domyslnyWarunek = (j: Jednostka): Warunek =>
  j === 'runda' ? { rodzaj: 'status', statusy: ['super_win', 'win'] } : { rodzaj: 'pozycja', pozycje: [1] }

/** Kierunek idzie za podpowiedzią, dopóki użytkownik go nie wybierze */
const zKierunkiem = (s: SzkicKreatora): SzkicKreatora =>
  s.kierunekReczny ? s : { ...s, kierunek: podpowiedzKierunku(s) }

/**
 * Szkic na start: wygrane rundy (super win + win) w zakresie, który był wybrany w WYNIKACH (grupy i miejsce).
 * To ta sama statystyka co kafelek „Wygrane rundy z 3 ostatnich gier” – po wpisaniu „ostatnie 3 gry” liczby mają się zgadzać.
 */
export function nowySzkic(grupaIds: string[], lokalId: string | null): SzkicKreatora {
  return zKierunkiem({
    jednostka: 'runda',
    metryka: 'liczba',
    warunek: domyslnyWarunek('runda'),
    filtr: { grupaIds, ...(lokalId !== null && { lokalizacjaIds: [lokalId] }) },
    kierunek: 'neutralny',
    kierunekReczny: false,
  })
}

/** Dopasowuje wartość i warunek do jednostki i metryki (np. po zmianie jednostki warunek statusu → warunek pozycji) */
function dopasuj(s: SzkicKreatora): SzkicKreatora {
  const wynik: SzkicKreatora = { ...s }
  const dozwolone = WARTOSCI_JEDNOSTKI[s.jednostka]
  if (METRYKI_Z_WARTOSCIA.includes(s.metryka)) {
    if (s.wartosc === undefined || !dozwolone.includes(s.wartosc)) wynik.wartosc = dozwolone[0]
    if (s.metryka === 'suma' && wynik.wartosc === 'pozycja_gry') wynik.wartosc = 'suma_gry'
  } else delete wynik.wartosc
  const rodzaj = s.jednostka === 'runda' ? 'status' : 'pozycja'
  if (s.warunek !== undefined && s.warunek.rodzaj !== rodzaj) wynik.warunek = domyslnyWarunek(s.jednostka)
  if (wynik.warunek === undefined && METRYKI_Z_WARUNKIEM.includes(s.metryka)) wynik.warunek = domyslnyWarunek(s.jednostka)
  return wynik
}

/** Zmiana jednostki albo metryki – reszta szkicu dopasowuje się sama */
export function zmienJednostke(s: SzkicKreatora, jednostka: Jednostka): SzkicKreatora {
  return zKierunkiem(dopasuj({ ...s, jednostka }))
}
/**
 * Przejście z liczby / % / passy na sumę, średnią, max albo min zaczyna bez warunku (wszystkie jednostki) –
 * inaczej np. „średnia pozycja” odziedziczyłaby warunek „1. pozycja” i dała same 1,0. Warunek można potem zaznaczyć.
 */
export function zmienMetryke(s: SzkicKreatora, metryka: Metryka): SzkicKreatora {
  const nowy: SzkicKreatora = { ...s, metryka }
  if (METRYKI_Z_WARTOSCIA.includes(metryka) && !METRYKI_Z_WARTOSCIA.includes(s.metryka)) delete nowy.warunek
  return zKierunkiem(dopasuj(nowy))
}
export function zmienWartosc(s: SzkicKreatora, wartosc: Wartosc): SzkicKreatora {
  return zKierunkiem({ ...s, wartosc })
}
export function zmienKierunek(s: SzkicKreatora, kierunek: Kierunek): SzkicKreatora {
  return { ...s, kierunek, kierunekReczny: true }
}
export function zmienFiltr(s: SzkicKreatora, zmiana: Partial<FiltrDefinicji>): SzkicKreatora {
  const filtr: FiltrDefinicji = { ...s.filtr, ...zmiana }
  // Pole ustawione na undefined = bez ograniczenia – usuwamy je, żeby JSON definicji był czysty
  for (const k of Object.keys(filtr) as (keyof FiltrDefinicji)[]) if (filtr[k] === undefined) delete filtr[k]
  return { ...s, filtr }
}

/** Dotknięcie statusu albo pozycji: włącza albo wyłącza. Pusta lista = bez warunku (wszystkie jednostki). */
export function przelaczWarunek(s: SzkicKreatora, element: StatusRundy | PozycjaWarunku): SzkicKreatora {
  const lista: (StatusRundy | PozycjaWarunku)[] =
    s.warunek === undefined ? [] : s.warunek.rodzaj === 'status' ? s.warunek.statusy : s.warunek.pozycje
  const nowa = lista.includes(element) ? lista.filter((x) => x !== element) : [...lista, element]
  const wynik: SzkicKreatora = { ...s }
  if (nowa.length === 0) delete wynik.warunek
  else if (s.jednostka === 'runda') wynik.warunek = { rodzaj: 'status', statusy: nowa as StatusRundy[] }
  else wynik.warunek = { rodzaj: 'pozycja', pozycje: nowa as PozycjaWarunku[] }
  return zKierunkiem(wynik)
}

/** Definicja do policzenia podglądu (ID, nazwa i daty tymczasowe – zapis dopiero w kroku 6-3) */
export function definicjaZeSzkicu(s: SzkicKreatora): DefinicjaStatystyki {
  return {
    wersja: WERSJA_DEFINICJI,
    id: 'sd_podglad',
    nazwa: 'Podgląd',
    utworzono: '',
    zmieniono: '',
    jednostka: s.jednostka,
    metryka: s.metryka,
    ...(s.wartosc !== undefined && { wartosc: s.wartosc }),
    ...(s.warunek !== undefined && { warunek: s.warunek }),
    filtr: s.filtr,
    grupuj: ['gracz'],
    kierunek: s.kierunek,
  }
}

export interface OpcjaKreatora<T> {
  wartosc: T
  napis: string
  /** Dlaczego opcja jest niedostępna (wyszarzona); null = dostępna */
  powod: string | null
}

/** Metryki z powodem niedostępności – ten sam walidator co przy liczeniu (np. passa przy filtrze miejsca) */
export function opcjeMetryk(s: SzkicKreatora): OpcjaKreatora<Metryka>[] {
  return (Object.keys(NAZWY_METRYK) as Metryka[]).map((m) => {
    const blad = bledyDefinicji(definicjaZeSzkicu(zmienMetryke(s, m))).find((b) => b.pole === 'metryka')
    return { wartosc: m, napis: NAZWY_METRYK[m], powod: blad?.komunikat ?? null }
  })
}

/** Wartości jednostki z powodem niedostępności (np. suma pozycji); pusta lista, gdy metryka nie używa wartości */
export function opcjeWartosci(s: SzkicKreatora): OpcjaKreatora<Wartosc>[] {
  if (!METRYKI_Z_WARTOSCIA.includes(s.metryka)) return []
  return WARTOSCI_JEDNOSTKI[s.jednostka].map((w) => {
    const blad = bledyDefinicji(definicjaZeSzkicu({ ...s, wartosc: w })).find((b) => b.pole === 'wartosc')
    return { wartosc: w, napis: NAZWY_WARTOSCI[w], powod: blad?.komunikat ?? null }
  })
}

/** Pozycje do wyboru w warunku: 1. … do największego składu w grach zakresu (co najmniej 2), potem „ostatnia” */
export function pozycjeDoWyboru(najwiecejGraczy: number): PozycjaWarunku[] {
  return [...Array.from({ length: Math.max(2, najwiecejGraczy) }, (_, i) => i + 1), 'ostatnia']
}

export const napisPozycji = (p: PozycjaWarunku): string => (p === 'ostatnia' ? 'Ostatnia' : `${p}.`)

/** Wartość wiersza do tabeli podglądu: przecinek, minus „−”, średnia z 1 miejscem, % z 1 miejscem; brak → „—” */
export function wartoscPL(w: WierszDefinicji, metryka: Metryka): string {
  if (w.wartosc === null) return BRAK
  if (metryka === 'procent') return procentPL(Math.round(w.wartosc * 1000))
  if (metryka === 'srednia') return sredniaPL(w.wartosc)
  return liczbaPL(w.wartosc)
}

/** Dopisek pod wartością: „6 z 16” przy %, daty passy „01.03.2024 – 05.04.2024”; null = brak dopisku */
export function dopisekPL(w: WierszDefinicji, metryka: Metryka): string | null {
  if (metryka === 'procent' && w.licznik !== null && w.mianownik !== null) return `${w.licznik} z ${w.mianownik}`
  if (metryka === 'passa' && w.passa) {
    const { od, do: doDaty } = w.passa
    return od === doDaty ? dataPL(od) : `${dataPL(od)} – ${dataPL(doDaty)}`
  }
  return null
}

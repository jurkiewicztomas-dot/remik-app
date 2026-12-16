// Opisy statystyk (docs/wyniki.md, rozdz. 2–3; wiersze: docs/statystyki.md, rozdz. 3): silnik liczy, a opis mówi, czym jest dana liczba –
// jak się nazywa, w której sekcji stoi i czy lepiej mieć jej mniej, czy więcej. Z opisu korzysta tabela,
// później zakładka OGÓLNE i kreator statystyk (etap 6).
import { miejsca } from '../obliczenia.ts'
import { OKNO_FORMY, OKNO_TRENDU } from './forma.ts'
import type { FormaGracza } from './forma.ts'
import type { RodzajPassy, StatystykiGracza } from './silnik.ts'

export type Kierunek = 'mniej_lepiej' | 'wiecej_lepiej' | 'neutralny'
export type Sekcja = 'podsumowanie' | 'forma' | 'zakonczenia' | 'srednie' | 'rekordy' | 'pozycje' | 'stol' | 'passy'
export type FormatStatystyki =
  | 'liczba'
  | 'procent_z_liczba'
  | 'procent'
  | 'srednia'
  | 'rekord'
  | 'passa'
  /** Kropki z pozycjami w ostatnich grach */
  | 'forma'
  /** Strzałka ▲▼ */
  | 'trend'
  /** Imiona (kto najczęściej) */
  | 'gracze'

export type KluczStatystyki =
  | 'pozycja'
  | 'srednia'
  | 'suma'
  | 'gry'
  | 'rundy'
  | 'forma_pozycje'
  | 'forma_wygrane'
  | 'forma_super_win'
  | 'forma_win'
  | 'forma_suma'
  | 'trend'
  | 'wygrane'
  | 'super_win'
  | 'win'
  | 'wyjscie'
  | 'bez_wyjscia'
  | 'srednia_wyjscie'
  | 'srednia_bez_wyjscia'
  | 'regularnosc'
  | 'max_runda'
  | 'max_gra'
  | 'min_gra'
  | 'srednia_pozycja'
  | 'pozycja_1'
  | 'pozycja_2'
  | 'pozycja_3'
  | 'pozycja_ostatnia'
  | 'comebacki'
  | 'passa_wygrane'
  | 'passa_wyjscie'
  | 'passa_bez_wyjscia'
  | 'passa_1'
  | 'passa_2'
  | 'passa_3'
  | 'passa_ostatnia'
  | 'joker_losowal'
  | 'joker_wylosowal'
  | 'joker_procent'
  | 'rozdawal'
  | 'rozdawal_wygrywa'
  | 'rozdawal_najwiecej'

export interface OpisStatystyki {
  klucz: KluczStatystyki
  etykieta: string
  sekcja: Sekcja
  format: FormatStatystyki
  kierunek: Kierunek
  /** Który próg decyduje o udziale w porównaniu (próg rund obowiązuje zawsze) */
  prog: 'rundy' | 'joker'
  /** Dokładna wartość do porównań (bez zaokrągleń); null = brak danych */
  wartosc: (g: StatystykiGracza) => number | null
}

/** Sekcje w kolejności wyświetlania */
export const SEKCJE: { sekcja: Sekcja; tytul: string }[] = [
  { sekcja: 'podsumowanie', tytul: 'Podsumowanie' },
  { sekcja: 'forma', tytul: 'Forma' },
  { sekcja: 'zakonczenia', tytul: 'Zakończenia rund' },
  { sekcja: 'srednie', tytul: 'Średnie' },
  { sekcja: 'rekordy', tytul: 'Rekordy' },
  { sekcja: 'pozycje', tytul: 'Pozycje w grach' },
  { sekcja: 'stol', tytul: 'Przy stole' },
  { sekcja: 'passy', tytul: 'Passy (z rzędu)' },
]

function opis(
  klucz: KluczStatystyki,
  etykieta: string,
  sekcja: Sekcja,
  format: FormatStatystyki,
  kierunek: Kierunek,
  wartosc: OpisStatystyki['wartosc'],
): OpisStatystyki {
  return { klucz, etykieta, sekcja, format, kierunek, prog: klucz.startsWith('joker') ? 'joker' : 'rundy', wartosc }
}

/** Joker bez ani jednego losowania to brak danych, nie zero */
const zJokera = (g: StatystykiGracza, n: number) => (g.joker.losowal > 0 ? n : null)

/** Bez rund to brak danych; z rundami brak takiej passy to zero */
const zPassy = (rodzaj: RodzajPassy) => (g: StatystykiGracza) => (g.rund > 0 ? (g.passy[rodzaj]?.dlugosc ?? 0) : null)

/** Nieobecny w całym oknie formy nie ma czego porównywać */
const zFormy = (pole: (f: FormaGracza) => number) => (g: StatystykiGracza) => (g.forma.gier > 0 ? pole(g.forma) : null)

/** Wiersz, który nie jest liczbą (kropki, strzałka, imiona) – bez porównań */
const bezWartosci = () => null

/** Wiersze tabeli GRACZ w kolejności wyświetlania */
export const OPISY: OpisStatystyki[] = [
  opis('pozycja', 'Pozycja w rankingu', 'podsumowanie', 'liczba', 'neutralny', (g) => g.pozycja),
  opis('srednia', 'Średnia na rundę', 'podsumowanie', 'srednia', 'mniej_lepiej', (g) => g.sredniaNaRunde),
  opis('suma', 'Suma punktów', 'podsumowanie', 'liczba', 'neutralny', (g) => g.suma),
  opis('gry', 'Gry', 'podsumowanie', 'liczba', 'neutralny', (g) => g.gier),
  opis('rundy', 'Rundy', 'podsumowanie', 'liczba', 'neutralny', (g) => g.rund),

  opis('forma_pozycje', `Pozycje (${OKNO_FORMY} gry)`, 'forma', 'forma', 'neutralny', bezWartosci),
  opis('forma_wygrane', `Wygrane rundy (${OKNO_FORMY} gry)`, 'forma', 'liczba', 'wiecej_lepiej', zFormy((f) => f.wygraneRundy)),
  opis('forma_super_win', `Super win (${OKNO_FORMY} gry)`, 'forma', 'liczba', 'wiecej_lepiej', zFormy((f) => f.superWin)),
  opis('forma_win', `Win (${OKNO_FORMY} gry)`, 'forma', 'liczba', 'wiecej_lepiej', zFormy((f) => f.win)),
  opis('forma_suma', `Suma (${OKNO_FORMY} gry)`, 'forma', 'liczba', 'neutralny', zFormy((f) => f.suma)),
  // Strzałka porównuje gracza z nim samym, więc bez pozycji „k z n”
  opis('trend', `Trend (${OKNO_TRENDU} gier / wszystkie)`, 'forma', 'trend', 'neutralny', bezWartosci),

  opis('wygrane', 'Wygrane (super win + win)', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.wygrana.udzial),
  opis('super_win', 'Super win', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.sposoby.super_win.udzial),
  opis('win', 'Win', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.sposoby.win.udzial),
  opis('wyjscie', 'Wyjście', 'zakonczenia', 'procent_z_liczba', 'neutralny', (g) => g.sposoby.wyjscie.udzial),
  opis('bez_wyjscia', 'Bez wyjścia', 'zakonczenia', 'procent_z_liczba', 'mniej_lepiej', (g) => g.sposoby.bez_wyjscia.udzial),

  opis('srednia_wyjscie', 'Śr. przy wyjściu', 'srednie', 'srednia', 'mniej_lepiej', (g) => g.srednia.wyjscie),
  opis('srednia_bez_wyjscia', 'Śr. przy bez wyjściu', 'srednie', 'srednia', 'mniej_lepiej', (g) => g.srednia.bezWyjscia),
  opis('regularnosc', 'Regularność (odchylenie)', 'srednie', 'srednia', 'neutralny', (g) => g.regularnosc),

  opis('max_runda', 'Najwięcej pkt w rundzie', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.maxRunda?.punkty ?? null),
  opis('max_gra', 'Najwięcej pkt w grze', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.maxGra?.punkty ?? null),
  opis('min_gra', 'Najmniej pkt w grze', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.minGra?.punkty ?? null),

  opis('srednia_pozycja', 'Średnia pozycja', 'pozycje', 'srednia', 'mniej_lepiej', (g) => g.sredniaPozycja),
  opis('pozycja_1', '1. pozycja', 'pozycje', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.pozycje.pierwsza.udzial),
  opis('pozycja_2', '2. pozycja', 'pozycje', 'procent_z_liczba', 'neutralny', (g) => g.pozycje.druga.udzial),
  opis('pozycja_3', '3. pozycja', 'pozycje', 'procent_z_liczba', 'neutralny', (g) => g.pozycje.trzecia.udzial),
  opis('pozycja_ostatnia', 'Ostatnia pozycja', 'pozycje', 'procent_z_liczba', 'mniej_lepiej', (g) => g.pozycje.ostatnia.udzial),
  opis('comebacki', 'Comebacki', 'pozycje', 'liczba', 'wiecej_lepiej', (g) => (g.rund > 0 ? g.comebacki : null)),

  opis('joker_losowal', 'Joker: losował', 'stol', 'liczba', 'neutralny', (g) => zJokera(g, g.joker.losowal)),
  opis('joker_wylosowal', 'Joker: wylosował', 'stol', 'liczba', 'wiecej_lepiej', (g) => zJokera(g, g.joker.wylosowal)),
  opis('joker_procent', 'Joker: % wylosowań', 'stol', 'procent', 'wiecej_lepiej', (g) => g.joker.udzial),
  opis('rozdawal', 'Rozdawał (rund)', 'stol', 'liczba', 'neutralny', (g) => g.gdyRozdawal.rund || null),
  opis('rozdawal_wygrywa', 'Gdy rozdawał, wygrywa', 'stol', 'gracze', 'neutralny', bezWartosci),
  opis('rozdawal_najwiecej', 'Gdy rozdawał, najwięcej pkt', 'stol', 'gracze', 'neutralny', bezWartosci),

  opis('passa_wygrane', 'Wygrane rundy', 'passy', 'passa', 'wiecej_lepiej', zPassy('wygrane')),
  opis('passa_wyjscie', 'Rundy z wyjściem', 'passy', 'passa', 'neutralny', zPassy('wyjscie')),
  opis('passa_bez_wyjscia', 'Rundy bez wyjścia', 'passy', 'passa', 'mniej_lepiej', zPassy('bez_wyjscia')),
  opis('passa_1', 'Gry na 1. pozycji', 'passy', 'passa', 'wiecej_lepiej', zPassy('pierwsza')),
  opis('passa_2', 'Gry na 2. pozycji', 'passy', 'passa', 'neutralny', zPassy('druga')),
  opis('passa_3', 'Gry na 3. pozycji', 'passy', 'passa', 'neutralny', zPassy('trzecia')),
  opis('passa_ostatnia', 'Gry na ostatniej pozycji', 'passy', 'passa', 'mniej_lepiej', zPassy('ostatnia')),
]

export type Wyroznienie = 'najlepszy' | 'najgorszy'

export interface PozycjaPrzyStatystyce {
  /** Według kierunku statystyki, remis „1, 1, 3” */
  pozycja: number
  /** Liczba graczy, którzy się w tej statystyce porównują */
  z: number
}

/**
 * Kto bierze udział w porównaniu danej statystyki: gracze porównywalni (w Jokerze także z progiem losowań),
 * którzy mają z czego ją policzyć. Wspólne dla wyróżnień w tabeli i zakładki OGÓLNE.
 */
export function porownywane(gracze: StatystykiGracza[], o: OpisStatystyki): { graczId: string; wartosc: number }[] {
  return gracze
    .filter((g) => g.porownywalny && (o.prog === 'rundy' || g.porownywalnyJoker))
    .flatMap((g) => {
      const wartosc = o.wartosc(g)
      return wartosc === null ? [] : [{ graczId: g.graczId, wartosc }]
    })
}

/** Wartość jednego wiersza do porównań – gracz albo (w kreatorze) miejsce czy rok; `klucz` je rozróżnia */
export interface WartoscDoPorownania {
  klucz: string
  wartosc: number
}

/**
 * Wyróżnienia wśród podanych wartości (już tylko porównywane): klucz → najlepszy / najgorszy. Gdy wartości są mniej niż dwie,
 * wszystkie równe albo kierunek neutralny – brak wyróżnień. Remis → wyróżnieni wszyscy. Wspólne dla WYNIKÓW i kreatora.
 */
export function wyroznieniaWartosci(wartosci: WartoscDoPorownania[], kierunek: Kierunek): Map<string, Wyroznienie> {
  const wynik = new Map<string, Wyroznienie>()
  if (kierunek === 'neutralny' || wartosci.length < 2) return wynik

  const min = Math.min(...wartosci.map((w) => w.wartosc))
  const max = Math.max(...wartosci.map((w) => w.wartosc))
  if (min === max) return wynik

  const [najlepsza, najgorsza] = kierunek === 'mniej_lepiej' ? [min, max] : [max, min]
  for (const w of wartosci) {
    if (w.wartosc === najlepsza) wynik.set(w.klucz, 'najlepszy')
    else if (w.wartosc === najgorsza) wynik.set(w.klucz, 'najgorszy')
  }
  return wynik
}

/** Pozycje „k z n” wśród podanych wartości według kierunku, remis „1, 1, 3”; neutralny → brak. Wspólne dla WYNIKÓW i kreatora. */
export function pozycjeWartosci(wartosci: WartoscDoPorownania[], kierunek: Kierunek): Map<string, PozycjaPrzyStatystyce> {
  if (kierunek === 'neutralny') return new Map()
  // `miejsca` daje ranking rosnący „1, 1, 3”; przy „więcej lepiej” odwracamy znak
  const znak = kierunek === 'mniej_lepiej' ? 1 : -1
  const ranking = miejsca(new Map(wartosci.map((w) => [w.klucz, znak * w.wartosc])))
  return new Map([...ranking].map(([klucz, pozycja]) => [klucz, { pozycja, z: wartosci.length }]))
}

const doPorownania = (gracze: StatystykiGracza[], o: OpisStatystyki): WartoscDoPorownania[] =>
  porownywane(gracze, o).map((w) => ({ klucz: w.graczId, wartosc: w.wartosc }))

/**
 * Wyróżnienia w jednym wierszu: graczId → najlepszy / najgorszy. Porównujemy tylko graczy porównywalnych
 * (szara kolumna nigdy nie ma wyróżnień, także w Jokerze), gdy jest ich co najmniej dwóch z wartością
 * i nie mają wszyscy tej samej. Remis → wyróżnieni wszyscy.
 */
export function wyroznienia(gracze: StatystykiGracza[], o: OpisStatystyki): Map<string, Wyroznienie> {
  return wyroznieniaWartosci(doPorownania(gracze, o), o.kierunek)
}

/**
 * „k z n” na Karcie gracza: graczId → pozycja w jednej statystyce. Brak wpisu = bez pozycji (statystyka
 * neutralna, gracz poniżej progu albo bez danych). Kto się porównuje, rozstrzyga `porownywane`.
 */
export function pozycjePrzyStatystyce(gracze: StatystykiGracza[], o: OpisStatystyki): Map<string, PozycjaPrzyStatystyce> {
  return pozycjeWartosci(doPorownania(gracze, o), o.kierunek)
}

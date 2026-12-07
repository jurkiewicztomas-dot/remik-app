// Opisy statystyk (docs/wyniki.md, rozdz. 2–3; wiersze: docs/statystyki.md, rozdz. 3): silnik liczy, a opis mówi, czym jest dana liczba –
// jak się nazywa, w której sekcji stoi i czy lepiej mieć jej mniej, czy więcej. Z opisu korzysta tabela,
// później zakładka OGÓLNE i kreator statystyk (etap 6).
import { miejsca } from '../obliczenia.ts'
import type { RodzajPassy, StatystykiGracza } from './silnik.ts'

export type Kierunek = 'mniej_lepiej' | 'wiecej_lepiej' | 'neutralny'
export type Sekcja = 'podsumowanie' | 'zakonczenia' | 'srednie' | 'rekordy' | 'pozycje' | 'passy' | 'joker'
export type FormatStatystyki = 'liczba' | 'procent_z_liczba' | 'procent' | 'srednia' | 'rekord' | 'passa'

export type KluczStatystyki =
  | 'pozycja'
  | 'srednia'
  | 'suma'
  | 'gry'
  | 'rundy'
  | 'wygrane'
  | 'super_win'
  | 'win'
  | 'wyjscie'
  | 'bez_wyjscia'
  | 'srednia_wyjscie'
  | 'srednia_bez_wyjscia'
  | 'max_runda'
  | 'max_gra'
  | 'min_gra'
  | 'pozycja_1'
  | 'pozycja_2'
  | 'pozycja_3'
  | 'pozycja_ostatnia'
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
  { sekcja: 'zakonczenia', tytul: 'Zakończenia rund' },
  { sekcja: 'srednie', tytul: 'Średnie' },
  { sekcja: 'rekordy', tytul: 'Rekordy' },
  { sekcja: 'pozycje', tytul: 'Pozycje w grach' },
  { sekcja: 'joker', tytul: 'Joker' },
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
  return { klucz, etykieta, sekcja, format, kierunek, prog: sekcja === 'joker' ? 'joker' : 'rundy', wartosc }
}

/** Joker bez ani jednego losowania to brak danych, nie zero */
const zJokera = (g: StatystykiGracza, n: number) => (g.joker.losowal > 0 ? n : null)

/** Bez rund to brak danych; z rundami brak takiej passy to zero */
const zPassy = (rodzaj: RodzajPassy) => (g: StatystykiGracza) => (g.rund > 0 ? (g.passy[rodzaj]?.dlugosc ?? 0) : null)

/** Wiersze tabeli GRACZ w kolejności wyświetlania */
export const OPISY: OpisStatystyki[] = [
  opis('pozycja', 'Pozycja w rankingu', 'podsumowanie', 'liczba', 'neutralny', (g) => g.pozycja),
  opis('srednia', 'Średnia na rundę', 'podsumowanie', 'srednia', 'mniej_lepiej', (g) => g.sredniaNaRunde),
  opis('suma', 'Suma punktów', 'podsumowanie', 'liczba', 'neutralny', (g) => g.suma),
  opis('gry', 'Gry', 'podsumowanie', 'liczba', 'neutralny', (g) => g.gier),
  opis('rundy', 'Rundy', 'podsumowanie', 'liczba', 'neutralny', (g) => g.rund),

  opis('wygrane', 'Wygrane (super win + win)', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.wygrana.udzial),
  opis('super_win', 'Super win', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.sposoby.super_win.udzial),
  opis('win', 'Win', 'zakonczenia', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.sposoby.win.udzial),
  opis('wyjscie', 'Wyjście', 'zakonczenia', 'procent_z_liczba', 'neutralny', (g) => g.sposoby.wyjscie.udzial),
  opis('bez_wyjscia', 'Bez wyjścia', 'zakonczenia', 'procent_z_liczba', 'mniej_lepiej', (g) => g.sposoby.bez_wyjscia.udzial),

  opis('srednia_wyjscie', 'Śr. przy wyjściu', 'srednie', 'srednia', 'mniej_lepiej', (g) => g.srednia.wyjscie),
  opis('srednia_bez_wyjscia', 'Śr. przy bez wyjściu', 'srednie', 'srednia', 'mniej_lepiej', (g) => g.srednia.bezWyjscia),

  opis('max_runda', 'Najwięcej pkt w rundzie', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.maxRunda?.punkty ?? null),
  opis('max_gra', 'Najwięcej pkt w grze', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.maxGra?.punkty ?? null),
  opis('min_gra', 'Najmniej pkt w grze', 'rekordy', 'rekord', 'mniej_lepiej', (g) => g.minGra?.punkty ?? null),

  opis('pozycja_1', '1. pozycja', 'pozycje', 'procent_z_liczba', 'wiecej_lepiej', (g) => g.pozycje.pierwsza.udzial),
  opis('pozycja_2', '2. pozycja', 'pozycje', 'procent_z_liczba', 'neutralny', (g) => g.pozycje.druga.udzial),
  opis('pozycja_3', '3. pozycja', 'pozycje', 'procent_z_liczba', 'neutralny', (g) => g.pozycje.trzecia.udzial),
  opis('pozycja_ostatnia', 'Ostatnia pozycja', 'pozycje', 'procent_z_liczba', 'mniej_lepiej', (g) => g.pozycje.ostatnia.udzial),

  opis('joker_losowal', 'Losował', 'joker', 'liczba', 'neutralny', (g) => zJokera(g, g.joker.losowal)),
  opis('joker_wylosowal', 'Wylosował', 'joker', 'liczba', 'wiecej_lepiej', (g) => zJokera(g, g.joker.wylosowal)),
  opis('joker_procent', '% wylosowań', 'joker', 'procent', 'wiecej_lepiej', (g) => g.joker.udzial),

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

/**
 * Wyróżnienia w jednym wierszu: graczId → najlepszy / najgorszy. Porównujemy tylko graczy porównywalnych
 * (szara kolumna nigdy nie ma wyróżnień, także w Jokerze), gdy jest ich co najmniej dwóch z wartością
 * i nie mają wszyscy tej samej. Remis → wyróżnieni wszyscy.
 */
export function wyroznienia(gracze: StatystykiGracza[], o: OpisStatystyki): Map<string, Wyroznienie> {
  const wynik = new Map<string, Wyroznienie>()
  if (o.kierunek === 'neutralny') return wynik

  const wartosci = porownywane(gracze, o)
  if (wartosci.length < 2) return wynik

  const min = Math.min(...wartosci.map((w) => w.wartosc))
  const max = Math.max(...wartosci.map((w) => w.wartosc))
  if (min === max) return wynik

  const [najlepsza, najgorsza] = o.kierunek === 'mniej_lepiej' ? [min, max] : [max, min]
  for (const w of wartosci) {
    if (w.wartosc === najlepsza) wynik.set(w.graczId, 'najlepszy')
    else if (w.wartosc === najgorsza) wynik.set(w.graczId, 'najgorszy')
  }
  return wynik
}

/**
 * „k z n” na Karcie gracza: graczId → pozycja w jednej statystyce. Brak wpisu = bez pozycji (statystyka
 * neutralna, gracz poniżej progu albo bez danych). Kto się porównuje, rozstrzyga `porownywane`.
 */
export function pozycjePrzyStatystyce(gracze: StatystykiGracza[], o: OpisStatystyki): Map<string, PozycjaPrzyStatystyce> {
  if (o.kierunek === 'neutralny') return new Map()
  const wartosci = porownywane(gracze, o)
  // `miejsca` daje ranking rosnący „1, 1, 3”; przy „więcej lepiej” odwracamy znak
  const znak = o.kierunek === 'mniej_lepiej' ? 1 : -1
  const ranking = miejsca(new Map(wartosci.map((w) => [w.graczId, znak * w.wartosc])))
  return new Map([...ranking].map(([graczId, pozycja]) => [graczId, { pozycja, z: wartosci.length }]))
}

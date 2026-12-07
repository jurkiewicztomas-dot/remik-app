// Tabela porównawcza GRACZ (docs/wyniki.md, rozdz. 6; wiersze: docs/statystyki.md, rozdz. 3): wiersze to statystyki, kolumny to gracze.
// Nic nie liczy od nowa: teksty bierze z kart (karty.ts), wyróżnienia z opisów (opisy.ts).
import type { DaneRemika } from '../typy.ts'
import { BRAK, kartyGraczy, liczbaPL } from './karty.ts'
import type { KartaGracza, NajczesciejNaKarcie, PassaNaKarcie, PozycjaNaKarcie, Rekordowy } from './karty.ts'
import { OPISY, pozycjePrzyStatystyce, SEKCJE, wyroznienia } from './opisy.ts'
import type { KluczStatystyki, OpisStatystyki, PozycjaPrzyStatystyce, Sekcja, Wyroznienie } from './opisy.ts'
import type { RodzajPassy, Statystyki } from './silnik.ts'

export interface Komorka {
  graczId: string
  tekst: string
  /** Mała liczba pod procentem (w trendzie: dwie średnie) */
  liczba?: number | string
  /** Kropki formy zamiast tekstu */
  forma?: KartaGracza['forma']['pozycje']
  /** Rekord ze szczegółami do pokazania po dotknięciu */
  rekord?: Rekordowy
  /** Lista gier do pokazania po dotknięciu (komórka z pozycją, gdy takie gry były) */
  gry?: PozycjaNaKarcie['gry']
  /** Daty passy do pokazania po dotknięciu */
  passa?: PassaNaKarcie
  wyroznienie?: Wyroznienie
  /** „k z n” na Karcie gracza; brak przy statystykach neutralnych i poniżej progu */
  ranking?: PozycjaPrzyStatystyce
}

export interface WierszTabeli {
  opis: OpisStatystyki
  /** W tej samej kolejności co `gracze` tabeli */
  komorki: Komorka[]
}

export interface Tabela {
  /** Kolumny: karty graczy w kolejności rankingu */
  gracze: KartaGracza[]
  sekcje: { sekcja: Sekcja; tytul: string; wiersze: WierszTabeli[] }[]
}

type Tresc = Omit<Komorka, 'graczId' | 'ranking'>

/**
 * Trend porównuje gracza z nim samym, więc kolor wynika ze strzałki, nie z wiersza.
 * Gracz poniżej progu, jak wszędzie, bez kolorów.
 */
const trend = (k: KartaGracza): Tresc => {
  if (!k.trend) return { tekst: BRAK }
  const { znak, kierunek, srednie } = k.trend
  const kolor = !k.porownywalny || kierunek === 'bez_zmian' ? undefined : kierunek === 'lepiej' ? 'najlepszy' : 'najgorszy'
  return { tekst: znak, liczba: srednie, ...(kolor && { wyroznienie: kolor }) }
}

const najczesciej = (n: NajczesciejNaKarcie | null | undefined): Tresc =>
  n ? { tekst: n.imiona, liczba: `${n.liczba}×` } : { tekst: BRAK }

const sposob = (k: KartaGracza, status: KluczStatystyki): Tresc => {
  const s = k.sposoby.find((x) => x.status === status)!
  return procentZLiczba(s.procent, s.liczba)
}
/** Bez rund nie ma procentu – samo „—”, bez zera pod spodem */
const procentZLiczba = (procent: string, liczba: number): Tresc =>
  procent === BRAK ? { tekst: BRAK } : { tekst: procent, liczba }
const rekord = (r: Rekordowy): Tresc => (r.data === null ? { tekst: r.punkty } : { tekst: r.punkty, rekord: r })

const pozycja = (p: PozycjaNaKarcie): Tresc => ({
  ...procentZLiczba(p.procent, p.liczba),
  ...(p.gry.length > 0 && { gry: p.gry }),
})

/** Bez rund „—”; z rundami, ale bez takiej passy – „0” */
const passa = (k: KartaGracza, rodzaj: RodzajPassy): Tresc => {
  const p = k.passy[rodzaj]
  if (p) return { tekst: p.dlugosc, passa: p }
  return { tekst: k.rund > 0 ? '0' : BRAK }
}

const KOMORKI: Record<KluczStatystyki, (k: KartaGracza) => Tresc> = {
  pozycja: (k) => ({ tekst: k.pozycja === null ? BRAK : String(k.pozycja) }),
  srednia: (k) => ({ tekst: k.sredniaNaRunde }),
  suma: (k) => ({ tekst: k.suma }),
  gry: (k) => ({ tekst: liczbaPL(k.gier) }),
  rundy: (k) => ({ tekst: liczbaPL(k.rund) }),
  forma_pozycje: (k) => ({ tekst: BRAK, forma: k.forma.pozycje }),
  forma_wygrane: (k) => ({ tekst: k.forma.wygrane }),
  forma_super_win: (k) => ({ tekst: k.forma.superWin }),
  forma_win: (k) => ({ tekst: k.forma.win }),
  forma_suma: (k) => ({ tekst: k.forma.suma }),
  trend,
  regularnosc: (k) => ({ tekst: k.regularnosc }),
  srednia_pozycja: (k) => ({ tekst: k.sredniaPozycja }),
  comebacki: (k) => ({ tekst: k.comebacki }),
  rozdawal: (k) => ({ tekst: k.gdyRozdawal ? String(k.gdyRozdawal.rund) : BRAK }),
  rozdawal_wygrywa: (k) => najczesciej(k.gdyRozdawal?.wygrywa),
  rozdawal_najwiecej: (k) => najczesciej(k.gdyRozdawal?.najwiecejPunktow),
  wygrane: (k) => procentZLiczba(k.wygrana.procent, k.wygrana.liczba),
  super_win: (k) => sposob(k, 'super_win'),
  win: (k) => sposob(k, 'win'),
  wyjscie: (k) => sposob(k, 'wyjscie'),
  bez_wyjscia: (k) => sposob(k, 'bez_wyjscia'),
  srednia_wyjscie: (k) => ({ tekst: k.sredniaWyjscie }),
  srednia_bez_wyjscia: (k) => ({ tekst: k.sredniaBezWyjscia }),
  max_runda: (k) => rekord(k.maxRunda),
  max_gra: (k) => rekord(k.maxGra),
  min_gra: (k) => rekord(k.minGra),
  pozycja_1: (k) => pozycja(k.pozycje.pierwsza),
  pozycja_2: (k) => pozycja(k.pozycje.druga),
  pozycja_3: (k) => pozycja(k.pozycje.trzecia),
  pozycja_ostatnia: (k) => pozycja(k.pozycje.ostatnia),
  passa_wygrane: (k) => passa(k, 'wygrane'),
  passa_wyjscie: (k) => passa(k, 'wyjscie'),
  passa_bez_wyjscia: (k) => passa(k, 'bez_wyjscia'),
  passa_1: (k) => passa(k, 'pierwsza'),
  passa_2: (k) => passa(k, 'druga'),
  passa_3: (k) => passa(k, 'trzecia'),
  passa_ostatnia: (k) => passa(k, 'ostatnia'),
  joker_losowal: (k) => ({ tekst: k.joker.losowal }),
  joker_wylosowal: (k) => ({ tekst: k.joker.wylosowal }),
  joker_procent: (k) => ({ tekst: k.joker.procent }),
}

/** Tabela bez jednej sekcji – przy filtrze lokalu nie pokazujemy pass (docs/wyniki.md, rozdz. 1) */
export const bezSekcji = (tabela: Tabela, sekcja: Sekcja): Tabela => ({
  ...tabela,
  sekcje: tabela.sekcje.filter((s) => s.sekcja !== sekcja),
})

export function tabelaGraczy(statystyki: Statystyki, slowniki: Pick<DaneRemika, 'gracze' | 'lokalizacje'>): Tabela {
  const gracze = kartyGraczy(statystyki, slowniki)
  const wiersz = (o: OpisStatystyki): WierszTabeli => {
    const wyroznieni = wyroznienia(statystyki.gracze, o)
    const ranking = pozycjePrzyStatystyce(statystyki.gracze, o)
    return {
      opis: o,
      komorki: gracze.map((k) => {
        const tresc = KOMORKI[o.klucz](k)
        return {
          graczId: k.graczId,
          ...tresc,
          wyroznienie: wyroznieni.get(k.graczId) ?? tresc.wyroznienie,
          ranking: ranking.get(k.graczId),
        }
      }),
    }
  }
  return {
    gracze,
    sekcje: SEKCJE.map((s) => ({ ...s, wiersze: OPISY.filter((o) => o.sekcja === s.sekcja).map(wiersz) })),
  }
}
